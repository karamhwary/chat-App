const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const path = require("path");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const cors = require("cors");
require("dotenv").config();

const app = express();
const server = http.createServer(app);

// ============ إعداد CORS ============
const allowedOrigins = [
  "https://glittering-croissant-0a9fe9.netlify.app", // رابط Frontend الحالي
  "http://localhost:3000", // React local
  "http://localhost:5173", // Vite local
  "http://localhost:5000", // Backend local
];

app.use(
  cors({
    origin: function (origin, callback) {
      // السماح للطلبات من نفس الخادم (بدون origin)
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) === -1) {
        console.log("Blocked origin:", origin);
        const msg = "CORS policy does not allow access from this origin.";
        return callback(new Error(msg), false);
      }
      return callback(null, true);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-auth-token"],
    credentials: true,
  }),
);

// ============ Socket.io مع CORS ============
const io = socketIo(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || "my_super_secret_key_change_this";

// Cloudinary config (اختياري للصور)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || "",
  api_key: process.env.CLOUDINARY_API_KEY || "",
  api_secret: process.env.CLOUDINARY_API_SECRET || "",
});

// PostgreSQL connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// Middleware
app.use(express.json());

// ============ إنشاء الجداول ============
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        "isAdmin" INTEGER DEFAULT 0,
        "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        text TEXT DEFAULT '',
        "imageUrl" TEXT DEFAULT '',
        "userId" INTEGER NOT NULL,
        username VARCHAR(100) NOT NULL,
        "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("✅ PostgreSQL connected");

    // Create admin user if not exists
    const adminCheck = await pool.query(
      "SELECT * FROM users WHERE username = 'admin'",
    );
    if (adminCheck.rows.length === 0) {
      const hash = bcrypt.hashSync("admin123", 10);
      await pool.query(
        `INSERT INTO users (username, email, password, "isAdmin") VALUES ($1, $2, $3, $4)`,
        ["admin", "admin@chat.com", hash, 1],
      );
      console.log("✅ Admin user created (admin@chat.com / admin123)");
    }
  } catch (err) {
    console.error("Database error:", err);
  }
})();

// ============ Multer for image upload ============
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const extname = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowed.test(file.mimetype);
    if (extname && mimetype) return cb(null, true);
    cb(new Error("Only images are allowed"));
  },
});

// ============ Active users ============
const activeUsers = new Map();

// ============ API Routes ============

// Upload image
app.post("/api/upload", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    // If Cloudinary is configured
    if (process.env.CLOUDINARY_CLOUD_NAME) {
      const b64 = Buffer.from(req.file.buffer).toString("base64");
      const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
      const result = await cloudinary.uploader.upload(dataURI, {
        folder: "chat-app",
        transformation: [{ width: 500, height: 500, crop: "limit" }],
      });
      return res.json({ imageUrl: result.secure_url });
    }

    // Fallback: return placeholder (no image storage)
    res.json({ imageUrl: null });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Register
app.post("/api/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const existing = await pool.query(
      "SELECT * FROM users WHERE email = $1 OR username = $2",
      [email, username],
    );

    if (existing.rows.length > 0) {
      return res
        .status(400)
        .json({ message: "Username or email already exists" });
    }

    const hash = bcrypt.hashSync(password, 10);
    const result = await pool.query(
      `INSERT INTO users (username, email, password, "isAdmin") VALUES ($1, $2, $3, $4) RETURNING id, username, email, "isAdmin"`,
      [username, email, hash, 0],
    );

    const token = jwt.sign({ id: result.rows[0].id, username }, JWT_SECRET);
    res.json({ token, user: result.rows[0] });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: err.message });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);
    const user = result.rows[0];

    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const match = bcrypt.compareSync(password, user.password);
    if (!match) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username },
      JWT_SECRET,
    );
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        isAdmin: user.isAdmin === 1,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: err.message });
  }
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ============ Socket.io ============
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  socket.on("join", async (username) => {
    try {
      const result = await pool.query(
        "SELECT * FROM users WHERE username = $1",
        [username],
      );
      const user = result.rows[0];

      if (!user) {
        socket.emit("error", "User not found");
        return;
      }

      activeUsers.set(socket.id, {
        userId: user.id,
        username: user.username,
        isAdmin: user.isAdmin === 1,
      });

      // Load previous messages
      const messages = await pool.query(
        'SELECT * FROM messages ORDER BY "createdAt" ASC LIMIT 100',
      );

      messages.rows.forEach((msg) => {
        socket.emit("message", {
          id: msg.id,
          user: msg.username,
          text: msg.text,
          imageUrl: msg.imageUrl,
          isOld: true,
        });
      });

      // Announce new user
      socket.broadcast.emit("message", {
        id: Date.now(),
        user: "System",
        text: `${username} joined the chat`,
      });
    } catch (err) {
      console.error("Join error:", err);
    }
  });

  socket.on("chatMessage", async (data) => {
    const active = activeUsers.get(socket.id);
    if (!active) return;

    try {
      const { text, imageUrl } = data;
      const result = await pool.query(
        `INSERT INTO messages (text, "imageUrl", "userId", username) VALUES ($1, $2, $3, $4) RETURNING id`,
        [text || "", imageUrl || "", active.userId, active.username],
      );

      io.emit("message", {
        id: result.rows[0].id,
        user: active.username,
        text: text || "",
        imageUrl: imageUrl || "",
      });
    } catch (err) {
      console.error("Message error:", err);
    }
  });

  socket.on("deleteMessage", async (messageId) => {
    const active = activeUsers.get(socket.id);
    if (!active || !active.isAdmin) {
      socket.emit("error", "Only admin can delete");
      return;
    }

    try {
      await pool.query("DELETE FROM messages WHERE id = $1", [messageId]);
      io.emit("messageDeleted", messageId);
    } catch (err) {
      console.error("Delete error:", err);
    }
  });

  socket.on("disconnect", () => {
    const active = activeUsers.get(socket.id);
    if (active) {
      activeUsers.delete(socket.id);
      io.emit("message", {
        id: Date.now(),
        user: "System",
        text: `${active.username} left the chat`,
      });
    }
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
  console.log(`📡 Socket.io ready`);
});
