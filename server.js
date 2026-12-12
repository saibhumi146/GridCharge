const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.static('public'));

const client = new MongoClient(process.env.MONGO_URI);
let db;

const COLLECTIONS = [
  'users',
  'evs',
  'grid_substations',
  'charging_stations',
  'chargers',
  'tariffs',
  'bookings',
  'charging_sessions'
];

const un = f => ({
  $unwind: {
    path: '$' + f,
    preserveNullAndEmptyArrays: true
  }
});

async function start() {
  await client.connect();

  db = client.db('ev_charging_db');

  console.log('Connected to MongoDB');

  app.listen(3000, () => {
    console.log('Website running at http://localhost:3000');
  });
}

start().catch(err => {
  console.error('Could not connect to MongoDB:', err.message);
  process.exit(1);
});


// ---------- Dashboard numbers ----------

app.get('/api/dashboard', async (req, res) => {
  try {
    const out = {};

    const counts = await Promise.all(
      COLLECTIONS.map(n => db.collection(n).countDocuments())
    );

    COLLECTIONS.forEach((n, i) => {
      out[n] = counts[i];
    });

    const t = await db.collection('charging_sessions').aggregate([
      {
        $group: {
          _id: null,
          revenue: { $sum: '$cost' },
          energy: { $sum: '$energy_kwh' }
        }
      }
    ]).toArray();

    out.revenue = t.length ? t[0].revenue : 0;
    out.energy = t.length ? t[0].energy : 0;

    res.json(out);

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});


// ---------- Stations ----------

app.get('/api/stations', async (req, res) => {
  try {

    const data = await db.collection('charging_stations').aggregate([

      {
        $lookup: {
          from: 'grid_substations',
          localField: 'substation_id',
          foreignField: 'substation_id',
          as: 'sub'
        }
      },

      un('sub'),

      {
        $lookup: {
          from: 'chargers',
          localField: 'station_id',
          foreignField: 'station_id',
          as: 'chargers'
        }
      },

      {
        $lookup: {
          from: 'tariffs',
          localField: 'station_id',
          foreignField: 'station_id',
          as: 'tariffs'
        }
      },

      {
        $sort: {
          station_id: 1
        }
      },

      {
        $project: {
          _id: 0,
          station_id: 1,
          name: 1,
          city: 1,

          region: '$sub.region',

          capacity_mw: '$sub.load_capacity_mw',

          chargers: {
            $size: '$chargers'
          },

          max_power_kw: {
            $max: '$chargers.power_kw'
          },

          plans: '$tariffs.plan_name',

          min_rate: {
            $min: '$tariffs.rate_per_kwh'
          }
        }
      }

    ]).toArray();

    res.json(data);

  } catch (err) {

    res.status(500).json({
      error: err.message
    });

  }
});


// ---------- Bookings ----------

app.get('/api/bookings', async (req, res) => {

  try {

    const data = await db.collection('bookings').aggregate([

      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: 'user_id',
          as: 'u'
        }
      },

      un('u'),

      {
        $lookup: {
          from: 'evs',
          localField: 'ev_id',
          foreignField: 'ev_id',
          as: 'e'
        }
      },

      un('e'),

      {
        $lookup: {
          from: 'chargers',
          localField: 'charger_id',
          foreignField: 'charger_id',
          as: 'c'
        }
      },

      un('c'),

      {
        $lookup: {
          from: 'charging_stations',
          localField: 'c.station_id',
          foreignField: 'station_id',
          as: 's'
        }
      },

      un('s'),

      {
        $lookup: {
          from: 'charging_sessions',
          localField: 'booking_id',
          foreignField: 'booking_id',
          as: 'x'
        }
      },

      un('x'),

      {
        $sort: {
          booking_id: 1
        }
      },

      {
        $project: {
          _id: 0,
          booking_id: 1,
          user: '$u.name',
          vehicle: '$e.model',
          station: '$s.name',
          city: '$s.city',
          charger_type: '$c.type',
          start_time: 1,
          end_time: 1,
          energy_kwh: '$x.energy_kwh',
          cost: '$x.cost'
        }
      }

    ]).toArray();

    res.json(data);

  } catch (err) {

    res.status(500).json({
      error: err.message
    });

  }
});


// ---------- Raw collection viewer ----------

app.get('/api/collection/:name', async (req, res) => {

  try {

    if (!COLLECTIONS.includes(req.params.name)) {

      return res.status(404).json({
        error: 'Unknown collection'
      });

    }

    const data = await db
      .collection(req.params.name)
      .find({}, {
        projection: {
          _id: 0
        }
      })
      .toArray();

    res.json(data);

  } catch (err) {

    res.status(500).json({
      error: err.message
    });

  }
});


// ---------- Aggregation reports ----------

const joinToCharger = [

  {
    $lookup: {
      from: 'bookings',
      localField: 'booking_id',
      foreignField: 'booking_id',
      as: 'booking_info'
    }
  },

  {
    $unwind: '$booking_info'
  },

  {
    $lookup: {
      from: 'chargers',
      localField: 'booking_info.charger_id',
      foreignField: 'charger_id',
      as: 'charger_info'
    }
  },

  {
    $unwind: '$charger_info'
  }

];


