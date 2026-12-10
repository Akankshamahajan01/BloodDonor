/* =========================================================
   BLOODCONNECT — API CONFIG
   Local (Live Server, localhost, file://) -> backend on port 5000
   Deployed site -> set PRODUCTION_API_URL to your Render/Railway URL
========================================================= */

const CONFIG = (function () {

    // After deploying the backend, put its URL here (no trailing slash)
    // Example: "https://bloodconnect-api.onrender.com"
    const PRODUCTION_API_URL = "";

    const host = window.location.hostname;
    const isLocal =
        host === "" ||                 // file://
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "[::1]";

    const API_BASE_URL = isLocal
        ? "http://localhost:5000"
        : PRODUCTION_API_URL;

    return {
        API_BASE_URL: API_BASE_URL,
        API: {
            REGISTER:        API_BASE_URL + "/api/auth/register",
            LOGIN:           API_BASE_URL + "/api/auth/login",
            ME:              API_BASE_URL + "/api/auth/me",
            DONORS:          API_BASE_URL + "/api/donors",
            DONOR_REGISTER:  API_BASE_URL + "/api/donors/register",
            DONOR_SEARCH:    API_BASE_URL + "/api/donors/search",
            DONOR_STATS:     API_BASE_URL + "/api/donors/stats",
            REQUESTS:        API_BASE_URL + "/api/requests",
        },
    };

})();

/* Turns any failure into a clear, helpful message */
function describeApiError(err) {
    if (!CONFIG.API_BASE_URL) {
        return "Backend URL is not configured. Set PRODUCTION_API_URL in js/config.js.";
    }
    if (err && err.name === "SyntaxError") {
        return "The server sent an unexpected response. Check that " +
               CONFIG.API_BASE_URL + " is your BloodConnect backend.";
    }
    return "Cannot reach the server at " + CONFIG.API_BASE_URL +
           ". Make sure the backend is running (cd backend && npm run dev).";
}
