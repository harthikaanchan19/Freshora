# FRESHORA — Task Register

**Last updated:** 2026-12-03 22:41 IST  
**Statuses:** `Not Started` | `In Progress` | `Blocked` | `Done`

| ID | Phase | Priority | Task | Status | Dependencies | Acceptance Criteria |
|---|---|---|---|---|---|---|
| T-001 | Phase 1 | P0 | Audit repo, `reff/`, and `.ai/` | Done | — | All files read & reconciled |
| T-002 | Phase 1 | P0 | Generate `database_setup.sql` & `SUPABASE_SETUP_GUIDE.md` | Done | T-001 | 30 tables, RLS, Storage, seed data |
| T-003 | Phase 1 | P0 | Scaffold `client/` and `server/` + `.env.example` | Done | T-002 | Dependencies installed, Tailwind tokens set |
| T-004 | Phase 1 | P0 | Build Express API core, `requireAdmin`, and all Admin routes | Done | T-003 | All routes match `database_setup.sql` schema |
| T-005 | Phase 1 | P0 | Build React Admin Panel (`AdminLayout` + all 16 pages) | Done | T-003, T-004 | `npm run build` passes with 0 errors |
| T-006 | Phase 1 | P0 | Owner executes `database_setup.sql` & configures `.env` | Blocked | T-002 | Tables, RLS, `product-media` bucket, Super Admin verified |
| T-007 | Phase 1 | P0 | Live end-to-end Admin verification against Supabase | Not Started | T-005, T-006 | Login, CRUD, stock adjustment, and image upload verified |
