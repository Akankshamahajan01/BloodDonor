const mongoose = require("mongoose");
require("dotenv").config();

const app = require("./app");
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/bloodconnect";

if (!process.env.JWT_SECRET) {
    console.error("\nMissing JWT_SECRET. Create backend/.env (copy .env.example) and set JWT_SECRET to a long random string.\n");
    process.exit(1);
}

if (!process.env.MONGO_URI) {
    console.warn("MONGO_URI not set in .env — using local MongoDB: " + MONGO_URI);
}

mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .then(() => {
        console.log("MongoDB connected successfully");
        app.listen(PORT, () => console.log("BloodConnect server running on http://localhost:" + PORT));
    })
    .catch((error) => {
        console.error("\nMongoDB connection failed:", error.message);
        console.error("Fix MONGO_URI in backend/.env (Atlas: also allow your IP in Network Access), or start a local MongoDB server.\n");
        process.exit(1);
    });
