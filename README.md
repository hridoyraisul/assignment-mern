# MERN starter

A minimal full-stack starter with a Next.js (React/Tailwind) frontend, an Express API, MongoDB/Mongoose, JWT authentication, bcrypt password hashing, and Docker Compose.

## Project layout

```text
.
├── backend/              # Express API, auth endpoints, Mongoose models
├── frontend/             # Next.js App Router and Tailwind CSS
├── docker-compose.yml    # Frontend, API, and MongoDB services
└── .env.example          # Local and Docker environment variable template
```

## Run with Docker

1. Copy `.env.example` to `.env` and set a unique `JWT_SECRET` (at least 32 characters).
2. Start the stack:

   ```sh
   docker compose up --build
   ```

3. Open the frontend at [http://localhost:3000](http://localhost:3000). The API health check is at [http://localhost:4000/api/health](http://localhost:4000/api/health).

MongoDB data is stored in the `mongo_data` Docker volume. Stop the services with `docker compose down`; add `-v` only when you intentionally want to delete that data.

## Run services locally

Start MongoDB separately. In `backend/`, copy `.env.example` to `.env` and set `MONGODB_URI` to your local MongoDB address, then run `npm install` and `npm run dev`. In `frontend/`, copy `.env.example` to `.env.local`, then run `npm install` and `npm run dev`. The API listens on port 4000 and the frontend on port 3000.

## API skeleton

- `POST /api/auth/register` — create an account with `{ "name", "email", "password" }`.
- `POST /api/auth/login` — authenticate with `{ "email", "password" }`; returns a JWT.
- `GET /api/auth/me` — return the authenticated user's profile.
- `GET /api/health` — API and database readiness.

Send the JWT as `Authorization: Bearer <token>` to `/api/auth/me` and other protected API routes. Add new routes under `backend/src/routes` and frontend screens under `frontend/app`.

## Security notes

- Passwords are hashed with bcrypt before persistence; plaintext passwords are never returned.
- Set a strong, private `JWT_SECRET` in `.env`; do not commit `.env`.
- Tune `CORS_ORIGIN`, rate limits, validation, and token/session policy before production use.
- This is an application skeleton, not a production deployment configuration.
