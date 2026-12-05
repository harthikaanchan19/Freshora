# FRESHORA — Admin Panel & Backend API (Phase 1)

**Brand:** FRESHORA — *Fresh Juice. Real Goodness.*  
**Stack:** React + Vite + JavaScript + Tailwind CSS (`client/`), Node.js + Express.js (`server/`), Supabase PostgreSQL ([`database_setup.sql`](file:///h:/FRESHORA/database_setup.sql)).

---

## Project Structure

- `client/` — Responsive FRESHORA Admin Panel (React, Vite, JavaScript, Tailwind CSS)
- `server/` — Express.js REST API & Supabase server-side integration
- `database_setup.sql` — Consolidated Supabase PostgreSQL setup script (30 tables, RLS, storage, seed data)
- `SUPABASE_SETUP_GUIDE.md` — Manual Supabase execution, verification & Super Admin bootstrap guide
- `.ai/` — Project memory & architectural documentation
- `.env.example`, `client/.env.example`, `server/.env.example` — Placeholder references

---

## Where to Get & Paste Your Supabase Credentials

In your [Supabase Dashboard](https://supabase.com/dashboard), open your project and go to **Project Settings** (gear icon):

1. **Supabase Project URL:**  
   Go to **Project Settings → Data API** (or **API**) and copy **Project URL** (`https://<project-ref>.supabase.co`).
   - Paste into **`client/.env`** as `VITE_SUPABASE_URL`
   - Paste into **`server/.env`** as `SUPABASE_URL`
2. **Supabase Publishable Key (Frontend Safe):**  
   Go to **Project Settings → API Keys** and copy the **Publishable key** (`sb_publishable_...`).
   - Paste into **`client/.env`** as `VITE_SUPABASE_PUBLISHABLE_KEY`
3. **Supabase Secret Key (Backend Only — NEVER put in `client/.env`):**  
   Go to **Project Settings → API Keys** and reveal/copy your **Secret key** (`sb_secret_...`).
   - Paste into **`server/.env`** as `SUPABASE_SECRET_KEY`

---

## How to Run Frontend and Backend Separately

### 1. Database Setup (Manual in Supabase)
Follow [`SUPABASE_SETUP_GUIDE.md`](file:///h:/FRESHORA/SUPABASE_SETUP_GUIDE.md) to execute `database_setup.sql` and bootstrap your Super Admin user.

### 2. Start Backend (`server/` on port 5000)
```bash
cd server
npm install
npm run dev
```
Health endpoint: `http://localhost:5000/api/health` and database check: `http://localhost:5000/api/health/database`

### 3. Start Frontend (`client/` on port 5173)
In a separate terminal:
```bash
cd client
npm install
npm run dev
```
Admin Panel URL: `http://localhost:5173`

---

## Security Notes
- `client/.env` and `server/.env` are listed in `.gitignore` and must never be committed.
- Never paste `SUPABASE_SECRET_KEY` into `client/.env` or any frontend code.
- Every admin API endpoint verifies the Supabase Bearer JWT and checks `profiles.is_active` and `roles.is_admin_panel_access` on the Express server.
