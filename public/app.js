const $ = id => document.getElementById(id);
const COLLECTIONS = ['users', 'evs', 'grid_substations', 'charging_stations', 'chargers', 'tariffs', 'bookings', 'charging_sessions'];
const palette = ['#0f9d78', '#2563eb', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16', '#ec4899'];

const KPI_DEFS = [
  ['users', 'Users', '👤'], ['evs', 'Electric Vehicles', '🚗'], ['charging_stations', 'Stations', '📍'],
  ['chargers', 'Chargers', '🔌'], ['bookings', 'Bookings', '📅'], ['charging_sessions', 'Sessions', '⚡'],
  ['energy', 'Energy (kWh)', '🔋'], ['revenue', 'Total Revenue', '💰']
];

const REPORT_INFO = {
  station: ['Total energy used and revenue earned at each station.',
            'db.charging_sessions.aggregate([ $lookup, $unwind, $lookup, $unwind, $lookup, $unwind, $group, $sort ])'],
  monthly: ['Number of sessions and revenue for every month.',
            'db.charging_sessions.aggregate([ $lookup, $unwind, $group (by month), $sort ])'],
  tariff:  ['Which tariff plan brings in the most revenue.',
            'db.charging_sessions.aggregate([ $lookup x3, $unwind x3, $group (by plan_name), $sort ])'],
  usage:   ['Sessions segmented by time of day: Morning, Afternoon, Evening, Night.',
            'db.charging_sessions.aggregate([ $lookup, $unwind, $addFields ($switch), $group, $sort ])']
};

let stationsData = [], bookingsData = [], explorerData = [];
let currentReport = 'station';
const charts = {};

// ---------- helpers ----------
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function getJSON(url) {
  const r = await fetch(url);
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d;
}

function fmtCell(key, v) {
  if (v === null || v === undefined) return '—';
  if (key.endsWith('_time')) {
    const d = new Date(v);
    return isNaN(d) ? String(v) : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}

function drawTable(data, elId) {
  const box = $(elId);
  box.innerHTML = '';
  if (!data.length) { box.innerHTML = '<div class="empty">No documents found.</div>'; return; }
  const cols = [];
  data.forEach(r => Object.keys(r).forEach(k => { if (!cols.includes(k)) cols.push(k); }));
  const table = document.createElement('table');
  const head = table.insertRow();
  cols.forEach(c => { const th = document.createElement('th'); th.textContent = c.replace(/_/g, ' '); head.appendChild(th); });
  data.forEach(row => {
    const tr = table.insertRow();
    cols.forEach(c => { tr.insertCell().textContent = fmtCell(c, row[c]); });
  });
  box.appendChild(table);
}

function upsertChart(id, type, labels, values, label) {
  if (typeof Chart === 'undefined') return;
  if (charts[id]) {
    charts[id].data.labels = labels;
    charts[id].data.datasets[0].data = values;
    charts[id].update();
    return;
  }
  charts[id] = new Chart($(id), {
    type,
    data: { labels, datasets: [{ label, data: values, backgroundColor: palette, borderRadius: type === 'bar' ? 6 : 0 }] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: type === 'doughnut', position: 'bottom' } } }
  });
}

// ---------- Dashboard ----------
async function loadDashboard() {
  const d = await getJSON('/api/dashboard');
  $('kpis').innerHTML = KPI_DEFS.map(([key, label, icon]) => {
    let v = d[key];
    if (key === 'revenue') v = money(v);
    else if (key === 'energy') v = Number(v).toFixed(2);
    return `<div class="kpi"><div class="icon">${icon}</div><div class="value">${v}</div><div class="label">${label}</div></div>`;
  }).join('');

  const [st, us, ta] = await Promise.all([getJSON('/report/station'), getJSON('/report/usage'), getJSON('/report/tariff')]);
  upsertChart('chartStation', 'bar', st.map(r => r.station), st.map(r => r.total_revenue), 'Revenue (₹)');
  upsertChart('chartUsage', 'doughnut', us.map(r => r.usage_pattern), us.map(r => r.session_count), 'Sessions');
  upsertChart('chartTariff', 'bar', ta.map(r => r.plan_name), ta.map(r => r.total_revenue), 'Revenue (₹)');
}

