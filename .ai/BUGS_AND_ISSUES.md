# FRESHORA — Bugs, Conflicts & Issues

**Last updated:** 2026-12-03 21:40 IST

| ID | Type | Description | Impact | Status |
|---|---|---|---|---|
| ISS-001 | Doc Conflict | `reff/PROJECT_OVERVIEW (3).md` Section 8 specifies React + Vite + Tailwind + Node.js + Express + Supabase, while Section 18 still states no technology stack has been selected. | Potential ambiguity if not resolved | Documented (Section 8 treated as authoritative per Master Prompt) |
| ISS-002 | Doc Structure | `reff/` is named `reff` instead of `ref/`, and files are named `DESIGN (1).md` and `PROJECT_OVERVIEW (3).md` with section numbering jumps (`8 -> 10 -> 10 -> 11 -> 12 -> 13 (12.1/12.2) -> 14 -> 15 (14.1..14.6)`). | Minor reference naming mismatch | Open (awaiting owner cleanup/confirmation) |
| ISS-003 | Missing Asset | `DESIGN (1).md` references a `736 × 1104 px` inspiration screenshot that is not present in `H:\FRESHORA\reff\`. | Low (design tokens and layout rules are fully written in `DESIGN (1).md`) | Open |
| ISS-004 | Repo Setup | Workspace is not a Git repository yet. | Minor | Open |
| ISS-005 | Supabase Grants | `service_role` / PostgREST queries return `42501: permission denied for table ...` on `shipping_settings`, `tax_configurations`, etc. | Blocks tax/shipping reads until `GRANT`s run | Partially resolved (`profiles`, `roles`, `products`, `categories`, `suppliers`, etc. granted) |
| ISS-006 | Storefront Category Filter | `GET /api/store/products?category=fruit-juices` ran `.or('slug.eq.fruit-juices,id.eq.fruit-juices')`, causing PostgreSQL `22P02: invalid input syntax for type uuid` and returning 0 products despite sidebar showing 3. | Fixed in `server/src/routes/store.js` using `UUID_REGEX` check + matching active product visibility rules | Fixed (2026-12-04) |
