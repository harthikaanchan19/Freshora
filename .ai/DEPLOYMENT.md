# FRESHORA — Deployment & Environments (Vercel Multi-Service)

**Last updated:** 2026-12-07

## Vercel Architecture
- **Root `vercel.json`:** Uses Vercel `services` (`client` at `client/` with `vite`, `server` at `client/server/` with `express` entrypoint `src/server.js`) and `rewrites` (`/api/(.*)` → `server`, `/(.*)` → `client`).
- **SPA Fallback:** `client/vercel.json` rewrites `/(.*)` → `/index.html` for React Router.
- **Vercel Project Settings:** Set **Root Directory** to `.` (repository root).

## Required Environment Variables

### Frontend (`VITE_*` — safe for browser)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_API_BASE_URL=/api`

### Backend (Server-only secrets — NEVER use `VITE_` prefix)
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `NODE_ENV=production`
- `CORS_ORIGIN=https://<your-vercel-domain>`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `RESEND_API_KEY` *(optional, for order/refund emails)*
- `EMAIL_FROM` *(optional, e.g. `FRESHORA <orders@yourdomain.com>`)*

## Dashboard Configuration
- **Supabase Auth → URL Configuration:** Add `https://<your-vercel-domain>/**` to Redirect URLs and set Site URL to `https://<your-vercel-domain>`.
- **Razorpay Dashboard → Webhooks:** Add `https://<your-vercel-domain>/api/checkout/webhook`, set the Webhook Secret matching `RAZORPAY_WEBHOOK_SECRET`, and subscribe to `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`.
