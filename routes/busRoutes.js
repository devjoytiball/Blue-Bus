const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Search buses
router.get("/search", (req, res) => {

    const { from, to, date } = req.query;

    if (!from || !to || !date) {
        return res.status(400).send("Please enter From, To and Date");
    }

    const sql = `
        SELECT
            schedules.id AS schedule_id,
            buses.id AS bus_id,
            buses.bus_number,
            buses.bus_name,
            buses.bus_type,
            buses.total_seats,
            routes.source,
            routes.destination,
            schedules.journey_date,
            schedules.departure_time,
            schedules.arrival_time,
            schedules.fare,
            schedules.status
        FROM schedules

        JOIN buses
            ON schedules.bus_id = buses.id

        JOIN routes
            ON schedules.route_id = routes.id

        WHERE routes.source = ?
        AND routes.destination = ?
        AND schedules.journey_date = ?
        AND schedules.status = 'SCHEDULED'
        AND buses.status = 'ACTIVE'
    `;

    db.query(sql, [from, to, date], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).send("Database error");
        }

        res.render("buses", {
            buses: results,
            from,
            to,
            date
        });

    });

});
// =========================================
// SEAT SELECTION
// =========================================

router.get("/seats/:scheduleId", (req, res) => {

    const scheduleId = req.params.scheduleId;

    const sql = `
        SELECT
            schedule_seats.id AS schedule_seat_id,
            seats.id AS seat_id,
            seats.seat_number,
            seats.seat_type,
            schedule_seats.status,
            buses.bus_name,
            buses.bus_type,
            schedules.fare,
            schedules.departure_time,
            schedules.arrival_time,
            routes.source,
            routes.destination,
            schedules.journey_date

        FROM schedule_seats

        JOIN seats
            ON schedule_seats.seat_id = seats.id

        JOIN schedules
            ON schedule_seats.schedule_id = schedules.id

        JOIN buses
            ON schedules.bus_id = buses.id

        JOIN routes
            ON schedules.route_id = routes.id

        WHERE schedule_seats.schedule_id = ?

        ORDER BY seats.id
    `;

    db.query(sql, [scheduleId], (err, seats) => {

        if (err) {
            console.log("Seat Error:", err);
            return res.status(500).send("Database error");
        }

        if (seats.length === 0) {
            return res.status(404).send("No seats found");
        }

        res.render("seats", {
            seats: seats,
            scheduleId: scheduleId
        });

    });

});

// =========================================
// BOOKING PAGE
// =========================================

router.get("/booking", (req, res) => {

    const {
        scheduleId,
        seats,
        total
    } = req.query;

    if (!scheduleId || !seats || !total) {
        return res.status(400).send("Booking information missing");
    }

    res.render("booking", {
        scheduleId,
        seats,
        total
    });

});

// =========================================
// CONFIRM BOOKING
// =========================================

