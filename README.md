# Freshora

**Fresh Juice. Real Goodness.**

FRESHORA is a full-stack e-commerce storefront and Admin Panel built with React, Vite, Tailwind CSS, Node.js/Express, Supabase, and Razorpay.

## Project Structure

```text
FRESHORA/
├── client/                 # Main combined project folder
│   ├── src/                # React + Vite frontend
│   ├── public/             # Static assets
│   ├── server/             # Node.js + Express backend
│   │   ├── src/            # API routes, middleware, config, utils
│   │   ├── .env            # Backend-only secrets (never committed)
│   │   └── package.json
│   ├── .env                # Frontend public VITE_* variables (never committed)
│   ├── package.json        # Combined scripts (npm run dev)
│   └── vite.config.js
├── migrations/             # Supabase SQL migrations
└── database_setup.sql      # Initial schema setup
```

## Installation

1. Install frontend dependencies (including `concurrently`):
   ```bash
   cd client
   npm install
   ```
2. Install backend dependencies:
   ```bash
   cd client/server
   npm install
   ```
3. Configure environment variables:
   - Copy `client/.env.example` to `client/.env` and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_API_BASE_URL=http://localhost:5000/api`.
   - Copy `client/server/.env.example` to `client/server/.env` and set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.

## Development

Run both the React + Vite frontend (`http://localhost:5173`) and Express backend (`http://localhost:5000`) together from `client/`:

```bash
cd client
npm run dev
```

## Production Build

Build the frontend bundle from `client/`:

```bash
cd client
npm run build
```

Start the production backend server:

```bash
cd client/server
npm start
```
