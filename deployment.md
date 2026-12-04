# VPS Deployment Guide

This guide deploys the Secure Note-Taking Application to an Ubuntu VPS using Docker Compose, host-installed Nginx, and Let's Encrypt TLS with separate frontend and backend hostnames:

- Frontend: **`assignment-frontend.devgenus.com`**
- Backend API: **`assignment-backend.devgenus.com`**

It assumes you have sudo access and control of the domain's DNS.

## Deployment layout

- Nginx proxies `assignment-frontend.devgenus.com` to the Next.js frontend.
- Nginx proxies `assignment-backend.devgenus.com` to the Express API.
- The browser calls the API on a separate origin; the API allows the frontend origin through CORS.
- The frontend and API are bound to loopback-only host ports.
- MongoDB is available only on the private Docker network and persists in the `mongo_data` volume.

Only SSH, HTTP, and HTTPS should be reachable from the internet. Do not expose ports 27017, 3000, or 4000 publicly.

## 1. Point the domain to the VPS

At your DNS provider, create both records and point them to the VPS public IPv4 address:

| Type | Name | Value |
| --- | --- | --- |
| A | `assignment-frontend` | VPS public IPv4 address |
| A | `assignment-backend` | VPS public IPv4 address |

Add matching AAAA records only if the VPS has working public IPv6 and its firewall allows HTTP and HTTPS over IPv6. Remove any stale records for these hostnames. Wait for both DNS names to resolve to the VPS before requesting a TLS certificate:

```sh
getent ahosts assignment-frontend.devgenus.com
getent ahosts assignment-backend.devgenus.com
```

## 2. Prepare the VPS

These commands assume Ubuntu 22.04 or 24.04. Install Git, Nginx, Certbot, and the UFW firewall:

```sh
sudo apt update
sudo apt install -y git nginx certbot python3-certbot-nginx ufw
```