router.post("/confirm-booking", (req, res) => {

    const {
        scheduleId,
        selectedSeats,
        passengerName,
        passengerEmail,
        passengerPhone
    } = req.body;

    if (!req.session.user) {
        return res.redirect("/auth/login");
    }

    if (!scheduleId || !selectedSeats) {
        return res.status(400).send("Please select a bus and seats.");
    }

    const seats = selectedSeats
        .split(",")
        .map(seat => seat.trim())
        .filter(Boolean);

    if (seats.length === 0) {
        return res.status(400).send("Please select at least one seat.");
    }

    if (new Set(seats).size !== seats.length) {
        return res.status(400).send("Duplicate seats are not allowed.");
    }

    const placeholders = seats.map(() => "?").join(",");
    const userId = req.session.user.id;

    // Get fare
    const fareSql = "SELECT fare FROM schedules WHERE id = ?";

    db.query(fareSql, [scheduleId], (fareErr, fareRows) => {

        if (fareErr) {
            console.log(fareErr);
            return res.status(500).send("Fare checking failed.");
        }

        if (fareRows.length === 0) {
            return res.status(404).send("Schedule not found.");
        }

        const price = Number(fareRows[0].fare);
        const totalAmount = price * seats.length;
        const bookingReference = "BUS" + Date.now();

        // Check selected seats
        const seatSql = `
            SELECT ss.seat_id
            FROM schedule_seats ss
            JOIN seats s ON s.id = ss.seat_id
            WHERE ss.schedule_id = ?
              AND s.seat_number IN (${placeholders})
              AND ss.status = 'AVAILABLE'
        `;

        db.query(seatSql, [scheduleId, ...seats], (seatErr, seatRows) => {

            if (seatErr) {
                console.log(seatErr);
                return res.status(500).send("Seat checking failed.");
            }

            if (seatRows.length !== seats.length) {
                return res.status(400).send(
                    "Some seats are unavailable. Please select again."
                );
            }

            const bookingSql = `
                INSERT INTO bookings (
                    booking_reference,
                    user_id,
                    schedule_id,
                    total_amount,
                    booking_status,
                    payment_status
                )
                VALUES (?, ?, ?, ?, 'CONFIRMED', 'PENDING')
            `;

            db.query(
                bookingSql,
                [bookingReference, userId, scheduleId, totalAmount],
                (bookingErr, result) => {

                    if (bookingErr) {
                        console.log(bookingErr);
                        return res.status(500).send("Booking failed.");
                    }

                    const bookingId = result.insertId;

                    // Save seats linked to this booking
                    const seatValues = seatRows.map(seat => [
                        bookingId,
                        seat.seat_id
                    ]);

                    const insertSeatSql = `
                        INSERT INTO booking_seats (booking_id, seat_id)
                        VALUES ${seatValues.map(() => "(?, ?)").join(", ")}
                    `;

                    db.query(
                        insertSeatSql,
                        seatValues.flat(),
                        (insertErr) => {

                            if (insertErr) {
                                console.log(insertErr);
                                return res.status(500).send(
                                    "Booking created, but saving seats failed."
                                );
                            }

                            // Mark seats as booked
                            const updateSql = `
                                UPDATE schedule_seats
                                SET status = 'BOOKED',
                                    locked_until = NULL
                                WHERE schedule_id = ?
                                  AND seat_id IN (${placeholders})
                                  AND status = 'AVAILABLE'
                            `;

                            db.query(
                                updateSql,
                                [
                                    scheduleId,
                                    ...seatRows.map(seat => seat.seat_id)
                                ],
                                (updateErr, updateResult) => {

                                    if (updateErr) {
                                        console.log(updateErr);
                                        return res.status(500).send(
                                            "Booking saved, but seat update failed."
                                        );
                                    }

                                    if (updateResult.affectedRows !== seatRows.length) {
                                        return res.status(409).send(
                                            "Seat availability changed. Please try again."
                                        );
                                    }

                                    return res.render("booking-success", {
                                        bookingReference,
                                        passengerName,
                                        passengerEmail,
                                        passengerPhone,
                                        selectedSeats,
                                        totalAmount,
                                        price
                                    });
                                }
                            );
                        }
                    );
                }
            );
        });
    });
});

// =========================================
// LOCK SEATS
// =========================================

router.post("/lock-seats", (req, res) => {

    const {
        scheduleId,
        seatIds
    } = req.body;

    if (!scheduleId || !seatIds || seatIds.length === 0) {
        return res.status(400).json({
            success: false,
            message: "No seats selected"
        });
    }

    const placeholders = seatIds.map(() => "?").join(",");

    const checkSql = `
        SELECT id, seat_id, status, locked_until
        FROM schedule_seats
        WHERE schedule_id = ?
        AND seat_id IN (${placeholders})
    `;

    db.query(
        checkSql,
        [scheduleId, ...seatIds],
        (err, rows) => {

            if (err) {
                console.log(err);

                return res.status(500).json({
                    success: false,
                    message: "Database error"
                });
            }

            const now = new Date();

            const unavailable = rows.filter(row => {

                if (row.status === "BOOKED") {
                    return true;
                }

                if (
                    row.locked_until &&
                    new Date(row.locked_until) > now
                ) {
                    return true;
                }

                return false;

            });

            if (unavailable.length > 0) {

                return res.status(409).json({
                    success: false,
                    message: "One or more seats are already locked or booked"
                });

            }

            const lockUntil =
                new Date(Date.now() + 5 * 60 * 1000);


            const updateSql = `
                UPDATE schedule_seats
                SET
                    status = 'LOCKED',
                    locked_until = ?
                WHERE schedule_id = ?
                AND seat_id IN (${placeholders})
            `;


            db.query(
                updateSql,
                [
                    lockUntil,
                    scheduleId,
                    ...seatIds
                ],
                (updateErr) => {

                    if (updateErr) {

                        console.log(updateErr);

                        return res.status(500).json({
                            success: false,
                            message: "Could not lock seats"
                        });

                    }

                    res.json({
                        success: true,
                        message: "Seats locked successfully",
                        lockedUntil: lockUntil
                    });

                }
            );

        }
    );

});

