
const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../config/db");

const router = express.Router();

router.post("/register-admin", async (req, res) => {
  try {
    const { name, email, password, setupSecret } = req.body;

    // Validate setup secret
    if (!process.env.ADMIN_SETUP_SECRET ||
        setupSecret !== process.env.ADMIN_SETUP_SECRET) {
      return res.status(403).json({
        message: "Invalid setup secret"
      });
    }

    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({
        message: "Name, valid email and password (minimum 8 characters) required"
      });
    }

    // Only allow initial admin creation
    const existingAdmin = await pool.query(
      "SELECT id FROM users WHERE role = $1 LIMIT 1",
      ["admin"]
    );

    if (existingAdmin.rows.length > 0) {
      return res.status(403).json({
        message: "Admin account already exists"
      });
    }

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
      [name, email.toLowerCase(), hashedPassword, "admin"]
    );

    return res.status(201).json({
      message: "Admin account created successfully",
      user: result.rows[0]
    });

  } catch (error) {
    console.error("Admin registration error:", error);

    return res.status(500).json({
      message: "Admin registration failed"
    });
  }
});

module.exports = router;
