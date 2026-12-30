# TradePulse AI — International Buyer Discovery & Email Automation System

An end-to-end full-stack web application designed for exporters to discover international buyers, extract structured leads, validate email addresses honestly, classify contacts using Google Gemini AI, send personalized marketing emails with PDF product catalogues via Gmail OAuth 2.0, prevent duplicates, and track performance through a modern SaaS dashboard.

Pipeline: **DISCOVER → EXTRACT → VALIDATE → CLASSIFY → SEND → TRACK**

---

## Architecture & Modules

### Single HTML Entry Point
- `frontend/index.html` is the **sole HTML entry point** for the entire React + Vite application. All 11 views route through React Router inside `frontend/src/App.jsx`.

### All 9 Modules / 11 Dashboard Views
1. **Overview** — 8 KPI cards, workflow pipeline bar, 6 Recharts visualizations, recent buyers table.
2. **Buyer Discovery (Module 1)** — Filter by category, country, city, product, company name. Uses authorized APIs (optional Google Custom Search JSON API) or clearly labelled Demo Discovery Mode. No unauthorized scraping.
3. **Data Extraction (Module 2)** — Upload CSV/Excel (`.csv`, `.xlsx`, `.xls`), auto-map columns, inline edit/delete, duplicate & suppression checks during import, CSV/Excel export, downloadable sample templates.
4. **Email Validation (Module 3)** — RFC-style syntax, domain, disposable domain, role-based, real Node DNS MX lookup, duplicate & suppression detection. Clearly distinguishes `valid_format_mx`, `invalid`, and `unknown` — never falsely claims mailbox existence.
5. **AI Classification (Module 4)** — Backend-only Google Gemini API integration (`gemini-2.0-flash` default) with heuristic Demo AI fallback when `GEMINI_API_KEY` is unset. Assigns category, product relevance, confidence score, reasoning, and supports manual override.
6. **Gmail Campaigns (Module 5)** — Google OAuth 2.0 + Gmail API integration (backend-only tokens). Personalization tokens (`{{buyerName}}`, `{{companyName}}`, `{{country}}`, `{{productName}}`, `{{businessIntro}}`), product PDF attachment, mandatory user confirmation modal before send, controlled batch limit, opt-out footer, suppression checks, and clearly labelled Demo Simulation Mode when OAuth isn't connected.
7. **Product PDF Management (Module 6)** — Upload, live inline preview, download, replace, delete, and set default product presentation PDF. Ships with a generated sample catalogue PDF.
8. **Buyer Database (Module 7)** — Full CRUD CRM with search, multi-facet filters, sorting, pagination, profile detail modal with validation + AI + email history timeline, CSV & Excel exports.
9. **Email History (Module 7)** — Complete audit log of buyer, email, campaign, date, honest status (`sent`, `demo_simulated`, `replied`, `skipped_duplicate`, `skipped_suppressed`, `failed`), subject, attachment name, reply tracking, CSV export.
10. **Analytics & Reports (Module 9)** — All 6 interactive Recharts charts + **Duplicate Prevention Review Log (Module 8)** + CSV exports.
11. **Settings & Integrations** — Live vs Demo status cards for MongoDB, Gemini AI, Gmail OAuth, and Google CSE; sender company profile & batch limit settings; **Suppression / Opt-Out List management (Module 8)**.

---

## Local Development

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (Optional for Local Demo Mode)
Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` as needed.
- Leave `VITE_API_URL` empty locally so Vite proxies `/api` to `http://localhost:5000`.
- If `MONGO_URI` isn't reachable locally, the backend runs in clearly labelled **Demo Storage Mode** backed by `backend/data/demo-store.json`.

### 3. Run Servers
Terminal 1 (Backend on `http://localhost:5000`):
```bash
npm run dev:backend
```
Terminal 2 (Frontend on `http://localhost:5173`):
```bash
npm run dev:frontend
```

### 4. Seeded Demo Account
- **Email:** `exporter@tradepulse.demo`
- **Password:** `DemoUser@123` (or override via `DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD`)

### 5. Health Check & Smoke Tests
```bash
curl http://localhost:5000/health
npm run test:backend
```

---

