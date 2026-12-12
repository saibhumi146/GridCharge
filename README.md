# ⚡ GridCharge – EV Charging & Smart Grid Management System

**An intelligent platform for managing Electric Vehicle (EV) charging infrastructure and optimizing electricity distribution through smart grid management.**

GridCharge is a database-driven web application designed to simplify EV charging operations by connecting electric vehicles, charging stations, chargers, grid substations, bookings, and electricity tariffs into a centralized management system.

The project focuses on efficient charging management, structured data handling, and better utilization of electricity resources.

## 🎯 Project Objectives

- Develop a centralized platform for managing EV charging infrastructure.
- Maintain records of EV users, vehicles, charging stations, and chargers.
- Manage charging bookings and charging session records.
- Organize electricity tariffs and grid substation information.
- Generate meaningful reports for charging activity and electricity usage.
- Explore smart grid concepts such as demand management and efficient electricity distribution.

## ✨ Key Features

- **User Management:** Maintain user information and account records.
- **EV Management:** Store and manage electric vehicle details.
- **Charging Station Management:** Maintain charging station information.
- **Charger Management:** Organize charger availability and specifications.
- **Booking Management:** Manage EV charging reservations.
- **Charging Session Tracking:** Maintain charging session records.
- **Tariff Management:** Store and manage electricity pricing information.
- **Grid Substation Management:** Maintain information about grid substations.
- **Report Generation:** Analyze station-wise, monthly, tariff-based, and charging usage data.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Frontend structure |
| CSS3 | Styling and layout |
| JavaScript | Client-side functionality |
| Node.js | Backend runtime |
| Express.js | Server-side framework |
| MongoDB | NoSQL database |
| MongoDB Compass | Database visualization and management |

## 🗄️ Database Structure

The project uses MongoDB with the database name `ev_charging_db`.

The database consists of the following collections:

| Collection | Description |
|---|---|
| users | User information |
| evs | Electric vehicle records |
| grid_substations | Grid substation details |
| charging_stations | Charging station information |
| chargers | Charger details |
| tariffs | Electricity tariff information |
| bookings | Charging booking records |
| charging_sessions | Charging session records |

## 📁 Project Structure

```text
GridCharge/
│
├── public/
│   └── index.html
│
├── server.js
├── package.json
└── README.md
```

## ⚙️ Installation & Setup

### Prerequisites

Make sure you have installed:

- Node.js
- MongoDB
- MongoDB Compass (optional)
- Visual Studio Code

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/gridcharge-smart-ev-management.git
```

### 2. Navigate to the project directory

```bash
cd gridcharge-smart-ev-management
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure MongoDB

Make sure your MongoDB server is running locally.

The application uses the following database:

```text
mongodb://127.0.0.1:27017/ev_charging_db
```

### 5. Start the application

```bash
node server.js
```

### 6. Open in your browser

```text
http://localhost:3000
```

## 📊 Project Scope

GridCharge brings together database management and EV charging infrastructure into one application.

The system provides a foundation for managing charging operations and exploring intelligent electricity utilization through smart grid concepts.

## 🚀 Future Enhancements

- Real-time electricity demand monitoring.
- Intelligent charging schedule optimization.
- Peak-hour demand management.
- Integration with renewable energy sources.
- Interactive analytics dashboard.
- Role-based authentication and access control.
- EV charging cost estimation.
- Smart notifications for charging status.

## 🎓 Project Information

**Project Name:** GridCharge – EV Charging & Smart Grid Management System

**Domain:** Database Management Systems | Electric Vehicle Infrastructure | Smart Grid Technology

**Backend:** Node.js and Express.js

**Database:** MongoDB

---

*Built as a practical exploration of database management, web development, and intelligent EV charging infrastructure.*