Install Docker Engine and the Docker Compose plugin using the [official Docker Ubuntu instructions](https://docs.docker.com/engine/install/ubuntu/). Verify the installation:

```sh
docker --version
docker compose version
```

Allow SSH and web traffic in the VPS firewall. If SSH uses a non-standard port, allow that port before enabling UFW:

```sh
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

Also configure the VPS provider's network firewall/security group to allow inbound SSH, TCP 80, and TCP 443 only. Docker-published ports can bypass some host firewall rules, so the loopback-only bindings in step 5 are important.

## 3. Clone the application

```sh
sudo mkdir -p /opt/secure-notes
sudo chown "$USER":"$USER" /opt/secure-notes
git clone https://github.com/hridoyraisul/assignment-mern.git /opt/secure-notes
cd /opt/secure-notes
```

## 4. Set production environment values

Create a private environment file and generate unique secrets:

```sh
cp .env.example .env
chmod 600 .env
openssl rand -hex 32
openssl rand -hex 32
```

Edit `/opt/secure-notes/.env`. Use one generated value for the MongoDB password and the other for the JWT secret. Use the same MongoDB password in `MONGODB_URI` as in `MONGO_ROOT_PASSWORD`.

Set at least these values:

| Variable | Production value |
| --- | --- |
| `MONGO_ROOT_USERNAME` | A private MongoDB admin username, for example `secure_notes_admin` |
| `MONGO_ROOT_PASSWORD` | First generated random value |
| `MONGODB_URI` | `mongodb://<username>:<same-password>@mongo:27017/mern_starter?authSource=admin` |
| `JWT_SECRET` | Second generated random value (at least 32 characters) |
| `CORS_ORIGIN` | `https://assignment-frontend.devgenus.com` |
| `NEXT_PUBLIC_API_URL` | `https://assignment-backend.devgenus.com` |
| `AUTH_COOKIE_SECURE` | `true` |
| `SEED_ADMIN_NAME` | Your preferred admin display name |
| `SEED_ADMIN_EMAIL` | An email address you control |

`NEXT_PUBLIC_API_URL` is a build-time frontend setting. Set it to the backend origin only, without `/api`; the frontend adds `/api/...` to requests. `CORS_ORIGIN` must be the exact frontend origin, including `https://` and without a trailing slash. Rebuild the frontend after changing `NEXT_PUBLIC_API_URL`.

The authentication cookie is issued by the backend hostname and sent with credentialed frontend requests. Keep both hostnames on HTTPS and do not add a cookie `Domain` override; the app uses a host-only, HttpOnly cookie.

For production, do not leave placeholder values from `.env.example`. The `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` settings are only needed if you choose the manual `seed:admin` method in step 7. Otherwise leave them empty or remove their example values.

Keep `.env` out of Git and restrict access to it. Hex-generated passwords are safe to place in the MongoDB URI without URL encoding. Do not change MongoDB's root credentials after its data volume has been initialized unless you also update the MongoDB user itself.

## 5. Restrict Docker ports to the VPS

Edit `docker-compose.yml` so the backend and frontend are reachable only from Nginx on the same host. Change the `ports` entries to:

```yaml
  backend:
    # Keep the other backend settings unchanged.
    ports:
      - "127.0.0.1:4000:4000"

  frontend:
    # Keep the other frontend settings unchanged.
    ports:
      - "127.0.0.1:3000:3000"
```

Do not add a `ports` entry to MongoDB. It should remain accessible only to the other Compose services.

## 6. Build and start the application

```sh
cd /opt/secure-notes
docker compose up --build -d
docker compose ps
curl -fsS http://127.0.0.1:4000/api/health
```

The health endpoint should report that the database is connected. If it does not, inspect the service logs and verify that the MongoDB username and password in `.env` match:

```sh
docker compose logs --tail=100 mongo backend frontend
```

## 7. Create the initial admin account

Choose **one** of these methods on a fresh database.

### Recommended: create the demo dataset

Set `SEED_ADMIN_EMAIL` to the admin email you want before running:

```sh
docker compose exec backend npm run seed:demo
```

The seeder creates an admin, two sample users, notes, and public posts. It prints unique credentials once. Save the output in a password manager or another private location; the passwords cannot be recovered by rerunning the seeder. The demo users' credentials are printed too.

The seeder refuses to run if its one-time marker already exists or any of its account emails are already in use. It does not overwrite existing data.

### Alternative: create only a configured admin

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`. Use a unique password that is at least 8 bytes and no more than 72 bytes; use a strong password of at least 16 characters for deployment. Then run:

```sh
docker compose exec backend npm run seed:admin
```

This creates one admin account with the configured email and password, without demo notes or posts. Do not run both seed commands unless you intentionally want both sets of accounts.

## 8. Configure Nginx

Create `/etc/nginx/sites-available/secure-notes` with one server block for each hostname:

```nginx
server {
    listen 80;
    server_name assignment-frontend.devgenus.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name assignment-backend.devgenus.com;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site and validate the Nginx configuration:

```sh
sudo ln -s /etc/nginx/sites-available/secure-notes /etc/nginx/sites-enabled/secure-notes
sudo nginx -t
sudo systemctl reload nginx
```

If the link already exists, do not create it again. Resolve any Nginx configuration errors before continuing.

## 9. Enable HTTPS

After both DNS names point to this VPS and port 80 is reachable from the internet, request one certificate covering both hostnames:

```sh
sudo certbot --nginx --redirect \
  -d assignment-frontend.devgenus.com \
  -d assignment-backend.devgenus.com
```

Follow Certbot's prompts and provide a contact email. Certbot configures HTTPS and redirects HTTP to HTTPS. Verify certificate renewal:

```sh
sudo certbot renew --dry-run
```

## 10. Verify the deployment

Check the API through its public hostname:

```sh
curl -fsS https://assignment-backend.devgenus.com/api/health
```

Open [https://assignment-frontend.devgenus.com](https://assignment-frontend.devgenus.com), sign in with the admin credentials from step 7, and verify that the site loads over HTTPS and API calls succeed. If the browser reports a CORS error, verify that `CORS_ORIGIN` exactly matches the frontend hostname and that the frontend was rebuilt with the backend hostname in `NEXT_PUBLIC_API_URL`.

The frontend and backend are different origins but share the same HTTPS site (`devgenus.com`). The browser sends the backend's secure, host-only cookie on credentialed API requests; it does not need to be shared with the frontend hostname.

## Updates and operations

To deploy a later code update:

```sh
cd /opt/secure-notes
git pull --ff-only
docker compose up --build -d
docker compose ps
curl -fsS https://assignment-backend.devgenus.com/api/health
```

After updating, confirm that both Docker port bindings in step 5 are still loopback-only.

View application logs:

```sh
docker compose logs -f backend frontend
```

Stop the application without deleting its database:

```sh
docker compose down
```

MongoDB data persists in the `mongo_data` Docker volume across restarts and `docker compose down`. Back up the database regularly to storage outside the VPS and test restoring those backups. **`docker compose down -v` deletes the database volume and all application data.**

## Production security notes

- Do not expose ports 27017, 3000, or 4000 to the public internet.
- Keep `.env` private, use unique production secrets, and store backups off-host.
- Set `AUTH_COOKIE_SECURE=true` only when HTTPS is configured; do not disable it for the production domain.
- The API authentication limiter is IP-based. This app does not currently configure Express to trust a reverse proxy, so behind Nginx it may see all requests as coming from the proxy. For correct per-client rate limiting, configure Express to trust exactly one proxy hop (for example, `app.set("trust proxy", 1)` in `backend/src/app.js`) while keeping the API bound to loopback. Do not set `trust proxy` to `true`.
- Public registration is enabled and creates regular user accounts. Admin privileges can only be assigned by an admin or the seed scripts.
- Review monitoring, encrypted off-site backups, patching, and recovery procedures before relying on the service for important data.
