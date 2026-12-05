# FRESHORA — Database Schema

**Last updated:** 2026-12-03 21:50 IST  
**Source of truth:** [`database_setup.sql`](file:///h:/FRESHORA/database_setup.sql)  
**Execution status:** Tables exist in Supabase (`42501: permission denied` on `service_role` until owner runs the `GRANT` statements added to `database_setup.sql` & [`SUPABASE_SETUP_GUIDE.md`](file:///h:/FRESHORA/SUPABASE_SETUP_GUIDE.md)).

## 1. Schema Overview (30 Tables, 8 Enums)
- **Identity & RBAC:** `profiles` (1:1 `auth.users`), `roles`, `permissions`, `role_permissions`, `user_roles` (with `assigned_by`, `is_active`).
- **Brand & Settings:** `brand_profile` (single-brand FRESHORA), `business_settings` (typed config, no secrets), `shipping_settings`, `serviceable_zones`.
- **Catalogue:** `categories` (self-referencing `parent_id`), `suppliers` (`ingredient|bottle|cap|label|packaging|other`), `products` (`draft|active|archived`), `product_categories`, `product_variants` (single source of truth for sellable SKU, `selling_price`, `mrp`, `stock_quantity`, `reorder_threshold`), `product_media` (Storage bucket + object path), `ingredients`, `product_ingredients`, `price_promotions`.
- **Inventory Ledger:** `stock_movements` (append-only movement history updated atomically via `record_stock_movement()` with `FOR UPDATE` row lock and `stock_quantity >= 0` check).
- **Tax & Coupons:** `tax_configurations` (versioned, `is_gst_registered = FALSE` default, no hard-coded GST rates/GSTIN/HSN), `coupons`.
- **Customers & Orders (Historical Snapshots):** `customers`, `customer_addresses`, `orders` (snapshots `delivery_address_snapshot`, `customer_snapshot`, `tax_snapshot`, `coupon_code_snapshot`, `invoice_number`), `order_items` (snapshots `product_name_snapshot`, `variant_label_snapshot`, `sku_snapshot`, `hsn_code_snapshot`, `unit_price_snapshot`, `unit_mrp_snapshot`, `discount_amount_snapshot`, `tax_rate_snapshot`, `tax_amount_snapshot`, `line_total`), `order_status_history`, `payment_records` (placeholder only; no Razorpay integration in Phase 1).
- **Content & Operations:** `homepage_banners`, `admin_notifications`, `audit_logs` (append-only; `UPDATE`/`DELETE` blocked by `prevent_audit_log_mutation()` trigger).

## 2. Key Integrity & Security Rules
- **Money:** `NUMERIC(12, 2)` with `CHECK (... >= 0)`; `selling_price <= mrp` when `mrp` is set.
- **Historical preservation:** `ON DELETE RESTRICT` on `orders.customer_id`, `orders.tax_configuration_id`, `order_items.product_id`, `order_items.variant_id`, `payment_records.order_id`, and `stock_movements.variant_id`.
- **RLS:** Enabled on all 30 tables. `is_admin()` and `is_super_admin()` are `SECURITY DEFINER` (`SET search_path = public`) to avoid circular RLS lookups. Only `super_admin` can write `user_roles`.
- **Storage:** `product-media` bucket (5 MB limit, `image/jpeg`, `image/png`, `image/webp`); public read, admin-only write/update/delete.
