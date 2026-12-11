# BloodDonor — Lifesaving Blood Donor Platform

A platform connecting blood donors with recipients in real-time.

## Repository Structure

### CE1 — Vanilla HTML/CSS/JavaScript Project
- Multi-page website built with plain HTML, CSS, and JavaScript
- Includes donor search, registration, login, dashboard, and request pages
- Uses localStorage/API for data storage

### CE2 — Backend Project (MVC Architecture)
- Node.js + Express REST API
- MVC structure: Models, Controllers, Routes, Services, Middleware
- MongoDB database integration
- JWT authentication
- Endpoints: auth, donors, blood requests, notifications

### FE — React Frontend Project
- React + Vite application
- Converts the CE1 vanilla JS project into a component-based React app
- Communicates with the CE2 backend API

## Tech Stack
- **Frontend (FE):** React, Vite, React Router
- **Backend (CE2):** Node.js, Express, MongoDB, Mongoose, JWT
- **Vanilla (CE1):** HTML5, CSS3, JavaScript (ES6+)
