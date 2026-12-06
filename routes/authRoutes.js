const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../config/db");

const router = express.Router();

// Register page
router.get("/register", (req, res) => {
    res.render("register");
});

// Register user
router.post("/register", async (req, res) => {

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.send("Please fill all fields");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const sql = `
        INSERT INTO users (name, email, password)
        VALUES (?, ?, ?)
    `;

    db.query(
        sql,
        [name, email, hashedPassword],
        (err) => {

            if (err) {
                console.log(err);
                return res.send("Email already registered");
            }

            res.redirect("/auth/login");
        }
    );
});

// Login page
router.get("/login", (req, res) => {
    res.render("login");
});

// Login user
router.post("/login", (req, res) => {

    const { email, password } = req.body;

    const sql = `
        SELECT *
        FROM users
        WHERE email = ?
    `;

    db.query(sql, [email], async (err, results) => {

        if (err) {
            console.log(err);
            return res.send("Database error");
        }

        if (results.length === 0) {
            return res.send("Invalid email or password");
        }

        const user = results[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {
            return res.send("Invalid email or password");
        }

        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email
        };

        res.redirect("/");
    });
});

// Logout
router.get("/logout", (req, res) => {

    req.session.destroy(() => {
        res.redirect("/");
    });

});

module.exports = router;