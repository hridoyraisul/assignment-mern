# Secure Note-Taking Application

A full-stack note-taking application with a Next.js/Tailwind frontend, an Express REST API, MongoDB/Mongoose, JWT authentication, bcrypt password hashing, role-based access control, and Docker Compose.

For end-to-end clone, local setup, seeding, and login instructions, see the [local runbook](./runbook.md). For VPS deployment to `assignment-frontend.devgenus.com` and `assignment-backend.devgenus.com`, see the [deployment guide](./deployment.md).

## Project layout

```text
.
├── backend/src/
│   ├── controllers/      # Auth, notes, posts, and admin handlers
│   ├── middleware/       # JWT authentication, role checks, error handling
│   ├── models/           # User, Note, and Post schemas and indexes
│   ├── routes/           # REST API endpoints
│   └── scripts/          # Admin setup and one-time demo data seed
├── frontend/app/         # Next.js UI and API integration
├── docker-compose.yml    # Frontend, API, and MongoDB services
└── .env.example          # Docker environment variable template
```

## Run with Docker

1. Copy `.env.example` to `.env`. Set a unique `JWT_SECRET` (at least 32 characters), a strong MongoDB password, update `MONGODB_URI` to use that same password, and set the initial admin name, email, and password. Do not commit `.env`.
2. Start the stack:

   ```sh
   docker compose up --build
   ```

3. Before seeding, set `SEED_ADMIN_EMAIL` in `.env` to the admin login you want (use a real email for a VPS). Run the one-time demo seeder:

   ```sh
   docker compose exec backend npm run seed:demo
   ```

   It creates the admin account, two sample users, notes, and public posts. The command prints generated passwords once; save the output securely. A database marker prevents accidental reseeding, and credentials cannot be recovered by running it again. Set `SEED_ADMIN_EMAIL` to your preferred admin login in `.env` before running it.

4. Open the frontend at [http://localhost:3000](http://localhost:3000). The API health check is at [http://localhost:4000/api/health](http://localhost:4000/api/health).

MongoDB data is stored in the `mongo_data` Docker volume. Stop services with `docker compose down`; add `-v` only when you intentionally want to delete that data.

## Run locally

Start MongoDB separately. In `backend/`, copy `.env.example` to `.env`, configure `MONGODB_URI`, then run `npm install` and `npm run dev`. In `frontend/`, copy `.env.example` to `.env.local`, then run `npm install` and `npm run dev`. Run `npm run seed:demo` once from `backend/` and save the generated credentials securely. The API listens on port 4000 and the frontend on port 3000.

## API

All list endpoints accept `page` (default `1`) and `limit` (default `10`, maximum `100`) and return pagination metadata.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create a user account |
| POST | `/api/auth/login` | Public | Sign in |
| POST | `/api/auth/logout` | Public | Clear the authentication cookie |
| GET | `/api/auth/me` | User | Current profile |
| GET, POST | `/api/notes` | User | List own notes; create a note |
| GET, PUT, DELETE | `/api/notes/:noteId` | Owner | Read, update, or delete an own note |
| GET | `/api/posts` | Public | Paginated public post feed |
| GET | `/api/posts/users/:userId` | Public | Paginated user posts via `$lookup` aggregation |
| POST | `/api/posts` | User | Publish a public post |
| GET, POST | `/api/admin/users` | Admin | Paginated user list; add a user |
| PUT, DELETE | `/api/admin/users/:userId` | Admin | Update or remove a user (and their notes) |
| GET | `/api/admin/notes` | Admin | Paginated view of all notes |
| GET | `/api/admin/users/interests` | Admin | Paginated users grouped by interest |
| GET | `/api/health` | Public | API and database readiness |

Authentication uses an HttpOnly, SameSite=Lax cookie. User registration cannot set an admin role. `npm run seed:demo` generates and prints credentials once; it refuses to seed an existing or already-seeded database. For manual admin creation instead, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, then use `npm run seed:admin`.

Import the [Postman collection](./postman/secure-notes-api.postman_collection.json) to exercise the API. Set its `baseUrl` and login variables before use; authentication is maintained through Postman's cookie jar.

The admin Users screen is a paginated table with per-row inline edit, optional password reset, and remove actions.

## Index strategy

Indexes are declared with `schema.index()` in the corresponding model:

- Users: unique email for login; `{ createdAt, _id }` for paginated admin listings; multikey `interests` to support the aggregation's non-empty-interest match.
- Notes: `{ owner, createdAt, _id }` for a user's paginated list; `{ createdAt, _id }` for the admin all-notes listing. Point reads use MongoDB's built-in `_id` index.
- Posts: `{ createdAt, _id }` for the public feed; `{ author, createdAt, _id }` for the `$lookup` equality, sort, and pagination.

The interest grouping uses one `User.aggregate()` call. User post lookup uses one `User.aggregate()` pipeline with a `$lookup` against the indexed post author field. No additional secondary indexes are declared.

## Security notes

- Passwords are hashed with bcrypt before persistence, and are excluded from normal queries and API responses.
- JWTs are stored in HttpOnly cookies; authorization checks reload the current user role from MongoDB.
- Authentication endpoints are rate-limited; input size, lengths, roles, and pagination are validated.
- Set `AUTH_COOKIE_SECURE=true` when serving over HTTPS. The Docker Compose default is for local HTTP development.
- Review TLS, secret rotation, backups, CSRF policy, monitoring, and deployment hardening before production use.