// =========================================
// RELEASE EXPIRED SEAT LOCKS
// =========================================

router.post("/release-expired-seats", (req, res) => {

    const sql = `
        UPDATE schedule_seats
        SET
            status = 'AVAILABLE',
            locked_until = NULL
        WHERE status = 'LOCKED'
        AND locked_until < NOW()
    `;

    db.query(sql, (err) => {

        if (err) {

            console.log(err);

            return res.status(500).json({
                success: false
            });

        }

        res.json({
            success: true
        });

    });

});

// My Bookings
router.get("/my-bookings", (req, res) => {

    if (!req.session.user) {
        return res.redirect("/auth/login");
    }

    const userId = req.session.user.id;

    const sql = `
        SELECT
            id,
            booking_reference,
            schedule_id,
            total_amount,
            booking_status,
            payment_status,
            booked_at
        FROM bookings
        WHERE user_id = ?
        ORDER BY booked_at DESC
    `;

    db.query(sql, [userId], (err, bookings) => {

        if (err) {
            console.log(err);
            return res.status(500).send("Could not load bookings");
        }

        res.render("my-bookings", {
            bookings
        });
    });
});

/* Get the latest seat status for a schedule */
router.get("/seat-status/:scheduleId", (req, res) => {
    const scheduleId = Number(req.params.scheduleId);

    if (!Number.isInteger(scheduleId) || scheduleId < 1) {
        return res.status(400).json({
            success: false,
            message: "Invalid schedule ID"
        });
    }

    // Release expired seat locks first
    const releaseSql = `
        UPDATE schedule_seats
        SET status = 'AVAILABLE', locked_until = NULL
        WHERE schedule_id = ?
          AND status = 'LOCKED'
          AND locked_until IS NOT NULL
          AND locked_until <= NOW()
    `;

    db.query(releaseSql, [scheduleId], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({
                success: false,
                message: "Could not refresh seat status"
            });
        }

        const sql = `
            SELECT
                ss.seat_id,
                s.seat_number,
                ss.status,
                ss.locked_until
            FROM schedule_seats ss
            JOIN seats s ON s.id = ss.seat_id
            WHERE ss.schedule_id = ?
            ORDER BY s.seat_number
        `;

        db.query(sql, [scheduleId], (err, seats) => {
            if (err) {
                console.error(err);
                return res.status(500).json({
                    success: false,
                    message: "Could not load seats"
                });
            }

            res.json({
                success: true,
                seats
            });
        });
    });
});
router.get("/", (req, res) => {

    const sql = `
        SELECT
            buses.id AS bus_id,
            buses.bus_number,
            buses.bus_name,
            buses.bus_type,
            buses.operator_name,
            buses.total_seats,
            buses.status,

            routes.source,
            routes.destination,

            schedules.id AS schedule_id,
            schedules.journey_date,
            schedules.departure_time,
            schedules.arrival_time,
            schedules.fare

        FROM buses

        LEFT JOIN schedules
            ON schedules.bus_id = buses.id

        LEFT JOIN routes
            ON routes.id = schedules.route_id

        ORDER BY schedules.journey_date ASC
    `;

    db.query(sql, (err, buses) => {

        if (err) {
            console.log("Buses loading error:", err);
            return res.status(500).send("Unable to load buses");
        }

        res.render("buses", {
            buses,
            from: req.query.from || "",
            to: req.query.to || "",
            date: req.query.date || ""
        });

    });

});
module.exports = router;