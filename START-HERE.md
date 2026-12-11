# Quick start (local)

1. Backend (needs MongoDB — local or Atlas)
       cd backend
       npm install
       npm run dev
   Edit backend/.env -> MONGO_URI (Atlas string, or keep the local default
   if MongoDB is installed on your PC). Expected output:
       MongoDB connected successfully
       BloodConnect server running on http://localhost:5000

2. Frontend
   - HTML version: right-click index.html -> "Open with Live Server"
   - React version: cd frontend && npm install && npm run dev

3. Check: open http://localhost:5000 -> "BloodConnect API is running"

Deploying: set PRODUCTION_API_URL in js/config.js and add your site URL
to ALLOWED_ORIGINS on the backend host.
