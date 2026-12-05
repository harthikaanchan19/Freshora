# FRESHORA — Project Context

**Last updated:** 2026-12-03 21:40 IST  
**Source documents:** `reff/PROJECT_OVERVIEW (3).md`, `reff/DESIGN (1).md`, `reff/Freshora Citrus Leaf Logo.png`

## 1. Brand & Business Overview (CONFIRMED)
- **Brand:** FRESHORA
- **Tagline direction:** Fresh Juice. Real Goodness.
- **Business model:** Single-brand Direct-to-Consumer (D2C) e-commerce store
- **Initial operating region:** Udupi, Karnataka, India (with future regional expansion)
- **Target customers:** Students, working professionals, families, fitness enthusiasts
- **Product types:** Fresh fruit juices, cold-pressed juices, vegetable juices, smoothies, and other fresh beverages
- **Submitted categories (8):**
  1. Fruit Juices
  2. Green Juices
  3. Berry Juices
  4. Cold-Pressed Juices
  5. Smoothies
  6. Detox Drinks
  7. Energy Drinks
  8. Juice Combo Packs

## 2. Requested Scope (CONFIRMED at high level; operational rules TO BE CONFIRMED)
- **Customer capabilities:** Registration, login, password recovery, browsing, search, filters, product detail pages, bottle size selection, ingredient & freshness info, wishlist, cart & mini-cart, checkout, Razorpay payments, order confirmation, order tracking, order history, saved addresses, product reviews.
- **Special proposed features (rules TO BE CONFIRMED):** Build Your Own Juice Box, Juice Subscriptions, Loyalty Rewards.
- **Admin capabilities:** Dashboard, product & variant CRUD, category CRUD, inventory management, order management, customer management, payment records, coupon management, sales reports, business settings, staff & role management, audit logs.
- **Staff roles:** Super Admin, Order management staff, Inventory staff, Delivery staff, Customer support staff.
- **Invoices:** GST-ready invoices with configurable tax details and downloadable PDF invoices.

## 3. Technology Stack (CONFIRMED)
- **Frontend:** React + Vite + Tailwind CSS
- **Backend:** Node.js + Express.js
- **Database / Backend Service:** Supabase (PostgreSQL; Auth/Storage/RLS usage TO BE CONFIRMED)
- **Payment Gateway:** Razorpay

*Note on documentation contradiction:* `reff/PROJECT_OVERVIEW (3).md` Section 8 specifies the stack above, while Section 18 still states no technology stack has been selected. Per project planning rules, Section 8 is treated as the owner's latest decision.

## 4. Design Direction (CONFIRMED)
- **Style:** Fresh Botanical Premium (`reff/DESIGN (1).md`)
- **Core palette:** Forest Green `#254C2B`, Deep Forest `#193A22`, Leaf Green `#6F963C`, Fresh Lime `#B8D66B`, Warm Cream `#FAF8F1`, Soft White `#FFFFFF`, Pale Sage `#EEF2E5`, Soft Border `#E7E6DA`, Charcoal `#292D27`, Muted Text `#6C7167`, Citrus Orange `#F39A35` (+ additional flavour accents in `DESIGN (1).md` §2.2).
- **Typography (RECOMMENDED):** `DM Serif Display` for display headings, `Inter` for body and UI text.
- **Accessibility target:** WCAG 2.2 AA, reduced-motion support.
- **Brand asset:** `reff/Freshora Citrus Leaf Logo.png` (667,714 bytes).

## 5. Open Questions / To Be Confirmed
- **Repository & Environment:** `reff/` vs `ref/` folder name; missing reference screenshot (`736 × 1104 px` mentioned in `DESIGN (1).md`); JS vs TypeScript; monorepo vs separate `client/` & `server/` folders; Supabase project URL/keys; backend hosting platform (Vercel is unconfirmed for Express).
- **Catalogue:** Exact products, SKUs, bottle sizes, prices, ingredients, nutrition facts, shelf-life/freshness data, product photography.
- **Delivery:** Serviceable Udupi zones, home delivery vs pickup, delivery partner vs in-house, fees, free-delivery threshold, time slots, cut-off times.
- **Payments & GST:** Razorpay test/live accounts, enabled methods, COD availability, refund approval workflow, guest checkout vs account-only; GST registration status, GSTIN, HSN codes, tax rates, tax-inclusive vs exclusive pricing, invoice numbering.
- **Special features:** Subscription plans/frequency/recurring billing, Build Your Own Juice Box rules/pricing, Loyalty points earning/redemption/expiry.
- **Staff & Content:** Exact role permission matrix, staff onboarding/approval, PII visibility limits, delivery staff UI needs; business contact details, legal policies, email/SMS/newsletter providers, review moderation rules.
