
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();

app.use(cors({
  origin: [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
  ],
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json());

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error("JWT_SECRET is missing in .env file");
  process.exit(1);
}

// MYSQL CONNECTION
const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  allowPublicKeyRetrieval: true
});

// JWT AUTHENTICATION MIDDLEWARE
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access denied. Please login."
    });
  }

  jwt.verify(token, JWT_SECRET, (error, user) => {
    if (error) {
      return res.status(403).json({
        success: false,
        message: "Invalid or expired token"
      });
    }

    req.user = user;
    next();
  });
}

// HOME ROUTE
app.get("/", (req, res) => {
  res.json({
    message: "Welcome to JobTrack Backend API",
    status: "Server is running"
  });
});

// DATABASE TEST
app.get("/api/db-test", async (req, res) => {
  try {
    const [result] = await db.query("SELECT 1 AS connected");

    res.json({
      success: true,
      message: "MySQL connected successfully",
      data: result
    });
  } catch (error) {
    console.error("Database error:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed"
    });
  }
});

// SIGNUP
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required"
      });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid name and email"
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    const [existingUser] = await db.execute(
      "SELECT id FROM users WHERE email = ?",
      [cleanEmail]
    );

    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
      `INSERT INTO users (name, email, password_hash)
       VALUES (?, ?, ?)`,
      [cleanName, cleanEmail, passwordHash]
    );

    const user = {
      id: result.insertId,
      name: cleanName,
      email: cleanEmail
    };

    const token = jwt.sign(
      { id: user.id },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user
    });

  } catch (error) {
    console.error("Signup error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to create account"
    });
  }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    const [users] = await db.execute(
      "SELECT id, name, email, password_hash FROM users WHERE email = ?",
      [cleanEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const user = users[0];

    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      { id: user.id },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to login"
    });
  }
});

// GET LOGGED-IN USER
app.get("/api/auth/me", authenticateToken, async (req, res) => {
  try {
    const [users] = await db.execute(
      "SELECT id, name, email FROM users WHERE id = ?",
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.json({
      success: true,
      user: users[0]
    });

  } catch (error) {
    console.error("User error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch user"
    });
  }
});

// GET ALL APPLICATIONS OF LOGGED-IN USER
app.get("/api/applications", authenticateToken, async (req, res) => {
  try {
    const [applications] = await db.execute(
      "SELECT * FROM applications WHERE user_id = ? ORDER BY id DESC",
      [req.user.id]
    );

    res.json({
      success: true,
      count: applications.length,
      data: applications
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch applications"
    });
  }
});

// GET SINGLE APPLICATION
app.get("/api/applications/:id", authenticateToken, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID"
      });
    }

    const [rows] = await db.execute(
      "SELECT * FROM applications WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch application"
    });
  }
});

// ADD APPLICATION
app.post("/api/applications", authenticateToken, async (req, res) => {
  try {
    const {
      company,
      role,
      location,
      type,
      status,
      date
    } = req.body;

    if (!company || !role || !location || !type || !status || !date) {
      return res.status(400).json({
        success: false,
        message: "Please provide all application details"
      });
    }

    const [result] = await db.execute(
      `INSERT INTO applications
       (company, role, location, type, status, date, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [company, role, location, type, status, date, req.user.id]
    );

    const [newApplication] = await db.execute(
      "SELECT * FROM applications WHERE id = ? AND user_id = ?",
      [result.insertId, req.user.id]
    );

    res.status(201).json({
      success: true,
      message: "Application added successfully",
      data: newApplication[0]
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to add application"
    });
  }
});

// UPDATE APPLICATION
app.put("/api/applications/:id", authenticateToken, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID"
      });
    }

    const {
      company,
      role,
      location,
      type,
      status,
      date
    } = req.body;

    if (!company || !role || !location || !type || !status || !date) {
      return res.status(400).json({
        success: false,
        message: "Please provide all application details"
      });
    }

    const [existing] = await db.execute(
      "SELECT id FROM applications WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    await db.execute(
      `UPDATE applications
       SET company = ?,
           role = ?,
           location = ?,
           type = ?,
           status = ?,
           date = ?
       WHERE id = ? AND user_id = ?`,
      [company, role, location, type, status, date, id, req.user.id]
    );

    const [updatedApplication] = await db.execute(
      "SELECT * FROM applications WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    res.json({
      success: true,
      message: "Application updated successfully",
      data: updatedApplication[0]
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to update application"
    });
  }
});

// DELETE APPLICATION
app.delete("/api/applications/:id", authenticateToken, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID"
      });
    }

    const [result] = await db.execute(
      "DELETE FROM applications WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    res.json({
      success: true,
      message: "Application deleted successfully"
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to delete application"
    });
  }
});

// START SERVER
async function startServer() {
  try {
    const connection = await db.getConnection();

    console.log("MySQL Database Connected Successfully!");

    connection.release();

    app.listen(PORT, () => {
      console.log(`JobTrack Backend running on http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error("MySQL Connection Failed:", error.message);
    process.exit(1);
  }
}

startServer();
