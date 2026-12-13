# BloodDonor — Lifesaving Blood Donor Platform

A platform connecting blood donors with recipients in real-time.

## Repository Structure

### 1. `CE1/` — First Continuous Evaluation Project
- Built with HTML, CSS, and JavaScript
- Includes donor search, registration, login, dashboard, request, and matches pages
- Integrates with the backend REST API (`CE2`), `localStorage`, and external APIs (`randomuser.me`, OpenStreetMap Nominatim) for data storage and donor/hospital lookup

### 2. `CE2/` — Backend Project (MVC Architecture)
- Node.js + Express + MongoDB REST API
- Follows MVC structure: `models/`, `controllers/`, `routes/`, `services/`, `middleware/`, `tests/`
- JWT authentication and bcrypt password hashing
- Complete API endpoints: `/api/auth`, `/api/donors`, `/api/requests`, `/api/notifications`

### 3. `FE/` — React Frontend Project
- React + Vite + React Router application
- Converts the vanilla JavaScript project from `CE1/` into modular React components and pages
- Communicates with the `CE2/` backend API

## Quick Start (Local)

1. **Start Backend (`CE2`):**
   ```bash
   cd CE2
   cp .env.example .env   # Configure MONGO_URI and JWT_SECRET
   npm install
   npm run dev
   ```
   Server runs at `http://localhost:5000`.

2. **Run React Frontend (`FE`):**
   ```bash
   cd FE
   npm install
   npm run dev
   ```

3. **Run Vanilla Frontend (`CE1`):**
   Open `CE1/index.html` with Live Server (or any static HTTP server).

## Tech Stack
- **Frontend (`FE`):** React, Vite, React Router, Axios, Tailwind CSS
- **Backend (`CE2`):** Node.js, Express, MongoDB, Mongoose, JWT
- **Vanilla (`CE1`):** HTML5, CSS3, JavaScript (ES6+)
