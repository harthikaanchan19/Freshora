# FRESHORA — Phase 2 Customer Website Development Prompt

**Project:** FRESHORA — *Fresh Juice. Real Goodness.*  
**Phase:** Phase 2 — Customer-Facing D2C E-Commerce Website  
**Prepared:** 4 December 2026  
**Status:** Prompt & Implementation Blueprint Only — **Do NOT start coding until the owner authorizes Phase 2.**

---

## Requirement Labels Used in This Document
- **CONFIRMED:** Explicitly specified by the owner, `reff/PROJECT_OVERVIEW (3).md`, `reff/DESIGN (1).md`, or verified in the existing Phase 1 codebase.
- **PROPOSED:** Architectural or UX recommendation by the architect that requires owner approval before implementation.
- **TO BE CONFIRMED:** Business rule, content, or credential not yet supplied by the owner. Never invent values for these items.

---

## 1. Repository Inspection Report

### 1.1 Reference Folder (`reff/`)
- Actual folder is `reff/` (not `ref/`):
  - `reff/DESIGN (1).md` (1,390 lines) — Primary visual and UX specification (**Fresh Botanical Premium**).
  - `reff/PROJECT_OVERVIEW (3).md` (408 lines) — Business concept, 8 categories, customer/admin/staff scope, Razorpay & GST preferences, and open `To Be Confirmed` items.
  - `reff/Freshora Citrus Leaf Logo.png` (667,714 bytes) — Approved brand logo (also copied to `client/public/logo.png`).
- **Discrepancy noted:** `DESIGN (1).md` references a `736 × 1104 px` inspiration screenshot that is not present in `reff/`.

### 1.2 `.ai/` Project Memory
All 13 `.ai/` files exist (`PROJECT_CONTEXT.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `TASKS.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `FILE_MAP.md`, `DEVELOPMENT_LOG.md`, `BUGS_AND_ISSUES.md`, `DECISIONS.md`, `TESTING.md`, `DEPLOYMENT.md`, `DEVELOPMENT_RULES.md`).

