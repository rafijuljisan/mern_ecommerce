<div align="center">

# 🛍️ LikeyShop

### *A full-featured MERN e-commerce platform with a React admin panel, a REST API, and a Flutter-compatible mobile API*

![Node](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socket.io&logoColor=white)

</div>

---

## 📑 Table of contents

1. [Overview](#-overview)
2. [Features](#-features)
3. [Tech stack](#-tech-stack)
4. [Project structure](#-project-structure)
5. [Prerequisites](#-prerequisites)
6. [Environment variables](#-environment-variables)
7. [**Part 1 — Local development**](#-part-1--local-development)
8. [**Part 2 — Live deployment**](#-part-2--live-deployment)
9. [Roles and permissions](#-roles-and-permissions)
10. [API overview](#-api-overview)
11. [npm scripts](#-npm-scripts)
12. [Security checklist](#-security-checklist)
13. [Troubleshooting](#-troubleshooting)
14. [Roadmap](#-roadmap)
15. [License](#-license)

---

## 🔎 Overview

**LikeyShop** is an e-commerce back office and API built for the Bangladeshi market (Dhaka time, ৳ currency, BD phone validation, local couriers). It was **ported from a Laravel + Livewire application to the MERN stack**, keeping the same permission model, the same business rules, and the same mobile-app API contract (`/api/v1`).

It consists of:

* **`server/`** — the Express + MongoDB REST API, background job worker, scheduler and Socket.IO server.
* **`client/`** — the React admin panel (orders, products, customers, analytics, chat and more).
* **`storefront/`** — shared storefront helpers (the customer-facing site consumes the public API).

> **Note:** the customer storefront UI is **not** part of this repository yet. The *public API* for it (catalog, cart, checkout, reviews, tracking) is complete and ready to be consumed.

---

## ✨ Features

### 🧾 Orders & fulfilment
* **Full order lifecycle** with a configurable status flow, status history and an activity timeline.
* **Order list** with filters, status tabs, date ranges, search, URL-synced filters and CSV export.
* **Bulk actions:** change status, mark paid, dispatch to courier, sync courier status, confirm purchase events, print labels.
* **Admin order creation** and editing of customer details and line items.
* **Order confirmations** workflow (call confirmation, address verification, "confirmed by" tracking).
* **Scheduled orders** and **on-hold** orders with automatic release by the scheduler.
* **Order notes** with notifications to the team.
* **Incomplete orders** — captures abandoned checkouts (lead capture beacon) so staff can call the customer back.
* **Return requests** and **Stock incidents** (lost / damaged parcels, claims, reversals).
* **Invoice PDFs and shipping labels** (single, bulk, thermal sizes) with **Bengali font support**.

### 🚚 Courier integrations
* **Steadfast** and **Carrybee** — booking, consignment tracking, pickup requests, webhooks and payout sync.
* **Direct delivery** (own team) option.
* **Tracking timeline** per order and a public order-tracking endpoint.
* Customer **delivery history** lookup (Carrybee merchant dashboard).

### 🛡️ Fraud protection
* **Fraud lists** (phone blacklist) with automatic flagging of new orders.
* **Anti-fraud checks** and guard rules, order flags with reasons, and *"confirm purchase"* after manual review.
* **IP geolocation** card on every order and a **login attempts** security log.

### 📦 Catalog
* **Products** with variants (per-variant SKU, price, stock and image), **SKU uniqueness check**, attributes/specifications, tags, flash-sale pricing, free-shipping flag, weight, stock tracking and low-stock thresholds.
* **Rich text editor** (TipTap) with tables, images, links and highlights for descriptions.
* **Image pipeline** (sharp): every upload becomes responsive **WebP** sizes (`thumb`, `md`, `lg`) served with long-lived caching.
* **SEO fields** — meta title, description, keywords, Open Graph image, slugs.
* **Nested categories** with multi-category assignment per product.
* **FAQs per product** + a reusable **FAQ Library** (import entries into any product in one click).
* **Product reviews** — moderation queue (pending / published), bulk approve / unpublish / delete, admin-written "trust" reviews, reviewer avatars, up to 5 photos per review, verified-purchase badge, denormalised product rating (average + count), pending-count badge in the sidebar.
* **Bulk product actions** — activate, deactivate, feature, unfeature, delete.

### 👥 Customers & marketing
* **Customer profiles** with address book, order history and phone/email lookup.
* **Coupons** (fixed / percent, minimum spend, expiry in Dhaka time).
* **Sliders & banners** with image upload.
* **Shipping zones** with weight-based calculation.
* **Conversion tracking** — **Facebook Conversions API** and **TikTok Events API** with a retry queue and an event inspector.
* **Traffic-source attribution** captured at landing and stored on each order.

### 📊 Analytics & reporting
* **Dashboard** — sales cards, order counters, weekly chart, best sellers, recent orders/customers, quick-access shortcuts.
* **Analytics** — sales, products, customers and marketing tabs, with **PDF and CSV export**.
* **Visitor tracking** — page views, sessions, live pings and internal search log.
* **Activity log** — who changed what (old vs new values), auto-pruned after a retention period.

### 💬 Team collaboration
* **Realtime team chat** (Socket.IO) — direct messages, groups, mentions, attachments in private storage, unread badges.
* **In-app notification bell**, plus **web push notifications** through Firebase Cloud Messaging.

### 🔐 Security & access control
* **JWT access tokens** (in memory) + **httpOnly refresh cookie**, token versioning to revoke every session.
* **Account lockout** after repeated failed logins, and login-attempt logging with geolocation.
* **Role-based permissions** — fine-grained `module.action` keys, built-in roles, per-user direct permissions, super admin bypass.
* **Staff management** with invitation / **one-time password links** (e-mail optional).
* Route-level permission guards plus a **permission audit script** that fails CI if a route is unguarded.
* Helmet, CORS allow-list, rate limiting, zod validation on every endpoint.

### 📱 Mobile & integrations
* **`/api/v1`** — Laravel-compatible API contract used by the existing **Flutter admin app** (integer ids, same payloads).
* **Device-token registration** for push notifications.
* **Background job queue + scheduler** (Mongo-backed) for conversion events, courier sync and recurring tasks.

### ⚙️ Store settings
* Theme colour picker applied at runtime, checkout field matrix, store info, courier credentials, Carrybee stores, social links and more — all editable from the admin without redeploying.

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| **Runtime** | Node.js ≥ 20 (ES modules) |
| **API** | Express 4, Zod 4 validation, Helmet, CORS, express-rate-limit, Multer |
| **Database** | MongoDB with Mongoose 9 |
| **Auth** | JSON Web Tokens, bcryptjs, httpOnly cookies |
| **Realtime** | Socket.IO 4 |
| **Images / PDF** | sharp, puppeteer-core (Chromium), qrcode |
| **Mail / push** | Nodemailer (optional SMTP), Firebase Cloud Messaging |
| **Admin UI** | React 19, React Router 7, TanStack Query 5, Tailwind CSS 4, TipTap 3, Recharts, lucide-react |
| **Build** | Vite 6 |
| **Packaging** | Docker (server `Dockerfile` + `docker-compose.yml`) |

---

## 🗂️ Project structure

```text
likeyshop/
├── client/                      # React admin panel (Vite)
│   ├── public/                  #   firebase-messaging-sw.js (web push service worker)
│   └── src/
│       ├── api/                 #   one module per resource (axios calls)
│       ├── components/          #   UI kit + feature components
│       ├── config/              #   navigation, constants, settings schema
│       ├── context/ hooks/ lib/ #   auth, toast, filters, formatting, helpers
│       └── pages/               #   route-level screens
├── server/
│   ├── assets/fonts/            #   Noto Sans Bengali (PDF rendering)
│   ├── storage/private/         #   private files (chat attachments)
│   └── src/
│       ├── config/              #   env, db, permissions, order statuses, courier maps
│       ├── middleware/          #   auth, validate, upload, error handler, activity context
│       ├── models/              #   Mongoose models (+ plugins: activityLog, numericId)
│       ├── modules/             #   feature modules: routes · schema · service · controller
│       ├── services/            #   shared business logic (couriers, PDFs, chat, jobs, push…)
│       ├── seeds/               #   seed, permission sync/audit, backfills
│       ├── utils/ validators/   #   helpers
│       ├── app.js               #   Express app
│       └── server.js            #   entry point (HTTP, Socket.IO, worker, scheduler)
├── storefront/                  # storefront helpers (visitor tracker)
├── docker-compose.yml
├── catalog-test.sh · checkout-test.sh · leads-test.sh   # API smoke tests
└── README.md
```

---

## ✅ Prerequisites

| Requirement | Local | Live |
|---|:---:|:---:|
| **Node.js 20+** and npm | ✔ | ✔ |
| **MongoDB 6/7** (local, Docker or Atlas) | ✔ | ✔ |
| **Git** | ✔ | ✔ |
| **Chromium / Chrome** (only for invoice & label PDFs) | optional | recommended |
| **Firebase project** (only for web push) | optional | optional |
| **Linux server, domain name, Nginx** | — | ✔ |

> 💡 **MongoDB replica set:** parts of the code write inside MongoDB *sessions*, which require a **replica set**. **Atlas** is a replica set out of the box; for a local or self-hosted MongoDB, run a *single-node replica set* (instructions below).

---

## 🔧 Environment variables

All server settings live in **`server/.env`** (validated with zod at startup — the app refuses to start and lists every problem if something is missing).

| Variable | Required | Default | Description |
|---|:---:|---|---|
| `NODE_ENV` | | `development` | `development` · `production` · `test` |
| `PORT` | | `5000` | API port |
| `MONGO_URI` | ✔ | — | MongoDB connection string |
| `CLIENT_URLS` | | `http://localhost:3000,http://localhost:5173` | Comma-separated **CORS allow-list** (admin / storefront origins) |
| `STOREFRONT_URL` | | `http://localhost:3000` | Public storefront URL |
| `ADMIN_URL` | | `http://localhost:5173` | Admin panel URL (used in password-link e-mails) |
| `ASSET_BASE_URL` | | `http://localhost:5000` | **Public origin that serves `/uploads`** — used to build image URLs |
| `UPLOAD_DIR` | | `uploads` | Public image folder |
| `MAX_UPLOAD_MB` | | `8` | Max size per uploaded image |
| `JWT_ACCESS_SECRET` | ✔ | — | **≥ 32 chars** |
| `JWT_REFRESH_SECRET` | ✔ | — | **≥ 32 chars**, must differ from the access secret |
| `JWT_ACCESS_EXPIRES` | | `15m` | Access-token lifetime |
| `JWT_REFRESH_EXPIRES_DAYS` | | `30` | Refresh-cookie lifetime |
| `MAX_LOGIN_ATTEMPTS` | | `5` | Failed logins before lockout |
| `LOCK_MINUTES` | | `15` | Lockout duration |
| `SEED_ADMIN_NAME` | | `Super Admin` | Name of the first admin |
| `SEED_ADMIN_EMAIL` | | — | E-mail of the first admin (used by `npm run seed`) |
| `SEED_ADMIN_PASSWORD` | | — | Password of the first admin (min 8 chars) |
| `CHROMIUM_PATH` | | `/usr/bin/chromium` | Browser used for invoice/label PDFs |
| `CARRYBEE_PHONE` / `CARRYBEE_PASSWORD` | | empty | Carrybee merchant-dashboard login (customer delivery history) |
| `FIREBASE_CREDENTIALS` | | empty | Path to the Firebase **service-account JSON** (empty = push off, in-app bell still works) |
| `CHAT_STORAGE_DIR` | | `storage/private` | Private chat attachments (**needs a persistent volume**) |
| `WORKER_ENABLED` | | `true` | `false` on API-only instances (disables queue + scheduler) |
| `QUEUE_CONCURRENCY` | | `3` | Parallel background jobs |
| `QUEUE_POLL_MS` | | `2000` | Job polling interval |
| `PASSWORD_LINK_HOURS` | | `72` | Validity of one-time password links |
| `SMTP_HOST` `SMTP_PORT` `SMTP_SECURE` `SMTP_USER` `SMTP_PASS` | | empty | Optional SMTP. Empty `SMTP_HOST` = e-mail off (links are shown to the admin instead) |
| `MAIL_FROM_ADDRESS` / `MAIL_FROM_NAME` | | empty / `LikeyShop` | Sender identity |
| `ACTIVITY_LOG_RETENTION_DAYS` | | `90` | Days to keep activity-log entries |

The admin client uses **`client/.env`** (see `client/.env.example`):

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL. **Default `/api`** (works when a proxy serves API and admin on the same origin) |
| `VITE_ASSET_URL` | Origin that serves `/uploads` (leave empty for same-origin) |
| `VITE_FIREBASE_*` | Firebase web-app config for push notifications (names are listed in `client/.env.example`) |

**Generate strong secrets:**

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it **twice** — one value for each JWT secret.

---

# 💻 Part 1 — Local development

> Goal: run the API on **http://localhost:5000** and the admin on **http://localhost:5173** on your own machine.

### 1️⃣ Clone the repository

```bash
git clone https://github.com/<your-username>/likeyshop.git
cd likeyshop
```

### 2️⃣ Start MongoDB

Pick **one** option.

<details>
<summary><b>Option A — Docker (fastest, recommended)</b></summary>

```bash
docker run -d --name likeyshop-mongo \
  -p 27017:27017 \
  -v likeyshop-mongo-data:/data/db \
  mongo:7 --replSet rs0 --bind_ip_all

# one-time: turn it into a single-node replica set
docker exec likeyshop-mongo mongosh --eval \
  "rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]})"
```

Connection string:

```text
mongodb://localhost:27017/likeyshop?replicaSet=rs0
```

</details>

<details>
<summary><b>Option B — MongoDB installed on your machine</b></summary>

1. Install **MongoDB Community 7**.
2. Add this to `mongod.conf` and restart the service:

   ```yaml
   replication:
     replSetName: rs0
   ```

3. Initiate the replica set once:

   ```bash
   mongosh --eval "rs.initiate()"
   ```

Connection string:

```text
mongodb://localhost:27017/likeyshop?replicaSet=rs0
```

</details>

<details>
<summary><b>Option C — MongoDB Atlas (free tier)</b></summary>

1. Create a free cluster at **mongodb.com/atlas**.
2. *Database Access* → add a user. *Network Access* → allow your IP.
3. Copy the `mongodb+srv://…` connection string and use it as `MONGO_URI`.

</details>

### 3️⃣ Configure and start the API

```bash
cd server
cp .env.example .env        # Windows: copy .env.example .env
```

Edit **`server/.env`** — at minimum:

```ini
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/likeyshop?replicaSet=rs0

JWT_ACCESS_SECRET=<48+ random chars>
JWT_REFRESH_SECRET=<a different 48+ random chars>

CLIENT_URLS=http://localhost:5173
ADMIN_URL=http://localhost:5173
ASSET_BASE_URL=http://localhost:5000

SEED_ADMIN_NAME=Super Admin
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=ChangeMe123!
```

Install, seed and run:

```bash
npm install
npm run seed                 # creates roles, settings and your first admin
npm run permissions:sync     # gives the super-admin role every permission
npm run dev                  # starts the API with auto-reload on :5000
```

Check it works: open **http://localhost:5000/api/health** — you should see `{"success":true,"status":"ok",…}`.

### 4️⃣ Configure and start the admin panel

Open a **second terminal**:

```bash
cd client
cp .env.example .env
```

In `client/.env` point the admin at your API:

```ini
VITE_API_URL=http://localhost:5000/api
VITE_ASSET_URL=http://localhost:5000
```

```bash
npm install
npm run dev                  # http://localhost:5173
```

### 5️⃣ Sign in

Open **http://localhost:5173** and log in with the `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` you set. Change the password afterwards from your profile.

### 6️⃣ Optional local extras

<details>
<summary><b>📄 Invoice & label PDFs</b></summary>

PDFs are rendered by **puppeteer-core**, which needs a real browser. Install **Chromium** or **Chrome** and point to it:

```ini
# Linux
CHROMIUM_PATH=/usr/bin/chromium
# macOS
CHROMIUM_PATH=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
# Windows
CHROMIUM_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe
```

</details>

<details>
<summary><b>🔔 Web push notifications (Firebase)</b></summary>

1. Create a Firebase project → *Project settings* → **Service accounts** → generate a private key (JSON).
2. Save it **outside Git**, e.g. `server/secrets/firebase.json`, and set `FIREBASE_CREDENTIALS=./secrets/firebase.json`.
3. Add your web-app config to `client/.env` (`VITE_FIREBASE_*` — see `client/.env.example`).
4. Restart both apps and allow notifications when the admin asks.

</details>

<details>
<summary><b>✉️ E-mail (optional)</b></summary>

Leave `SMTP_HOST` empty and the invite / reset links are shown on screen for the admin to copy. To send e-mail, fill `SMTP_*` and `MAIL_FROM_ADDRESS`. For local testing use **Mailpit** or **Mailtrap**.

</details>

<details>
<summary><b>🐳 Run everything with Docker Compose</b></summary>

The repository ships a `docker-compose.yml` and `server/Dockerfile`.

```bash
cp server/.env.example server/.env     # edit it first
docker compose up -d --build
docker compose logs -f                 # watch the logs
```

Service names and published ports are defined in **`docker-compose.yml`** — adjust them to suit your machine. Remember that uploads and `storage/private` must be on **volumes**.

</details>

### 🧪 Smoke tests

```bash
bash catalog-test.sh
bash checkout-test.sh
bash leads-test.sh
```

---

# 🌐 Part 2 — Live deployment

> Goal: run LikeyShop on a **Linux VPS** (Ubuntu 22.04 / 24.04) behind **Nginx + HTTPS**, with **PM2** keeping the API alive.

### 🗺️ Recommended layout

One domain serves everything. Nginx sends `/api`, `/uploads` and `/socket.io` to Node, and serves the built admin from disk:

```text
https://admin.example.com/            → client/dist   (React admin)
https://admin.example.com/api/…       → Node :5000    (REST API)
https://admin.example.com/uploads/…   → Node :5000    (product images)
https://admin.example.com/socket.io/  → Node :5000    (realtime chat, WebSocket)
```

> Same-origin hosting means **no CORS headaches**, cookies "just work", and the client's default `VITE_API_URL=/api` is correct.

---

## 🅰️ Option A — VPS with Nginx + PM2 *(recommended)*

### 1. Prepare the server

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git nginx ufw curl build-essential

# Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2

# Firewall
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

> 🔒 Run the app as a **non-root user** (for example `deploy`). Do **not** open port 5000 or 27017 in the firewall.

### 2. Database

**Easiest and safest: MongoDB Atlas.** Create an **M0/M10** cluster, add a database user, and allow your server's **public IP** under *Network Access*. Use the `mongodb+srv://…` string as `MONGO_URI`.

<details>
<summary><b>Self-hosted MongoDB on the same server</b></summary>

```bash
# Install MongoDB 7 following the official guide for your Ubuntu release:
# https://www.mongodb.com/docs/manual/administration/install-on-linux/
sudo systemctl enable --now mongod
```

Secure it in **`/etc/mongod.conf`**:

```yaml
net:
  bindIp: 127.0.0.1          # never expose it publicly
security:
  authorization: enabled
replication:
  replSetName: rs0
```

```bash
sudo systemctl restart mongod
mongosh --eval "rs.initiate()"

# create an application user
mongosh
> use admin
> db.createUser({ user: "likeyshop", pwd: "<strong password>", roles: [{ role: "readWrite", db: "likeyshop" }] })
```

Connection string:

```text
mongodb://likeyshop:<password>@127.0.0.1:27017/likeyshop?replicaSet=rs0&authSource=admin
```

> With `authorization: enabled` and a replica set you also need a **keyFile** — see the MongoDB docs on *internal authentication*.

</details>

### 3. Get the code

```bash
sudo mkdir -p /var/www/likeyshop && sudo chown $USER:$USER /var/www/likeyshop
git clone https://github.com/<your-username>/likeyshop.git /var/www/likeyshop
cd /var/www/likeyshop
```

### 4. Configure the API for production

```bash
cd server
cp .env.example .env
nano .env
```

```ini
NODE_ENV=production
PORT=5000
MONGO_URI=<your Atlas or self-hosted string>

JWT_ACCESS_SECRET=<48+ random chars>
JWT_REFRESH_SECRET=<a different 48+ random chars>

# Public URLs (HTTPS!)
CLIENT_URLS=https://admin.example.com
ADMIN_URL=https://admin.example.com
STOREFRONT_URL=https://shop.example.com
ASSET_BASE_URL=https://admin.example.com

# First admin (used once by `npm run seed`)
SEED_ADMIN_NAME=Owner
SEED_ADMIN_EMAIL=you@example.com
SEED_ADMIN_PASSWORD=<strong password>

CHROMIUM_PATH=/usr/bin/google-chrome-stable
WORKER_ENABLED=true
```

Lock the file and install:

```bash
chmod 600 .env
npm ci --omit=dev
npm run seed
npm run permissions:sync
```

> 🔑 After the first login, **remove `SEED_ADMIN_PASSWORD` from `.env`**.

### 5. Install a browser for PDFs

Invoices and labels need Chrome/Chromium:

```bash
wget -q https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt install -y ./google-chrome-stable_current_amd64.deb
which google-chrome-stable      # → set CHROMIUM_PATH to this path
```

> On Ubuntu, `apt install chromium-browser` installs a **snap** that often fails under a service account — the Chrome `.deb` above is more reliable.

### 6. Start the API with PM2

Create **`/var/www/likeyshop/server/ecosystem.config.cjs`**:

```js
module.exports = {
  apps: [
    {
      name: 'likeyshop-api',
      script: 'src/server.js',
      cwd: '/var/www/likeyshop/server',
      instances: 1,            // keep ONE instance (see note below)
      exec_mode: 'fork',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '700M',
      time: true,
    },
  ],
};
```

```bash
cd /var/www/likeyshop/server
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup            # run the command it prints, then `pm2 save` again
curl http://127.0.0.1:5000/api/health
```

> ⚠️ **Run a single instance.** The rate limiter, caches, Socket.IO rooms, job queue and scheduler live in the process. To scale out, put Redis adapters in place first and set `WORKER_ENABLED=false` on the extra API-only nodes.

### 7. Build the admin panel

```bash
cd /var/www/likeyshop/client
cp .env.example .env
```

Same-origin hosting needs **no API URL**, so you can leave `VITE_API_URL` and `VITE_ASSET_URL` empty/default and only add the `VITE_FIREBASE_*` values if you use push. Then:

```bash
npm ci
npm run build          # outputs client/dist
```

### 8. Configure Nginx

Create **`/etc/nginx/sites-available/likeyshop`**:

```nginx
server {
    listen 80;
    server_name admin.example.com;

    root /var/www/likeyshop/client/dist;
    index index.html;

    client_max_body_size 25m;          # image uploads and chat attachments

    # ---- API, images, realtime -> Node ----
    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;       # PDF generation can take a moment
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400s;
    }

    # ---- React admin ----
    location = /firebase-messaging-sw.js {
        add_header Cache-Control "no-cache";
        try_files $uri =404;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri /index.html;     # SPA fallback
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/likeyshop /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 9. Enable HTTPS

Point your domain's **A record** to the server IP, then:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d admin.example.com
sudo certbot renew --dry-run
```

Open **https://admin.example.com** and sign in. 🎉

### 10. Backups

```bash
sudo mkdir -p /var/backups/likeyshop && sudo chown $USER /var/backups/likeyshop
crontab -e
```

```cron
# Database dump at 02:30 every day (keep 14 days)
30 2 * * * mongodump --uri="<MONGO_URI>" --gzip --archive=/var/backups/likeyshop/db-$(date +\%F).gz && find /var/backups/likeyshop -name 'db-*.gz' -mtime +14 -delete
# Uploaded images + private files at 03:00
0 3 * * * tar czf /var/backups/likeyshop/files-$(date +\%F).tgz -C /var/www/likeyshop/server uploads storage/private && find /var/backups/likeyshop -name 'files-*.tgz' -mtime +14 -delete
```

> 💾 Copy backups **off the server** (S3, Backblaze, rsync) — a backup on the same disk is not a backup. On Atlas, enable *Cloud Backup* instead of `mongodump`.

### 11. Updating to a new version

```bash
cd /var/www/likeyshop && git pull

# API
cd server
npm ci --omit=dev
npm run permissions:sync        # picks up any new permission keys
pm2 reload likeyshop-api

# Admin
cd ../client
npm ci
npm run build
```

Nginx serves the new `dist/` immediately; users get it on their next refresh.

### 12. Monitoring

```bash
pm2 status
pm2 logs likeyshop-api --lines 100
pm2 monit
sudo tail -f /var/log/nginx/error.log
```

---

## 🅱️ Option B — Docker Compose on a server

Use this if you prefer containers.

```bash
# 1. Install Docker + the compose plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER      # log out and back in

# 2. Get the code and configure
git clone https://github.com/<your-username>/likeyshop.git /opt/likeyshop
cd /opt/likeyshop
cp server/.env.example server/.env
nano server/.env                   # production values, as in Option A (step 4)

# 3. Build the admin once and start the stack
( cd client && npm ci && npm run build )
docker compose up -d --build
docker compose ps
```

Then:

1. Run the **seed** and **permission sync** inside the API container:

   ```bash
   docker compose exec <api-service> npm run seed
   docker compose exec <api-service> npm run permissions:sync
   ```

   *(`<api-service>` is the service name from `docker-compose.yml`.)*

2. Put **Nginx + Certbot** in front exactly as in Option A (steps 8–9), pointing `proxy_pass` at the port the compose file publishes.
3. Make sure **uploads** and **`storage/private`** are mapped to **named volumes or host folders**, otherwise images and chat attachments vanish when the container is recreated.

Update with:

```bash
git pull && docker compose up -d --build
```

---

## ✅ Go-live checklist

- [ ] `NODE_ENV=production` and **HTTPS** everywhere
- [ ] Two **different, long, random** JWT secrets
- [ ] `CLIENT_URLS` contains **only** your real origins
- [ ] `ASSET_BASE_URL` is the **public** `https://…` origin (otherwise images point at `localhost`)
- [ ] Seed admin password removed from `.env` and changed in the app
- [ ] MongoDB **not** reachable from the internet; authentication on
- [ ] Ports `5000` / `27017` blocked by the firewall
- [ ] `uploads/` and `storage/private/` on persistent storage and **backed up**
- [ ] `npm run permissions:audit` passes
- [ ] Courier credentials, webhooks (Steadfast / Carrybee) and conversion pixels configured in **Settings**
- [ ] Webhook URLs point at `https://admin.example.com/api/webhooks/…`

---

## 🔑 Roles and permissions

Permissions are plain strings in the form **`module.action`**, for example `orders.view` or `product-reviews.delete`. A role bundles permissions; a user can also hold extra *direct* permissions. A **super admin** (`isAdmin`) passes every check.

| Module | Actions |
|---|---|
| `dashboard` | view · sales · orders · products · customers · visitors |
| `products` · `categories` · `coupons` · `banners` · `shipping-zone` | view · create · edit · delete |
| `orders` | view · edit · delete · notes · confirmations |
| `customers` | view · edit · delete |
| `product-reviews` | view · edit · delete |
| `settings` | view · edit |
| `roles` | view · create · edit · delete |
| `chat` | view · send · start-direct · create-group · manage-groups |
| `stock-incidents` | view · create · claim · reverse |
| `finance_*` | 25 finance modules (permissions are defined; the finance UI is on the roadmap) |

Built-in roles: **`super-admin`**, **`manager`**, **`staff`** (cannot be renamed or deleted).

After adding a new permission key in code, run:

```bash
npm run permissions:sync            # grant it to super-admin, report unknown keys
npm run permissions:sync -- --prune # also remove unknown keys from all roles and users
npm run permissions:audit           # list routes without a permission guard (exits 1 if any)
```

---

## 🔌 API overview

Base URL: **`/api`**. Responses use `{ success, data, meta? }`; errors use `{ success:false, message, errors? }`.

### Public (storefront)

| Prefix | Purpose |
|---|---|
| `GET /health` | Health check |
| `/auth` | Register, login, refresh, logout, social login |
| `/categories` · `/products` | Catalog, product by slug, shipping & stock info |
| `/products/:slug/reviews` | `GET` approved reviews + rating summary · `POST` submit a review (multipart, up to 5 photos) |
| `/banners` · `/settings` · `/shipping-zones` | Storefront configuration |
| `/cart/quote` | Live prices, stock, shipping, coupon and total |
| `/coupons/validate` | Validate a coupon code |
| `/checkout` | Place an order (guest or signed in) |
| `/leads` | Incomplete-checkout capture |
| `/track` | Order tracking |
| `/t` | Visitor beacons and search log |
| `/account` | Customer profile, addresses, wishlist |
| `/webhooks` | Steadfast & Carrybee callbacks |

### Admin (`/api/admin/*` — staff token + permissions)

`categories` · `products` · `reviews` · `faq-library` · `banners` · `coupons` · `shipping-zones` · `settings` · `orders` · `incomplete-orders` · `uploads` · `dashboard` · `activity-logs` · `fraud-lists` · `roles` · `staff` · `customers` · `notifications` · `conversion-events` · `device-tokens` · `chat` · `analytics` · `login-attempts` · `stock-incidents`

### Mobile app

**`/api/v1/*`** — Laravel-compatible contract for the Flutter admin app (login, orders, bulk actions, courier, pickup, documents, chat, notifications, device tokens, leads, dashboard).

---

## 📜 npm scripts

**`server/`**

| Command | What it does |
|---|---|
| `npm run dev` | API with auto-reload (`node --watch`) |
| `npm start` | Production start |
| `npm run seed` | Creates roles, default settings and the first admin |
| `npm run permissions:sync` | Syncs permission keys to the super-admin role |
| `npm run permissions:audit` | Lists routes that lack a permission guard |
| `npm run traffic:backfill` | Re-computes traffic-source attribution on old orders |

**`client/`**

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on `:5173` |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## 🛡️ Security checklist

* Secrets only in **`.env`** — never commit them (`.env` is git-ignored; keep the **Firebase JSON** out of Git too).
* Access tokens live **in memory**; the refresh token is an **httpOnly** cookie.
* Every endpoint validates input with **zod**; uploads are re-encoded to WebP by **sharp**.
* Public endpoints are **rate limited** (coupons, cart, review submission, login attempts).
* Review submissions include a **honeypot** and always start as *pending*.
* Keep Node, MongoDB and system packages **patched**; enable automatic security updates.

---

## 🩺 Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| **`Invalid environment configuration`** on start | A required variable is missing or too short — the log lists each one (`MONGO_URI`, 32+ char JWT secrets). |
| **`MongoServerError: Transaction numbers are only allowed on a replica set`** | MongoDB is standalone. Convert it to a single-node **replica set** or use Atlas. |
| **CORS error in the browser** | Add the exact admin origin (scheme + host + port) to `CLIENT_URLS` and restart the API. |
| **Login works, then logs out on refresh** | The refresh cookie isn't being stored. Use **HTTPS** in production and serve the admin and API from the **same site**. Check `proxy_set_header X-Forwarded-Proto`. |
| **Images show `localhost` or are broken** | Set `ASSET_BASE_URL` to the public origin and make sure Nginx proxies `/uploads/`. |
| **`413 Request Entity Too Large`** | Raise `client_max_body_size` in Nginx (and `MAX_UPLOAD_MB` if needed). |
| **Chat shows "disconnected"** | The `/socket.io/` location must send the `Upgrade` / `Connection` headers (see the Nginx config). |
| **Invoice / label PDF fails** | `CHROMIUM_PATH` is wrong or Chrome isn't installed. Test with `google-chrome-stable --version`. |
| **Push notifications don't arrive** | Check `FIREBASE_CREDENTIALS`, the `VITE_FIREBASE_*` values and that `firebase-messaging-sw.js` is served from the site root. |
| **New admin page says "Forbidden"** | Run `npm run permissions:sync`, then sign out and in again. |
| **Blank page after deploying the admin** | Missing SPA fallback — keep `try_files $uri /index.html;`. |
| **`EADDRINUSE :5000`** | Another process holds the port: `lsof -i :5000`, or change `PORT`. |

---

## 🗺️ Roadmap

* [ ] Customer-facing **storefront** (React / Next.js) on top of the public API
* [ ] **Finance module** UI — ledger, expenses, purchases, inventory valuation, settlements, owners & investors (permissions already defined)
* [ ] Product **bundles** editor
* [ ] **Social-proof** screenshots for landing pages
* [ ] Redis adapters for horizontal scaling
* [ ] Automated tests and CI pipeline

---

## 🤝 Contributing

1. **Fork** the repo and create a branch: `git checkout -b feature/my-feature`
2. Follow the existing structure — *routes → schema (zod) → service → presenter* per module.
3. Run `npm run permissions:audit` before opening a pull request.
4. Open a **pull request** describing *what* changed and *why*.

---

## 📄 License

Add your license here (for example **MIT**) — or keep the project **private / all rights reserved**.

---

<div align="center">

*Built with ❤️ for fast-moving online shops.*

</div>