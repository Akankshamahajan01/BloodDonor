const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const donorRoutes = require("./routes/donorRoutes");
const requestRoutes = require("./routes/requestRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",").map((origin) => origin.trim()).filter(Boolean);
const isProduction = process.env.NODE_ENV === "production";
const localOriginRegex = /^https?:\\/\\/(localhost|127\\.0\\.0\\.1|\\[::1\\])(:\\d+)?$/;

function isOriginAllowed(origin) {
    if (!origin) return true;
    if (origin === "null" && !isProduction) return true;
    if (!isProduction && localOriginRegex.test(origin)) return true;
    return allowedOrigins.includes(origin);
}

app.use(cors({
    origin(origin, callback) {
        if (isOriginAllowed(origin)) return callback(null, true);
        console.error("CORS blocked origin: " + origin);
        return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => res.status(200).json({
    success: true,
    message: "BloodConnect API is running 🩸",
    version: "1.0.0",
    endpoints: { auth: "/api/auth", donors: "/api/donors", requests: "/api/requests" },
}));

app.use("/api/auth", authRoutes);
app.use("/api/donors", donorRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/notifications", notificationRoutes);
app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));
app.use(errorHandler);

module.exports = app;
