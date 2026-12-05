# FRESHORA — Architecture

**Last updated:** 2026-12-03 21:40 IST  
**Status:** PROPOSED (pending Phase 1 confirmation; no application code exists yet)

## 1. Confirmed Technology Stack
- **Frontend:** React + Vite + Tailwind CSS
- **Backend:** Node.js (`v24.12.0` observed) + Express.js
- **Database / Backend Service:** Supabase (PostgreSQL; Auth & Storage usage TO BE CONFIRMED)
- **Payment Gateway:** Razorpay (server-created orders, backend signature & webhook verification)

## 2. Proposed System Topology
```text
Customer / Admin / Staff Browser
        |
        v
React + Vite + Tailwind CSS (Customer Storefront + Protected Admin/Staff Routes)
        |
        | HTTPS JSON REST API
        v
Node.js + Express.js (Trusted Server Boundary)
        |
        +---> Supabase PostgreSQL (via server-side client / SQL migrations)
        +---> Supabase Auth / Storage (if approved)
        +---> Razorpay API & Webhooks
        +---> Email/SMS Provider (TO BE CONFIRMED)
```

## 3. Responsibility Boundaries
- **Frontend (React + Vite + Tailwind):** Presentation, client-side routing, form UX, accessibility (WCAG 2.2 AA), design tokens (`DESIGN (1).md`). Never holds service-role keys, Razorpay secrets, or authoritative prices/totals/roles.
- **Backend (Express.js):** Input validation, authentication & RBAC enforcement, server-authoritative pricing/discounts/tax/stock calculations, Razorpay order creation & signature/webhook verification, PDF invoice orchestration, audit logging.
- **Supabase:** Relational PostgreSQL persistence, migrations, RLS policies (if client direct access is used), optional Auth/Storage.

## 4. Open Architectural Decisions (TO BE CONFIRMED)
- Monorepo layout (`client/` + `server/` vs npm workspaces)
- TypeScript vs JavaScript
- Auth mechanism (Supabase Auth JWTs verified by Express vs Express-managed sessions/JWTs)
- Backend hosting platform (Vercel frontend + Express hosting target)
