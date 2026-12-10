# 🩸 BloodDonor — Blood Donation & Donor Finder Platform

BloodDonor (also referred to as **BloodConnect** in parts of the application) is a MERN-stack web application that helps users find blood donors, register as donors, and create and manage blood requests.

The project is built with React on the frontend and Node.js, Express, and MongoDB on the backend.

## ✨ Features

- **User authentication:** Register and log in with an email and password.
- **Donor registration:** Authenticated users can register their donor details.
- **Donor directory:** Browse donor records and open individual donor detail pages.
- **Donor search:** Search for donors using blood-group and location-related information.
- **Blood requests:** Create blood requests and view request details and matching donors.
- **Dashboard:** Access the signed-in user's dashboard.
- **Blood statistics:** View donor statistics and blood-group breakdowns.
- **Protected pages:** Restrict donor, search, request, matches, and dashboard pages to signed-in users.
- **Responsive interface:** React pages use utility styling and responsive layout classes.

> Availability of a donor or a match should always be confirmed directly with the donor or the relevant healthcare provider. The application is a connection platform, not a medical service.

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router |
| Styling | Tailwind CSS, CSS |
| API communication | Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB with Mongoose |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Middleware / configuration | CORS, dotenv |
| Development tools | Git, GitHub, VS Code, Nodemon |

## 📁 Project Structure

```text
BloodDonor/
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI, layouts and protected-route component
│   │   ├── context/          # Authentication context and global auth state
│   │   ├── pages/            # Home, login, register, donor, search, request, etc.
│   │   ├── services/         # Axios API client and API helpers
│   │   ├── App.jsx           # Application routes
│   │   └── main.jsx          # React entry point
│   ├── .env.example
│   └── package.json
│
└── backend/
    ├── controllers/          # Request handling and application logic
    ├── middleware/           # Authentication and error handling
    ├── models/               # Mongoose models
    ├── routes/               # Auth, donor and request routes
    ├── .env.example
    ├── package.json
    └── server.js             # Express server and MongoDB connection
```

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- MongoDB running locally, or a MongoDB Atlas connection string
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Akankshamahajan01/BloodDonor.git
cd BloodDonor
```

### 2. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and set the values for your environment:

```env
MONGO_URI=mongodb://127.0.0.1:27017/bloodconnect
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=7d
PORT=5000
NODE_ENV=development
ALLOWED_ORIGINS=http://localhost:5173
```

For MongoDB Atlas, replace `MONGO_URI` with your Atlas connection string. Keep secrets private; do not commit your real `.env` file.

Start the backend:

```bash
npm run dev
```

The API runs at `http://localhost:5000` by default. Open that URL to check the API health response.

### 3. Configure the frontend

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
```

The frontend environment file should contain:

```env
VITE_API_BASE_URL=http://localhost:5000
```

Start the React development server:

```bash
npm run dev
```

Vite prints the local frontend URL in the terminal (typically `http://localhost:5173`).

## 🔌 Main API Routes

The backend mounts these route groups:

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account | Public |
| POST | `/api/auth/login` | Log in and receive a JWT | Public |
| GET | `/api/auth/me` | Get the signed-in user's profile | Protected |
| GET | `/api/donors` | Get donor records | Public |
| GET | `/api/donors/search` | Search donors | Public |
| GET | `/api/donors/stats` | Get donor statistics | Public |
| POST | `/api/donors/register` | Register as a donor | Protected |
| GET | `/api/donors/:id` | Get a donor by ID | Public |
| POST | `/api/requests` | Create a blood request | Protected |
| GET | `/api/requests` | Get blood requests | Protected |
| GET | `/api/requests/:id` | Get a request and its matches | Protected |
| PATCH | `/api/requests/:id/status` | Update request status | Protected |

Protected endpoints require a valid JWT in the `Authorization: Bearer <token>` header.

## ⚛️ React Concepts Demonstrated

The frontend includes examples of concepts covered in the React project syllabus:

- Conditional rendering, lists, and keys
- `useEffect`, side effects, API calls, dependency arrays, and cleanup
- React Router with `BrowserRouter`, `Routes`, and navigation
- Route parameters, nested routes, and layout components using `Outlet`
- Context API and `useContext` for authentication state
- Axios API integration with loading and error states
- Login, registration, and client-side form validation
- Reusable components and responsive styling
- Express API integration, CORS, JWT storage, and protected routes

Useful source files:

- `frontend/src/App.jsx` — routes and route protection
- `frontend/src/context/AuthContext.jsx` — authentication context
- `frontend/src/services/api.js` — Axios instance and API endpoints
- `frontend/src/components/PrivateRoute.jsx` — protected route logic
- `frontend/src/pages/BloodStatsPage.jsx` — `useEffect`, API calls, loading and error states
- `frontend/src/pages/RegisterPage.jsx` — registration form and validation
- `backend/server.js` — Express setup, CORS, middleware and MongoDB connection

## 👩‍💻 Team

- **Akanksha Mahajan**
- **Arsh Sohanpal**
- **Yashu**

## 🚀 Deployment (Render)

A Render Blueprint is included in `render.yaml` and defines:
- `bloodconnect-api`: Node/Express service from `backend/`
- `bloodconnect-frontend`: static Vite site from `frontend/`, with SPA route rewrites

To deploy:
1. In Render, choose **New → Blueprint** and connect this repository.
2. Review the two services created from `render.yaml`.
3. Provide `MONGO_URI` for a MongoDB Atlas database.
4. Provide SMTP and Twilio credentials if email/SMS delivery is required.
5. Provide `VITE_GOOGLE_MAPS_API_KEY` for the frontend service. Enable Maps JavaScript API and Geocoding API, enable billing, and restrict the browser key to the deployed frontend domain.
6. Deploy both services. The blueprint configures the frontend API URL and backend CORS origin for the default Render service names.

Keep all credentials in Render environment settings. Never commit real secrets or paste them into source code. If you use different Render service names or a custom frontend domain, update `ALLOWED_ORIGINS` on the backend and `VITE_API_BASE_URL` on the frontend, then redeploy the frontend.

## 🔐 External service configuration

| Feature | Required configuration |
|---|---|
| Database | MongoDB Atlas URI in `MONGO_URI`; allow Render's outbound access according to your Atlas network policy |
| Authentication | Strong `JWT_SECRET` |
| Email | SMTP host, port, username, password and sender |
| SMS | Twilio Account SID, Auth Token and Twilio phone number |
| Maps | Browser-restricted Google Maps JavaScript API key in `VITE_GOOGLE_MAPS_API_KEY` |

Email and SMS are optional at startup. If not configured, delivery attempts are stored as failed and can be retried up to the configured five-attempt limit. Google Maps displays a configuration message until its key is supplied.

## 🧪 Automated verification

GitHub Actions runs the frontend production build and backend syntax/unit tests. The backend test suite also starts a temporary MongoDB service in CI and exercises persistence, unique notification deduplication, request creation, donor responses and notification records.

## 🔮 Possible Future Improvements

- Real-time donor availability and verification workflows
- Hospital and blood-bank partnerships
- More detailed request tracking and operational monitoring

## ❤️ Project Mission

**Donate Blood. Save Lives. Be Someone's Hope.**

BloodDonor aims to make it easier for people to connect with potential blood donors when help is needed.