// ---------- Stations ----------
async function loadStations() {
  stationsData = await getJSON('/api/stations');
  const sel = $('cityFilter');
  const prev = sel.value;
  const cities = [...new Set(stationsData.map(s => s.city))].sort();
  sel.innerHTML = '<option value="">All cities</option>' + cities.map(c => `<option>${esc(c)}</option>`).join('');
  sel.value = cities.includes(prev) ? prev : '';
  renderStations();
}

function renderStations() {
  const city = $('cityFilter').value;
  const list = stationsData.filter(s => !city || s.city === city);
  $('stationCount').textContent = list.length + ' station(s)';
  $('stationGrid').innerHTML = list.map(s => `
    <div class="station">
      <h4>${esc(s.name)}</h4>
      <span class="badge">📍 ${esc(s.city)}</span>
      <div class="row"><span>Grid substation</span><span>${esc(s.region ?? '—')}</span></div>
      <div class="row"><span>Substation capacity</span><span>${esc(s.capacity_mw ?? '—')} MW</span></div>
      <div class="row"><span>Chargers</span><span>${s.chargers}</span></div>
      <div class="row"><span>Max power</span><span>${s.max_power_kw ?? '—'} kW</span></div>
      <div class="row"><span>Rates from</span><span>${s.min_rate != null ? '₹' + s.min_rate + '/kWh' : '—'}</span></div>
      <div class="plans">${(s.plans || []).map(p => `<span class="plan">${esc(p)}</span>`).join('')}</div>
    </div>`).join('') || '<div class="empty">No stations found.</div>';
}

// ---------- Bookings ----------
async function loadBookings() {
  bookingsData = await getJSON('/api/bookings');
  renderBookings();
}

function renderBookings() {
  const q = $('bookingSearch').value.trim().toLowerCase();
  const list = bookingsData.filter(r => !q || Object.values(r).join(' ').toLowerCase().includes(q));
  $('bookingCount').textContent = list.length + ' of ' + bookingsData.length + ' bookings';
  drawTable(list, 'bookingTable');
}

// ---------- Reports ----------
async function loadReport() {
  const [desc, cmd] = REPORT_INFO[currentReport];
  $('reportDesc').textContent = desc;
  $('reportCmd').textContent = cmd;
  drawTable(await getJSON('/report/' + currentReport), 'reportTable');
}

// ---------- Explorer ----------
async function loadExplorer() {
  const c = $('explorerCol').value;
  $('explorerCmd').textContent = 'db.' + c + '.find()';
  explorerData = await getJSON('/api/collection/' + c);
  renderExplorer();
}

function renderExplorer() {
  const q = $('explorerSearch').value.trim().toLowerCase();
  const list = explorerData.filter(r => !q || Object.values(r).join(' ').toLowerCase().includes(q));
  $('explorerCount').textContent = list.length + ' of ' + explorerData.length + ' documents';
  drawTable(list, 'explorerTable');
}

// ---------- Refresh everything ----------
async function refreshAll() {
  try {
    await Promise.all([loadDashboard(), loadStations(), loadBookings(), loadReport(), loadExplorer()]);
    $('dot').className = 'dot on';
    $('statusText').textContent = 'Connected';
    $('lastUpdated').textContent = 'Last updated: ' + new Date().toLocaleTimeString();
  } catch (e) {
    $('dot').className = 'dot off';
    $('statusText').textContent = 'Server offline';
    console.error(e);
  }
}

// ---------- Setup ----------
COLLECTIONS.forEach(c => $('explorerCol').add(new Option(c, c)));

$('refreshBtn').onclick = refreshAll;
$('cityFilter').onchange = renderStations;
$('bookingSearch').oninput = renderBookings;
$('explorerSearch').oninput = renderExplorer;
$('explorerCol').onchange = () => { $('explorerSearch').value = ''; loadExplorer(); };
$('reportTabs').onclick = e => {
  const b = e.target.closest('.tab');
  if (!b) return;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  b.classList.add('active');
  currentReport = b.dataset.report;
  loadReport();
};

refreshAll();
setInterval(() => { if ($('liveToggle').checked) refreshAll(); }, 5000);