## Production Deployment Guide (Vercel + Render + MongoDB Atlas)

### Step 1: MongoDB Atlas Setup
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with **Read and Write to Any Database** privileges (store password securely).
3. In **Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` temporarily during setup, restricted later).
4. Copy the connection string:
   ```text
   mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER>.mongodb.net/buyer_discovery_system?retryWrites=true&w=majority
   ```

### Step 2: Backend Deployment on Render
You can deploy directly via the included **`render.yaml` Blueprint**, or create a **Web Service** manually:
- **Root Directory:** `backend`
- **Runtime:** Node (`>=20`)
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`

Set these environment variables in Render (never commit real values):

| Variable | Value / Example |
|---|---|
| `NODE_ENV` | `production` |
| `REQUIRE_MONGODB` | `true` |
| `FORCE_DEMO_STORAGE` | `false` |
| `MONGO_URI` | Your Atlas `mongodb+srv://...` URI |
| `JWT_SECRET` | Strong 32+ character random secret (auto-generated by `render.yaml`) |
| `CLIENT_URL` | `https://<your-project>.vercel.app` |
| `CORS_ORIGINS` | Optional comma-separated extra origins (e.g. preview URLs) |
| `GEMINI_API_KEY` | Google AI Studio API key (backend only) |
| `GEMINI_MODEL` | `gemini-2.0-flash` |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth 2.0 Client ID |
| `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth 2.0 Client Secret |
| `GOOGLE_REDIRECT_URI` | `https://<your-backend>.onrender.com/api/gmail/callback` |
| `UNSUBSCRIBE_BASE_URL` | `https://<your-backend>.onrender.com/api/campaigns/unsubscribe` |
| `GOOGLE_CSE_API_KEY` / `GOOGLE_CSE_CX` | Optional authorized Google Custom Search API |
| `DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD` | Initial admin login created on empty DB |

> **PDF Storage Note:** Render Free tier uses an ephemeral filesystem — uploaded PDFs reset on redeploy/restart. Attach a **Render Persistent Disk** mounted at `/opt/render/project/src/backend/uploads` or migrate `pdfService.js` to object storage (S3 / Cloudinary / MongoDB GridFS) for durable production PDF storage.

### Step 3: Frontend Deployment on Vercel
1. Import the GitHub repository in [Vercel](https://vercel.com/).
2. Set **Root Directory** to `frontend`.
3. Vercel auto-reads `frontend/vercel.json` (`framework: vite`, `buildCommand: npm run build`, `outputDirectory: dist`, SPA rewrites).
4. Add Environment Variable:
   - `VITE_API_URL` = `https://<your-backend>.onrender.com/api`
5. Deploy, then copy the live `https://...vercel.app` URL into Render's `CLIENT_URL` (and redeploy backend if updated).

### Step 4: Google Cloud OAuth 2.0 Configuration
In Google Cloud Console → **APIs & Services → Credentials → OAuth 2.0 Client IDs**:
- Enable **Gmail API**.
- Add Authorized Redirect URI: `https://<your-backend>.onrender.com/api/gmail/callback`
- Add Authorized JavaScript Origin: `https://<your-project>.vercel.app`

### Step 5: Post-Deployment Verification Checklist
- `GET https://<your-backend>.onrender.com/health` returns `200`, `database.mode: "mongodb"`, `database.connected: true`.
- Open `https://<your-project>.vercel.app` and verify zero browser console / CORS errors.
- Test refreshing deep routes (e.g. `/analytics`, `/campaigns`) — confirms `vercel.json` SPA rewrite works.
- Test sign-in, buyer creation, duplicate prevention (`409`), CSV upload/export, email validation, AI classification, PDF upload/preview, and campaign confirmation gate.

---

## Security & Compliance Notes
- No API keys, OAuth tokens, or MongoDB passwords are ever shipped to the frontend bundle.
- `NODE_ENV=production` enforces a strong `JWT_SECRET` (24+ chars) on startup and hides internal `500` error details.
- Strict CORS origin allowlist prevents arbitrary cross-origin credential reflection.
- Syntax/MX checks never falsely claim mailbox existence; unconfigured Gmail runs in honest `demo_simulated` mode.