### 1.3 Existing Source & Dependencies
- **Frontend (`client/`):**
  - `react` `^19.0.0`, `react-dom` `^19.0.0`, `react-router-dom` `^7.1.5`, `@supabase/supabase-js` `^2.49.1`, `lucide-react` `^0.475.0`, `vite` `^6.1.0`, `tailwindcss` `^4.0.6`, `@tailwindcss/vite` `^4.0.6`.
  - Language: **JavaScript** (ESM, JSX).
  - Env vars (`client/.env`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_BASE_URL`.
- **Backend (`server/`):**
  - `express` `^4.21.2`, `@supabase/supabase-js` `^2.49.1`, `cors` `^2.8.5`, `helmet` `^8.0.0`, `express-rate-limit` `^7.5.0`, `dotenv` `^16.4.7`, `multer` `^1.4.5-lts.1`.
  - Language: **JavaScript** (ESM).
  - Env vars (`server/.env`): `PORT=5000`, `NODE_ENV=development`, `CORS_ORIGIN=http://localhost:5173`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`.
- **Database (`database_setup.sql` + `migrations/001_expand_supplier_types.sql`):**
  - 30 tables + 8 enums + `record_stock_movement()` + `prevent_audit_log_mutation()` + `is_admin()` / `is_super_admin()` + `product-media` Storage bucket.

### 1.4 Live Supabase Verification Snapshot (Read-Only)
- Accessible & populated: `categories` (7), `products` (5), `product_variants` (6), `product_media` (4), `suppliers` (2), `brand_profile` (1), `business_settings` (1), `profiles` (1), `roles` (6), `user_roles` (1).
- Accessible & empty: `homepage_banners` (0), `coupons` (0), `customers` (0), `orders` (0).
- **Blocked by `42501 permission denied`:** `shipping_settings`, `tax_configurations` (and `permissions`, `role_permissions` earlier). Owner must run `GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;` before Phase 2 checkout/tax/shipping features can read those tables.

---

## 2. Existing Completed Functionality (Phase 1)
- **Express Backend (`server/src/`):**
  - `requireAdmin` & `requireSuperAdmin` middleware (`server/src/middleware/auth.js`) verifying Bearer JWTs against `profiles`, `user_roles`, and `roles.code` / `roles.is_admin_panel_access`.
  - Admin-protected routes: `/api/health`, `/api/health/database`, `/api/auth/me`, `/api/dashboard`, `/api/products` (with multi-field partial search, variants, `product-media` Storage upload/delete), `/api/categories`, `/api/ingredients`, `/api/suppliers`, `/api/inventory` (atomic `record_stock_movement` RPC), `/api/promotions`, `/api/coupons`, `/api/taxes`, `/api/orders`, `/api/customers`, `/api/content` (brand & banners), `/api/settings` (business & shipping), `/api/activity` (notifications & audit logs).
- **Admin Panel (`client/src/`):**
  - Responsive Admin Panel with collapsible sidebar, Light/Dark mode (`ThemeContext`), profile dropdown, form reset behavior, live product search autocomplete, and all 16 admin pages.

---

## 3. Existing Reusable Frontend & Backend Components
- **Frontend:**
  - `client/src/lib/supabase.js` — Configured Supabase client (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
  - `client/src/lib/api.js` — Fetch wrapper supporting Bearer tokens, `AbortController` `signal`, and `FormData`.
  - `client/src/components/UI.jsx` — `Button`, `Card`, `Input`, `Select`, `Textarea`, `Modal`, `ConfirmDialog`, `StatusBadge`, `EmptyState`, `LoadingSpinner`, `InlineAlert`.
  - `client/public/logo.png` — Approved FRESHORA logo asset.
- **Backend:**
  - `server/src/config/env.js` & `server/src/config/supabase.js` (`getSupabaseAdmin()`, `getSupabaseAuth()`).
  - `server/src/utils/errors.js` (`AppError`, `asyncHandler`, `assertSupabaseOk`).
  - `server/src/utils/audit.js` (`recordAuditLog`, `createAdminNotification`).
  - `server/src/middleware/errorHandler.js` (`notFoundHandler`, `errorHandler`).

---

## 4. Actual Database Structures Available for Customer Features
Verified from `database_setup.sql`:
- **Catalogue:** `categories`, `products` (`status = 'active'`, `is_featured`, `is_bestseller`, `storage_instructions`, `shelf_life_info`, `freshness_info`, `nutrition_info`, `allergen_info`, `flavour_color_hex`), `product_categories`, `product_variants` (`variant_label`, `volume_ml`, `pack_quantity`, `sku`, `selling_price`, `mrp`, `stock_quantity`, `is_default`, `is_active`), `product_media` (`bucket_name`, `object_path`, `alt_text`, `display_order`, `is_primary`), `ingredients`, `product_ingredients`.
- **Pricing & Discounts:** `price_promotions`, `coupons` (`code`, `discount_type`, `discount_value`, `min_order_amount`, `max_discount_cap`, `usage_limit`, `per_customer_limit`, `usage_count`, `eligible_category_ids`, `eligible_product_ids`, `starts_at`, `ends_at`, `is_active`).
- **Customers & Addresses:** `customers` (`id`, `auth_user_id` UNIQUE FK to `auth.users`, `full_name`, `email`, `phone`, `account_status`), `customer_addresses` (`customer_id`, `label`, `recipient_name`, `phone`, `address_line1`, `address_line2`, `landmark`, `city`, `state`, `postal_code`, `country`, `is_default`).
- **Orders & Tracking:** `orders` (`order_number`, `customer_id`, `order_status`, `payment_status`, `subtotal_amount`, `discount_amount`, `coupon_code_snapshot`, `tax_amount`, `cgst_amount`, `sgst_amount`, `igst_amount`, `delivery_charge`, `grand_total`, `tax_configuration_id`, `tax_snapshot`, `delivery_address_snapshot`, `customer_snapshot`, `placed_at`), `order_items` (full snapshots), `order_status_history`, `payment_records` (placeholder only).
- **Content & Config:** `homepage_banners`, `brand_profile`, `business_settings`, `shipping_settings`, `serviceable_zones`, `tax_configurations`.

---

## 5. Missing Database Structures (PROPOSED — Requires Owner Approval)
The following customer features do **not** have tables in `database_setup.sql` yet. Do **not** create them until approved:
1. **`public.wishlists` (or `wishlist_items`) [PROPOSED]:**
   - Columns: `id UUID PK`, `customer_id UUID FK -> customers(id) ON DELETE CASCADE`, `product_id UUID FK -> products(id) ON DELETE CASCADE`, `variant_id UUID NULLABLE FK -> product_variants(id) ON DELETE SET NULL`, `created_at TIMESTAMPTZ`, `UNIQUE(customer_id, product_id)`.
   - RLS: Customers may `SELECT/INSERT/DELETE` only where `customer_id IN (SELECT id FROM customers WHERE auth_user_id = auth.uid())`.
2. **`public.product_reviews` [PROPOSED]:**
   - Columns: `id UUID PK`, `product_id UUID FK -> products(id) ON DELETE CASCADE`, `customer_id UUID FK -> customers(id) ON DELETE CASCADE`, `order_id UUID NULLABLE FK -> orders(id) ON DELETE SET NULL`, `rating SMALLINT CHECK (rating BETWEEN 1 AND 5)`, `title TEXT`, `comment TEXT`, `is_verified_purchase BOOLEAN DEFAULT FALSE`, `moderation_status TEXT DEFAULT 'pending' CHECK (moderation_status IN ('pending','approved','rejected'))`, `created_at`, `updated_at`, `UNIQUE(customer_id, product_id)`.
   - RLS: Public `SELECT` where `moderation_status = 'approved'`; authenticated customers can `INSERT` their own review; admins manage moderation.
3. **`public.cart_items` [PROPOSED — Optional]:**
   - Guest carts use `localStorage`; authenticated cart persistence can either live in `localStorage` + server checkout validation OR a minimal `cart_items` table (`id`, `customer_id`, `product_id`, `variant_id`, `quantity`, `created_at`, `updated_at`, `UNIQUE(customer_id, variant_id)`).
4. **`public.newsletter_subscribers` [PROPOSED — Optional]:**
   - Only if newsletter signup is enabled by owner (`id`, `email UNIQUE`, `is_subscribed`, `created_at`).
5. **Note on `order_items` / `orders`:** Existing `orders` + `order_items` + `order_status_history` + `record_stock_movement()` already support order placement. A PostgreSQL RPC `place_customer_order(...)` `[PROPOSED]` should wrap stock reservation (`record_stock_movement` with `'order_reserved'`), coupon `usage_count` increment, and `orders`/`order_items`/`order_status_history` inserts in a single atomic transaction.

---

## 6. Authentication & Security Integration Plan
- **Customer Auth Middleware (`requireCustomer`) [PROPOSED]:**
  - Create `server/src/middleware/customerAuth.js` separate from `requireAdmin`.
  - Verify Bearer JWT via `getSupabaseAuth().auth.getUser(token)`.
  - Look up (or auto-provision on first authenticated request) `public.customers` by `auth_user_id = authUser.id`, ensuring `account_status === 'active'`.
  - **CRITICAL:** Never grant admin privileges from `customers` or `auth.users` metadata; `requireAdmin` continues to require `public.user_roles` + `roles.is_admin_panel_access = true`.
- **Ownership Enforcement:** Every customer endpoint (`/api/customer/profile`, `/api/customer/addresses`, `/api/customer/orders`, `/api/customer/wishlist`) MUST filter by `customer_id = req.customer.id`.
- **RLS Policies [PROPOSED]:** Keep RLS enabled on all tables; `customers`, `customer_addresses`, `orders`, `order_items`, `order_status_history` allow authenticated customers to read/manage **only their own** records when accessed via Supabase client, while public storefront reads (`products`, `categories`, `homepage_banners`) go through Express public endpoints (`/api/store/*`) returning only `status = 'active'` / `is_active = true` records.

---

## 7. Complete Customer Website Feature Requirements
- **Module 1 — Homepage [CONFIRMED]:** Announcement bar (from `business_settings`), responsive header & nav, split hero (`Fresh Juice. Real Goodness.`), trust strip (verified promises only), shop-by-category carousel, best sellers (`is_bestseller = true`), featured products (`is_featured = true`) & active `homepage_banners`, seasonal campaign, brand & ingredient story, verified reviews (only when approved reviews exist), optional newsletter, complete footer.
- **Module 2 — Navigation & Search [CONFIRMED]:** Home, Shop All, Categories, About Us, Benefits/Ingredients, Contact, Live Search (debounced, partial `ilike` across name, category, flavour/description, SKU), Account, Wishlist, Cart.
- **Module 3 — Categories [CONFIRMED]:** Dynamic categories & subcategories from `categories`, product counts, category-specific listings.
- **Module 4 — Product Listing [CONFIRMED]:** Image, name, short description, selling price, MRP, discount %, bottle sizes, stock availability, wishlist button, quick add-to-cart; combined search, category, price range, availability filters, sorting (price, name, newest), pagination, clear filters.
- **Module 5 — Product Detail Page [CONFIRMED]:** Multi-image gallery (`product_media`), description, category, ingredients (`product_ingredients`), storage, shelf-life, verified nutrition only, beverage variant selector (updating SKU, volume, price, MRP, stock), quantity selector, wishlist, add-to-cart, related products.
- **Module 6 & 7 — Customer Auth & Account [CONFIRMED]:** Registration, login, logout, forgot/reset password via Supabase Auth; dashboard with profile, saved addresses, order history, order details, wishlist, settings.
- **Module 8 — Wishlist [CONFIRMED / Schema PROPOSED]:** Guest local state + authenticated persistence + move-to-cart + unavailable handling.
- **Module 9 — Shopping Cart [CONFIRMED]:** Mini-cart drawer + full cart page, variant/quantity updates, stock validation, server-calculated subtotal/discount/tax/delivery estimate.
- **Module 10 — Address Management [CONFIRMED]:** CRUD on `customer_addresses`, default address selection, serviceable-zone check (`serviceable_zones`) without inventing delivery areas.
- **Module 11 — Checkout & Order Placement [CONFIRMED]:** Customer details, delivery address, items/variants, coupon apply, price/tax/delivery summary, atomic `Place Order` creating order with `order_status = 'pending'` and `payment_status = 'pending'`. **NO Razorpay or fake payment success in Phase 2.**
- **Module 12 — Orders & Tracking [CONFIRMED]:** Order confirmation, history, details, price/address snapshots, status timeline from `order_status_history`.
- **Module 13 — Coupons & Promotions [CONFIRMED]:** Server-validated coupon code apply/remove, min order, expiry, usage limits, discount cap.
- **Module 14 — Reviews & Ratings [CONFIRMED / Schema PROPOSED]:** Rating + written review, moderation (`pending`/`approved`), verified-purchase badge only when linked to delivered/paid order.
- **Module 15 — Supporting Pages [CONFIRMED / Content TO BE CONFIRMED]:** About Us, Ingredients/Benefits, Contact Us, FAQ, Privacy, Terms, Shipping, Cancellation & Refund (render placeholders/unconfigured notice where legal/contact text is not yet supplied).

---

## 8. Design System & Page Specifications
- Follow `reff/DESIGN (1).md` (**Fresh Botanical Premium**):
  - Palette: Forest Green `#254C2B`, Deep Forest `#193A22`, Leaf Green `#6F963C`, Fresh Lime `#B8D66B`, Warm Cream `#FAF8F1`, Soft White `#FFFFFF`, Pale Sage `#EEF2E5`, Soft Border `#E7E6DA`, Charcoal `#292D27`, Muted Text `#6C7167`, Citrus Orange `#F39A35` (+ flavour accents).
  - Typography: `DM Serif Display` for customer storefront headings; `Inter` for UI, body, prices (`tabular-nums`), and buttons.
  - Note: Keep Admin Panel's existing `Inter` + Light/Dark theme intact; scope `DM Serif Display` + storefront palette cleanly to storefront layout/components.
  - Target **WCAG 2.2 AA** and `prefers-reduced-motion`.

---

## 9. Frontend & Backend Architecture (PROPOSED Routing Split)
- **CRITICAL Routing Decision [PROPOSED]:**
  - Currently `client/src/App.jsx` mounts Admin Panel at `/`.
  - **Proposed:** Move Admin Panel routes under `/admin/*` (`/admin/login`, `/admin`, `/admin/products`, etc.) and mount the public Customer Storefront at `/` (`/`, `/shop`, `/category/:slug`, `/product/:slug`, `/cart`, `/checkout`, `/login`, `/register`, `/account/*`, `/orders/:id`, `/about`, `/benefits`, `/contact`, `/faq`, `/policies/*`). *(Alternative: separate Vite entry or subdomain — confirm with owner before editing `App.jsx`.)*
- **Frontend Structure (`client/src/`):** Keep `layouts/AdminLayout.jsx` & existing admin pages untouched; add `layouts/StorefrontLayout.jsx`, `context/CartContext.jsx`, `context/WishlistContext.jsx`, `context/CustomerAuthContext.jsx`, `features/storefront/*`, and `pages/storefront/*`.
- **Backend Structure (`server/src/`):** Keep all existing admin routes untouched; add `middleware/customerAuth.js` and public/customer routes (`/api/store/*`, `/api/customer/*`, `/api/checkout/*`).

---

## 10. API Integration Plan (PROPOSED Endpoints)
- **Public Storefront (`/api/store`):**
  - `GET /api/store/home` (active banners, featured/bestseller products, active categories, brand & business announcement)
  - `GET /api/store/products` (only `status = 'active'`, search, category, price range, availability, sort, pagination)
  - `GET /api/store/products/:slug` (full product, active variants, `product_media` URLs, ingredients, approved reviews, related products)
  - `GET /api/store/categories` & `GET /api/store/categories/:slug`
  - `GET /api/store/settings` (safe public fields from `brand_profile`, `business_settings`, `shipping_settings`, active `serviceable_zones` — zero secrets)
- **Customer Auth & Account (`/api/customer` — protected by `requireCustomer`):**
  - `GET/PUT /api/customer/profile`
  - `GET/POST/PUT/DELETE /api/customer/addresses`
  - `GET/POST/DELETE /api/customer/wishlist` (if `wishlists` table approved)
  - `GET /api/customer/orders` & `GET /api/customer/orders/:id`
  - `POST /api/customer/reviews` (if `product_reviews` table approved)
- **Cart & Checkout (`/api/checkout`):**
  - `POST /api/checkout/validate-cart` (recomputes prices, active promotions, stock)
  - `POST /api/checkout/validate-coupon` (validates coupon rules server-side)
  - `POST /api/checkout/place-order` (requires `requireCustomer` unless guest checkout is approved; atomic order creation with `pending` payment status)

---

## 11. Database Integration Plan
- Reuse all existing Phase 1 tables without dropping or renaming columns.
- Before Stage 3/5/6, obtain owner approval for the minimal migration `migrations/002_customer_website_tables.sql` (`wishlists`, `product_reviews`, optional `cart_items`, optional `newsletter_subscribers`, atomic `place_customer_order` RPC, and customer RLS policies).
- Never modify `database_setup.sql` destructively; record all changes in `.ai/DATABASE_SCHEMA.md`.

---

## 12. Ordered Implementation Stages
1. **Stage 1 — Storefront Foundation:** Confirm `/admin/*` vs `/` routing, `StorefrontLayout` (Announcement bar, Header, Mega menu, Footer), `DM Serif Display` storefront typography, `CustomerAuthContext`.
2. **Stage 2 — Homepage & Discovery:** `GET /api/store/*`, Homepage sections, Shop All, Category pages, Live Search, Filters & Sorting.
3. **Stage 3 — Product Shopping:** Product Detail Page, gallery, beverage variant selector, `CartContext` (mini-cart + cart page), `WishlistContext`.
4. **Stage 4 — Customer Accounts:** Registration, Login, Forgot/Reset Password, Customer Dashboard, Profile, Saved Addresses.
5. **Stage 5 — Checkout & Orders:** Server-side cart/coupon/tax/delivery validation, atomic `place-order` (`pending` payment), Order Confirmation, Order History & Tracking Timeline.
6. **Stage 6 — Reviews & Supporting Pages:** Reviews (moderated), About, Ingredients/Benefits, Contact, FAQ, Policy pages.
7. **Stage 7 — Integration & Testing:** End-to-end customer journey tests, concurrent stock reservation tests, customer-vs-admin privilege boundary tests, WCAG 2.2 AA & responsive QA, performance check.

---

## 13. Testing & Acceptance Criteria
- Unauthenticated or customer-authenticated users receive `401`/`403` on all `/api/dashboard`, `/api/products`, `/api/orders` admin routes.
- Customer A cannot read/modify Customer B's addresses, wishlist, or orders.
- Checkout rejects out-of-stock variants, invalid/expired coupons, and client-tampered prices/totals.
- Order placement snapshots product name, variant label, SKU, unit price, discount, tax breakdown, and delivery address, and decrements stock atomically via `record_stock_movement()`.
- No Razorpay keys or simulated paid orders exist in Phase 2.
- `client/` builds cleanly (`npm run build`) and responsive layouts pass on 320px–1440px+ viewports.

---

## 14. Required `.ai/` Documentation Updates
During Phase 2 execution, update `PROJECT_CONTEXT.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `TASKS.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `FILE_MAP.md`, `DEVELOPMENT_LOG.md`, `BUGS_AND_ISSUES.md`, `DECISIONS.md`, `TESTING.md`, and `DEVELOPMENT_RULES.md` after each stage.

---

## 15. Known Blockers & Owner Decisions Required Before Phase 2 Coding
1. **Database Grants (`42501`):** Run `GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;` so `shipping_settings` and `tax_configurations` are readable.
2. **Routing Convention:** Approve moving Admin Panel from `/` to `/admin/*` so Customer Website can live at `/` (or choose separate frontend).
3. **Missing Tables Approval:** Approve `migrations/002_customer_website_tables.sql` (`wishlists`, `product_reviews`, optional `cart_items`, `newsletter_subscribers`, `place_customer_order` RPC).
4. **Checkout & Delivery Rules (`TO BE CONFIRMED`):** Guest checkout vs login-required checkout; Udupi serviceable zones, delivery fees, free-delivery threshold, and time slots.
5. **GST & Tax Rules (`TO BE CONFIRMED`):** GST registration status, GSTIN, HSN codes, CGST/SGST/IGST rates, tax-inclusive vs exclusive pricing.
6. **Content & Policies (`TO BE CONFIRMED`):** Verified About Us copy, FAQ answers, Privacy/Terms/Shipping/Refund policies, monitored contact email/phone, and whether newsletter & reviews are active at launch.
