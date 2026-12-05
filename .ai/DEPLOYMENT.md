# FRESHORA — Deployment & Environments

**Last updated:** 2026-12-03 21:40 IST  
**Status:** Not deployed (no repository or hosting configured)

## Current Status
- **GitHub repository:** Not configured (`H:\FRESHORA` is not yet a git repository)
- **Frontend hosting:** Vercel mentioned in planning prompt, not confirmed in `PROJECT_OVERVIEW (3).md`
- **Backend hosting (Express.js):** TO BE CONFIRMED
- **Supabase environment:** TO BE CONFIRMED (project URL, region, keys not yet supplied)
- **Domain / DNS:** TO BE CONFIRMED
- **Razorpay mode:** TO BE CONFIRMED (must remain test mode until owner approval)

## Secrets Checklist (Never Commit)
- `SUPABASE_URL` (in `server/.env` and `VITE_SUPABASE_URL` in `client/.env`)
- `VITE_SUPABASE_PUBLISHABLE_KEY` (in `client/.env`)
- `SUPABASE_SECRET_KEY` (in `server/.env` ONLY — NEVER expose to Vite/browser)
- `RAZORPAY_KEY_ID` (future Phase 5)
- `RAZORPAY_KEY_SECRET` (future Phase 5, server-only)
- `RAZORPAY_WEBHOOK_SECRET` (future Phase 5, server-only)
