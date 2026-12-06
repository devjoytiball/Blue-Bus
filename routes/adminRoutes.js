
const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../config/db");

const router = express.Router();

// Admin login page
router.get("/login", (req, res) => {
    res.render("admin-login");
});

// Admin login
router.post("/login", (req, res) => {
    const { email, password } = req.body;

    db.query(
        "SELECT * FROM admins WHERE email = ?",
        [email],
        async (err, results) => {
            if (err) {
                console.log(err);
                return res.status(500).send("Database error");
            }

            if (results.length === 0) {
                return res.status(401).send("Invalid credentials");
            }

            const admin = results[0];
            const valid = await bcrypt.compare(
                password,
                admin.password
            );

            if (!valid) {
                return res.status(401).send("Invalid credentials");
            }

            req.session.admin = {
                id: admin.id,
                name: admin.name,
                email: admin.email
            };

            res.redirect("/admin/dashboard");
        }
    );
});

// Protect admin pages
function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.redirect("/admin/login");
    }
    next();
}

// Dashboard
router.get("/dashboard", requireAdmin, (req, res) => {
    const sql = `
        SELECT
            (SELECT COUNT(*) FROM bookings) AS totalBookings,
            (SELECT COUNT(*) FROM users) AS totalUsers,
            (SELECT COUNT(*) FROM buses) AS totalBuses
    `;

    db.query(sql, (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Dashboard database error");
        }

        res.render("admin-dashboard", {
            admin: req.session.admin,
            stats: results[0]
        });
    });
});

// View all bookings
router.get("/bookings", requireAdmin, (req, res) => {
    const sql = `
        SELECT
            id,
            booking_reference,
            user_id,
            schedule_id,
            total_amount,
            booking_status,
            payment_status,
            booked_at
        FROM bookings
        ORDER BY booked_at DESC
    `;

    db.query(sql, (err, bookings) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Could not load bookings");
        }

        res.render("admin-bookings", { bookings });
    });
});


// Admin logout
router.get("/logout", (req, res) => {
    req.session.admin = null;
    res.redirect("/admin/login");
});

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.redirect("/admin/login");
    }
    next();
}

// Show and manage buses
router.get("/buses", requireAdmin, (req, res) => {
    db.query("SELECT * FROM buses ORDER BY id DESC", (err, buses) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Could not load buses");
        }

        res.render("admin-buses", { buses });
    });
});

// Add a bus
router.post("/buses/add", requireAdmin, (req, res) => {
    const {
        bus_name,
        bus_number,
        bus_type,
        total_seats,
        operator_name
    } = req.body;

    if (!bus_name || !bus_number || !bus_type ||
        !total_seats || Number(total_seats) < 1) {
        return res.status(400).send("Please enter valid bus details");
    }

    const sql = `
        INSERT INTO buses
        (bus_name, bus_number, bus_type, total_seats, operator_name, status)
        VALUES (?, ?, ?, ?, ?, 'ACTIVE')
    `;

    db.query(
        sql,
        [
            bus_name,
            bus_number,
            bus_type,
            Number(total_seats),
            operator_name || null
        ],
        (err) => {
            if (err) {
                console.log(err);
                return res.status(500).send(
                    "Could not add bus. Check whether the bus number already exists."
                );
            }

            res.redirect("/admin/buses");
        }
    );
});

// Delete a bus only if it has no schedules
router.post("/buses/delete/:id", requireAdmin, (req, res) => {
    const busId = req.params.id;

    db.query(
        "SELECT COUNT(*) AS total FROM schedules WHERE bus_id = ?",
        [busId],
        (err, results) => {
            if (err) {
                console.log(err);
                return res.status(500).send("Could not check bus schedules");
            }

            if (results[0].total > 0) {
                return res.status(400).send(
                    "This bus has schedules. Remove or reassign them before deleting."
                );
            }

            db.query(
                "DELETE FROM buses WHERE id = ?",
                [busId],
                (deleteErr) => {
                    if (deleteErr) {
                        console.log(deleteErr);
                        return res.status(500).send("Could not delete bus");
                    }

                    res.redirect("/admin/buses");
                }
            );
        }
    );
});

/* Show schedule management page */
router.get("/schedules", requireAdmin, (req, res) => {
    const busSql = `
        SELECT id, bus_name, bus_number
        FROM buses
        WHERE status = 'ACTIVE'
        ORDER BY bus_name
    `;

    db.query(busSql, (err, buses) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Could not load buses");
        }

        db.query("SELECT id, source, destination FROM routes ORDER BY source",
            (err, routes) => {
                if (err) {
                    console.log(err);
                    return res.status(500).send("Could not load routes");
                }

                const scheduleSql = `
                    SELECT
                        s.id,
                        b.bus_name,
                        r.source,
                        r.destination,
                        s.journey_date,
                        s.departure_time,
                        s.arrival_time,
                        s.fare,
                        s.status
                    FROM schedules s
                    JOIN buses b ON s.bus_id = b.id
                    JOIN routes r ON s.route_id = r.id
                    ORDER BY s.journey_date DESC, s.departure_time
                `;

                db.query(scheduleSql, (err, schedules) => {
                    if (err) {
                        console.log(err);
                        return res.status(500).send(
                            "Could not load schedules"
                        );
                    }

                    res.render("admin-schedules", {
                        buses,
                        routes,
                        schedules
                    });
                });
            }
        );
    });
});