const reports = {

  // Revenue by station

  station: [

    ...joinToCharger,

    {
      $lookup: {
        from: 'charging_stations',
        localField: 'charger_info.station_id',
        foreignField: 'station_id',
        as: 'station_info'
      }
    },

    {
      $unwind: '$station_info'
    },

    {
      $group: {
        _id: '$station_info.name',
        city: {
          $first: '$station_info.city'
        },

        total_energy_kwh: {
          $sum: '$energy_kwh'
        },

        total_revenue: {
          $sum: '$cost'
        }
      }
    },

    {
      $sort: {
        total_revenue: -1
      }
    },

    {
      $project: {
        _id: 0,
        station: '$_id',
        city: 1,

        total_energy_kwh: {
          $round: [
            '$total_energy_kwh',
            2
          ]
        },

        total_revenue: {
          $round: [
            '$total_revenue',
            2
          ]
        }
      }
    }

  ],


  // Revenue by month

  monthly: [

    {
      $lookup: {
        from: 'bookings',
        localField: 'booking_id',
        foreignField: 'booking_id',
        as: 'booking_info'
      }
    },

    {
      $unwind: '$booking_info'
    },

    {
      $group: {

        _id: {
          $dateToString: {
            format: '%Y-%m',
            date: '$booking_info.start_time'
          }
        },

        total_sessions: {
          $sum: 1
        },

        monthly_revenue: {
          $sum: '$cost'
        }

      }
    },

    {
      $sort: {
        _id: 1
      }
    },

    {
      $project: {
        _id: 0,
        month: '$_id',
        total_sessions: 1,

        monthly_revenue: {
          $round: [
            '$monthly_revenue',
            2
          ]
        }
      }
    }

  ],


  // Revenue by tariff

  tariff: [

    ...joinToCharger,

    {
      $lookup: {
        from: 'tariffs',
        localField: 'charger_info.station_id',
        foreignField: 'station_id',
        as: 'tariff_info'
      }
    },

    {
      $unwind: '$tariff_info'
    },

    {
      $group: {

        _id: '$tariff_info.plan_name',

        sessions_count: {
          $sum: 1
        },

        total_revenue: {
          $sum: '$cost'
        },

        avg_cost: {
          $avg: '$cost'
        }

      }
    },

    {
      $sort: {
        total_revenue: -1
      }
    },

    {
      $project: {

        _id: 0,

        plan_name: '$_id',

        sessions_count: 1,

        total_revenue: {
          $round: [
            '$total_revenue',
            2
          ]
        },

        avg_cost: {
          $round: [
            '$avg_cost',
            2
          ]
        }

      }
    }

  ],


  // Usage pattern

  usage: [

    {
      $lookup: {
        from: 'bookings',
        localField: 'booking_id',
        foreignField: 'booking_id',
        as: 'booking_info'
      }
    },

    {
      $unwind: '$booking_info'
    },

    {
      $addFields: {
        start_hour: {
          $hour: '$booking_info.start_time'
        }
      }
    },

    {
      $addFields: {

        usage_pattern: {

          $switch: {

            branches: [

              {
                case: {
                  $and: [
                    {
                      $gte: [
                        '$start_hour',
                        6
                      ]
                    },

                    {
                      $lte: [
                        '$start_hour',
                        11
                      ]
                    }
                  ]
                },

                then: 'Morning Charger'
              },

              {
                case: {
                  $and: [
                    {
                      $gte: [
                        '$start_hour',
                        12
                      ]
                    },

                    {
                      $lte: [
                        '$start_hour',
                        17
                      ]
                    }
                  ]
                },

                then: 'Afternoon Charger'
              },

              {
                case: {
                  $and: [
                    {
                      $gte: [
                        '$start_hour',
                        18
                      ]
                    },

                    {
                      $lte: [
                        '$start_hour',
                        22
                      ]
                    }
                  ]
                },

                then: 'Evening Charger'
              }

            ],

            default: 'Night Charger'

          }

        }

      }
    },

    {
      $group: {

        _id: '$usage_pattern',

        session_count: {
          $sum: 1
        },

        total_revenue: {
          $sum: '$cost'
        },

        avg_energy_kwh: {
          $avg: '$energy_kwh'
        }

      }
    },

    {
      $sort: {
        session_count: -1
      }
    },

    {
      $project: {

        _id: 0,

        usage_pattern: '$_id',

        session_count: 1,

        total_revenue: {
          $round: [
            '$total_revenue',
            2
          ]
        },

        avg_energy_kwh: {
          $round: [
            '$avg_energy_kwh',
            2
          ]
        }

      }
    }

  ]

};


// ---------- Report route ----------

app.get('/report/:name', async (req, res) => {

  try {

    const pipeline = reports[req.params.name];

    if (!pipeline) {

      return res.status(404).json({
        error: 'Unknown report'
      });

    }

    const data = await db
      .collection('charging_sessions')
      .aggregate(pipeline)
      .toArray();

    res.json(data);

  } catch (err) {

    res.status(500).json({
      error: err.message
    });

  }
});