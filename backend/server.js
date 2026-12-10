
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const donorRoutes = require("./routes/donorRoutes");
const requestRoutes = require("./routes/requestRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const errorHandler = require("./middleware/errorHandler");

const app = express();

// Allowed frontend origins (extra ones from .env, comma-separated)
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const isProduction = process.env.NODE_ENV === "production";

// Any localhost / 127.0.0.1 origin on any port (Live Server, Vite, etc.)
const localOriginRegex = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

function isOriginAllowed(origin) {
    // No Origin header (curl, Postman, server-to-server)
    if (!origin) return true;
    // Page opened directly from disk (file://) sends "null"
    if (origin === "null" && !isProduction) return true;
    // Local development: allow every localhost port
    if (!isProduction && localOriginRegex.test(origin)) return true;
    // Explicitly allowed origins from .env
    return allowedOrigins.includes(origin);
}

// CORS configuration — only ONE CORS middleware
app.use(
    cors({
        origin: function (origin, callback) {
            if (isOriginAllowed(origin)) {
                return callback(null, true);
            }
            console.error(
                "CORS blocked origin: " + origin +
                "  -> add it to ALLOWED_ORIGINS in backend/.env"
            );
            // false = no CORS headers (browser blocks it) — NOT a 500 error
            return callback(null, false);
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);

// Parse incoming request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "BloodConnect API is running 🩸",
        version: "1.0.0",
        endpoints: {
            auth: "/api/auth",
            donors: "/api/donors",
            requests: "/api/requests"
        }
    });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/donors", donorRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/notifications", notificationRoutes);

// Handle unknown routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

// Global error handler
app.use(errorHandler);

// ── Environment checks ────────────────────────────────────
const PORT = process.env.PORT || 5000;
const MONGO_URI =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/bloodconnect";

if (!process.env.JWT_SECRET) {
    console.error(
        "\nMissing JWT_SECRET. Create backend/.env (copy .env.example) " +
        "and set JWT_SECRET to any long random string.\n"
    );
    process.exit(1);
}

if (!process.env.MONGO_URI) {
    console.warn(
        "MONGO_URI not set in .env — using local MongoDB: " + MONGO_URI
    );
}

// ── Connect to MongoDB, then start server ─────────────────
mongoose
    .connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .then(() => {
        console.log("MongoDB connected successfully");

        app.listen(PORT, () => {
            console.log(
                `BloodConnect server running on http://localhost:${PORT}`
            );
        });
    })
    .catch((error) => {
        console.error("\nMongoDB connection failed:", error.message);
        console.error(
            "Fix MONGO_URI in backend/.env (Atlas: also allow your IP in " +
            "Network Access), or start a local MongoDB server.\n"
        );
        process.exit(1);
    });

module.exports = app;
