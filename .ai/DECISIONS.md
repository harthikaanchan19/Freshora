# FRESHORA — Decision Log

**Last updated:** 2026-12-03 21:40 IST  
**Statuses:** `Proposed` | `Approved` | `Rejected` | `Superseded`

| ID | Date | Topic | Decision | Rationale | Status |
|---|---|---|---|---|---|
| DEC-001 | 2026-12-03 | Technology Stack | Use React + Vite + Tailwind CSS (JavaScript, HTML/JSX) for frontend, Node.js + Express.js for backend, Supabase (PostgreSQL) for database. Razorpay is out of scope for Phase 1. | Explicitly specified in `reff/PROJECT_OVERVIEW (3).md` §8 and Phase 1 Prompt §1.3; overrides stale §18 statement. | Approved |
| DEC-002 | 2026-12-03 | Authoritative Reference Docs | Treat `reff/DESIGN (1).md` and `reff/PROJECT_OVERVIEW (3).md` as current references until owner normalizes `ref/`. | Only reference files present in `H:\FRESHORA\reff\`. | Proposed |
| DEC-003 | 2026-12-03 | Repo Structure & Language | Use JavaScript (not TypeScript) with `frontend/` (React + Vite + Tailwind) and `backend/` (Node.js + Express). | Specified in Phase 1 Prompt §1.3 & §6. | Approved |
| DEC-004 | 2026-12-03 | Consolidated SQL Setup | Maintain one consolidated `database_setup.sql` at repository root for manual execution by owner in Supabase SQL Editor. | Specified in Phase 1 Prompt §5.1 & §5.8; agent must not execute SQL in Supabase. | Approved |
