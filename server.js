const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const session = require("express-session");
const cors = require("cors");

dotenv.config();

const db = require("./config/db");
const busRoutes = require("./routes/busRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    }
}));
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use("/api/buses", busRoutes);
app.use("/auth", authRoutes);
app.use("/admin", adminRoutes);

app.get("/", (req, res) => {

    const { from, to, date } = req.query;

    // Normal homepage
    if (!from || !to || !date) {
        return res.render("index");
    }

    // Search buses
    const sql = `
        SELECT
            schedules.id AS schedule_id,
            buses.id AS bus_id,
            buses.bus_number,
            buses.bus_name,
            buses.bus_type,
            buses.total_seats,
            buses.status AS bus_status,
            routes.source,
            routes.destination,
            schedules.journey_date,
            schedules.departure_time,
            schedules.arrival_time,
            schedules.fare,
            schedules.status AS schedule_status
        FROM schedules
        JOIN buses
            ON schedules.bus_id = buses.id
        JOIN routes
            ON schedules.route_id = routes.id
        WHERE LOWER(TRIM(routes.source)) = LOWER(TRIM(?))
        AND LOWER(TRIM(routes.destination)) = LOWER(TRIM(?))
        AND schedules.journey_date = ?
        AND schedules.status = 'SCHEDULED'
        AND buses.status = 'ACTIVE'
    `;

    db.query(sql, [from, to, date], (err, results) => {

        if (err) {
            console.log("SEARCH DATABASE ERROR:", err);
            return res.status(500).send("Database error");
        }

        console.log("Buses found:", results.length);

        res.render("buses", {
            buses: results,
            from: from,
            to: to,
            date: date
        });

    });

});
app.get("/test-db", (req, res) => {
    db.query("SELECT 1 AS test", (err, result) => {
        if (err) {
            return res.status(500).send("Database Error");
        }

        res.send("MySQL is working successfully!");
    });
});

// Start server
const PORT = process.env.PORT || 8080;
app.listen(PORT,"0.0.0.0",()=>{
    console.log(`server running on port ${PORT}`);
});