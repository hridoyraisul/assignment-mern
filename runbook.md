# Local Runbook

This guide covers cloning the project, starting it locally with Docker Compose, creating demo data, and signing in. A non-Docker development setup is included at the end.

## Prerequisites

- Git
- Docker Engine with the Docker Compose plugin (`docker compose`)
- OpenSSL to generate local secrets (or another secure random generator)

For the non-Docker setup, install Node.js 22 and MongoDB 8 as well.

## 1. Clone the repository

```sh
git clone https://github.com/hridoyraisul/assignment-mern.git
cd assignment-mern
```

## 2. Configure local Docker secrets

Create a private local environment file:

```sh
cp .env.example .env
chmod 600 .env
```

Generate two different random values:

```sh
openssl rand -hex 32
openssl rand -hex 32
```

Edit `.env` and use one value for `MONGO_ROOT_PASSWORD` and the other for `JWT_SECRET`. Update `MONGODB_URI` so its username and password match `MONGO_ROOT_USERNAME` and `MONGO_ROOT_PASSWORD`. For example, if the MongoDB username is `app`, the URI should be:

```text
mongodb://app:<the-same-MONGO_ROOT_PASSWORD>@mongo:27017/mern_starter?authSource=admin
```

The generated hex password is safe to place in the URI as-is. Keep `.env` private and do not commit it. The `.env.example` values are placeholders for local setup, not production secrets.

The demo seeder uses `SEED_ADMIN_NAME` and `SEED_ADMIN_EMAIL`; the example email is `seed-admin@example.test`. Change these before seeding if you want a different admin email. `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are only used by the optional `seed:admin` command described below.

## 3. Start the application

Build and start the frontend, API, and MongoDB:

```sh
docker compose up --build -d
docker compose ps
```

Wait for the MongoDB service to become healthy, then check the API and database connection:

```sh
curl http://localhost:4000/api/health
```

Expected response:

```json
{"status":"ok","database":"connected"}
```

The application is available at [http://localhost:3000](http://localhost:3000). The API is at [http://localhost:4000](http://localhost:4000).

## 4. Create demo users and content

Run the demo seeder once, after the services are running:

```sh
docker compose exec backend npm run seed:demo
```

It creates an admin, two demo users, sample notes, and public posts. The command generates unique passwords and prints the credentials to the terminal. **Save that output in a password manager or another private location before closing the terminal.** Passwords are printed only once and cannot be recovered by running the seeder again.

The generated account emails are:

| Account | Default email |
| --- | --- |
| Admin | `seed-admin@example.test` |
| Alex | `demo.alex@example.test` |
| Sam | `demo.sam@example.test` |

Use the password printed beside each account by the seeder. There is intentionally no shared or hard-coded password in this repository. On a fresh clone, the generated passwords will differ from any other installation.

The seeder records a one-time marker in MongoDB. If it reports that demo data has already been seeded, use the existing credentials for that database. If you have lost the passwords, do not delete the MongoDB volume just to rerun the seeder unless you intend to erase all local application data.

### Optional: create a manually configured admin instead

If you do not need the demo accounts and content, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` in `.env`, then run:

```sh
docker compose exec backend npm run seed:admin
```

This creates one admin account using the configured email and password. Choose either this path or the demo seeder for a basic local setup; the demo seeder creates its own admin account.

## 5. Sign in

Open [http://localhost:3000](http://localhost:3000) and sign in with the admin email and password printed by `seed:demo` (or the values configured for `seed:admin`). From the admin view you can manage users, inspect all notes, and view users grouped by interests.

The demo user credentials printed by the seeder can also be used to sign in as regular users.

## Common commands

View service status:

```sh
docker compose ps
```

Follow application logs (press `Ctrl+C` to stop following logs; this does not stop the services):

```sh
docker compose logs -f backend frontend
```

Restart services after configuration changes:

```sh
docker compose up --build -d
```

Stop the services while preserving MongoDB data:

```sh
docker compose down
```

MongoDB data is stored in the `mongo_data` Docker volume and survives `docker compose down`. **`docker compose down -v` deletes that volume and all local users, notes, posts, and seed state.**

## Troubleshooting

- **Port 3000 or 4000 is already in use:** stop the other service using that port, then run `docker compose up --build -d` again.
- **API health reports a database error:** check `docker compose ps` and confirm `MONGODB_URI` in `.env` uses the same MongoDB username and password configured by `MONGO_ROOT_USERNAME` and `MONGO_ROOT_PASSWORD`.
- **The seeder reports an existing account:** it will not overwrite users. If only the admin email conflicts, choose a different `SEED_ADMIN_EMAIL`; otherwise use a fresh database or resolve the conflicting account before seeding.
- **The seeder says demo data has already been seeded:** it is a one-time operation for that MongoDB volume. Use the credentials saved from its first run.
- **Frontend cannot reach the API:** ensure both frontend and backend are running and `NEXT_PUBLIC_API_URL` is `http://localhost:4000` for local browser access.

## Run without Docker

This setup requires Node.js 22 and a MongoDB 8 server accessible from the host.

1. Start MongoDB separately.
2. Configure the backend:

   ```sh
   cp backend/.env.example backend/.env
   ```

   In `backend/.env`, set `MONGODB_URI` to the local MongoDB connection string (the example uses `mongodb://127.0.0.1:27017/mern_starter`), replace `JWT_SECRET` with a strong random value, and leave `CORS_ORIGIN=http://localhost:3000` and `AUTH_COOKIE_SECURE=false` for local HTTP development.
3. From the repository root, configure and install the frontend. Leave this terminal running:

   ```sh
   cp frontend/.env.example frontend/.env.local
   cd frontend
   npm ci
   npm run dev
   ```

4. Open a second terminal at the repository root, then install and start the API:

   ```sh
   cd backend
   npm ci
   npm run dev
   ```

5. In a third terminal at the repository root, seed the database once and save the printed credentials:

   ```sh
   cd backend
   npm run seed:demo
   ```

The frontend runs at [http://localhost:3000](http://localhost:3000), the API at [http://localhost:4000](http://localhost:4000), and the health check at [http://localhost:4000/api/health](http://localhost:4000/api/health).