/* Add a schedule */
router.post("/schedules/add", requireAdmin, (req, res) => {
    const {
        bus_id,
        route_id,
        journey_date,
        departure_time,
        arrival_time,
        fare
    } = req.body;

    if (
        !bus_id || !route_id || !journey_date ||
        !departure_time || !arrival_time ||
        fare === "" || fare == null ||
        !Number.isFinite(Number(fare)) || Number(fare) <= 0
    ) {
        return res.status(400).send("Please enter valid schedule details");
    }

    const sql = `
        INSERT INTO schedules
        (bus_id, route_id, journey_date, departure_time,
         arrival_time, fare, status)
        VALUES (?, ?, ?, ?, ?, ?, 'SCHEDULED')
    `;

    db.query(sql, [
        bus_id,
        route_id,
        journey_date,
        departure_time,
        arrival_time,
        Number(fare)
    ], (err) => {
        if (err) {
            console.log(err);
            return res.status(500).send("Could not add schedule");
        }

        res.redirect("/admin/schedules");
    });
});


/* Delete booking and release its seats */
router.post("/delete-booking/:id", requireAdmin, (req, res) => {
    const bookingId = Number(req.params.id);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
        return res.status(400).send("Invalid booking ID");
    }

    // Get booking details before deleting it
    const getBookingSql = `
        SELECT id, schedule_id, selected_seats
        FROM bookings
        WHERE id = ?
    `;

    db.query(getBookingSql, [bookingId], (err, rows) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Could not find booking");
        }

        if (rows.length === 0) {
            return res.status(404).send("Booking not found");
        }

        const booking = rows[0];

        // Release the seats using booking_seats
        const getSeatsSql = `
            SELECT seat_id
            FROM booking_seats
            WHERE booking_id = ?
        `;

        db.query(getSeatsSql, [bookingId], (seatErr, seatRows) => {
            if (seatErr) {
                console.error(seatErr);
                return res.status(500).send("Could not find booked seats");
            }

            const releaseSeats = (callback) => {
                if (!booking.schedule_id || seatRows.length === 0) {
                    return callback();
                }

                const seatIds = seatRows.map(row => row.seat_id);
                const placeholders = seatIds.map(() => "?").join(",");

                const releaseSql = `
                    UPDATE schedule_seats
                    SET status = 'AVAILABLE',
                        locked_until = NULL
                    WHERE schedule_id = ?
                      AND seat_id IN (${placeholders})
                      AND status = 'BOOKED'
                `;

                db.query(
                    releaseSql,
                    [booking.schedule_id, ...seatIds],
                    callback
                );
            };

            releaseSeats((releaseErr) => {
                if (releaseErr) {
                    console.error(releaseErr);
                    return res.status(500).send("Could not release seats");
                }

                // Delete the linked seat records first
                db.query(
                    "DELETE FROM booking_seats WHERE booking_id = ?",
                    [bookingId],
                    (linkErr) => {
                        if (linkErr) {
                            console.error(linkErr);
                            return res.status(500).send("Could not delete booking seats");
                        }

                        db.query(
                            "DELETE FROM bookings WHERE id = ?",
                            [bookingId],
                            (deleteErr) => {
                                if (deleteErr) {
                                    console.error(deleteErr);
                                    return res.status(500).send("Could not delete booking");
                                }

                                return res.redirect("/admin/bookings");
                            }
                        );
                    }
                );
            });
        });
    });
});

router.post("/release-seats/:id", requireAdmin, (req, res) => {
    const bookingId = Number(req.params.id);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
        return res.status(400).send("Invalid booking ID");
    }

    const sql = `
        SELECT schedule_id
        FROM bookings
        WHERE id = ?
    `;

    db.query(sql, [bookingId], (err, bookings) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Database error");
        }

        if (bookings.length === 0) {
            return res.status(404).send("Booking not found");
        }

        const scheduleId = bookings[0].schedule_id;

        db.query(
            `SELECT seat_id FROM booking_seats WHERE booking_id = ?`,
            [bookingId],
            (seatErr, seats) => {
                if (seatErr) {
                    console.error(seatErr);
                    return res.status(500).send("Could not find seats");
                }

                if (seats.length === 0) {
                    return res.status(400).send(
                        "No linked seats found for this booking"
                    );
                }

                const ids = seats.map(seat => seat.seat_id);
                const placeholders = ids.map(() => "?").join(",");

                const updateSql = `
                    UPDATE schedule_seats
                    SET status = 'AVAILABLE',
                        locked_until = NULL
                    WHERE schedule_id = ?
                      AND seat_id IN (${placeholders})
                `;

                db.query(
                    updateSql,
                    [scheduleId, ...ids],
                    updateErr => {
                        if (updateErr) {
                            console.error(updateErr);
                            return res.status(500).send("Could not release seats");
                        }

                        res.redirect("/admin/bookings");
                    }
                );
            }
        );
    });
});

module.exports = router;