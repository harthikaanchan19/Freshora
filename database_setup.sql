-- ============================================================================
-- FRESHORA — Consolidated Phase 1 Database Setup Script
-- ============================================================================
-- Project:      FRESHORA (Fresh Juice. Real Goodness.)
-- Target:       Supabase PostgreSQL (Fresh / Clean Project)
-- Scope:        Phase 1 Admin Panel & Core E-Commerce Schema Foundation
-- Safety Note:  Designed for a clean Supabase database. Before running on a
--               non-empty database, inspect existing tables and take a backup.
--               This script avoids destructive DROP statements.
-- Execution:    Run manually in Supabase SQL Editor. Do NOT commit secrets.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. EXTENSIONS AND PREREQUISITES
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 2. ENUMS AND LOOKUP TYPES
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE public.product_status AS ENUM ('draft', 'active', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.supplier_type AS ENUM (
    'fruits',
    'vegetables_herbs',
    'dairy_products',
    'sweeteners',
    'beverage_ingredients',
    'bottles',
    'bottle_caps_closures',
    'labels_seals',
    'packaging_materials',
    'processing_supplies',
    'ingredient',
    'bottle',
    'cap',
    'label',
    'packaging',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.stock_movement_reason AS ENUM (
    'initial_stock',
    'restock',
    'manual_adjustment',
    'damaged_expired',
    'order_reserved',
    'order_cancelled',
    'return_restocked'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.discount_type AS ENUM ('fixed', 'percentage');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM (
    'pending',
    'confirmed',
    'preparing',
    'packed',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'refunded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM (
    'pending',
    'authorized',
    'paid',
    'failed',
    'refunded',
    'partially_refunded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tax_supply_type AS ENUM ('intra_state', 'inter_state', 'exempt', 'unconfigured');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_severity AS ENUM ('info', 'warning', 'alert');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 3. CORE PROFILES AND ADMIN ROLE / PERMISSION TABLES
-- ============================================================================
-- Links authenticated Supabase Auth users (auth.users.id) to application roles.
-- Never store passwords here; Supabase Auth manages credentials.

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- e.g., 'super_admin', 'admin', future staff roles
  name TEXT NOT NULL,
  description TEXT,
  is_admin_panel_access BOOLEAN NOT NULL DEFAULT FALSE,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- e.g., 'products.write', 'orders.read'
  module TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id)
);

-- ============================================================================
-- 4. BRAND / STORE PROFILE (Single-Brand: FRESHORA)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.brand_profile (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name TEXT NOT NULL DEFAULT 'FRESHORA',
  tagline TEXT DEFAULT 'Fresh Juice. Real Goodness.',
  description TEXT,
  logo_bucket TEXT,
  logo_object_path TEXT,
  support_email TEXT,
  support_phone TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT DEFAULT 'Udupi',
  state TEXT DEFAULT 'Karnataka',
  country TEXT DEFAULT 'India',
  postal_code TEXT,
  website_url TEXT,
  instagram_url TEXT,
  facebook_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. CATEGORIES AND SUBCATEGORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_bucket TEXT,
  image_object_path TEXT,
  icon_name TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  seo_title TEXT,
  seo_description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_category_not_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

-- ============================================================================
-- 6. SUPPLIERS (Ingredients, Bottles, Caps, Labels, Packaging)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  supplier_type public.supplier_type NOT NULL DEFAULT 'ingredient',
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  gstin TEXT, -- Optional; store only when supplied
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. PRODUCTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT UNIQUE,
  short_description TEXT,
  full_description TEXT,
  flavour_color_hex TEXT, -- Descriptive visual accent only, not a purchasable variant
  status public.product_status NOT NULL DEFAULT 'draft',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  storage_instructions TEXT,
  shelf_life_info TEXT,
  freshness_info TEXT,
  nutrition_info JSONB, -- Verified nutrition facts only; null until supplied
  allergen_info TEXT,
  primary_supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  seo_title TEXT,
  seo_description TEXT,
  archived_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_categories (
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, category_id)
);

-- ============================================================================
-- 8. PRODUCT VARIANTS (Bottle Sizes, Pack Sizes, Recipe Variations)
-- ============================================================================
-- Single source of truth for sellable SKU, price, MRP, and stock.
CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_label TEXT NOT NULL, -- e.g., '250 ml Bottle', 'Pack of 6' (owner-configured)
  volume_ml INTEGER CHECK (volume_ml IS NULL OR volume_ml > 0),
  pack_quantity INTEGER NOT NULL DEFAULT 1 CHECK (pack_quantity > 0),
  sku TEXT NOT NULL UNIQUE,
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
  mrp NUMERIC(12, 2) CHECK (mrp IS NULL OR mrp >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reorder_threshold INTEGER NOT NULL DEFAULT 0 CHECK (reorder_threshold >= 0),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_selling_lte_mrp CHECK (mrp IS NULL OR selling_price <= mrp)
);

-- ============================================================================
-- 9. PRODUCT MEDIA REFERENCES (Supabase Storage Paths)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.product_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  bucket_name TEXT NOT NULL DEFAULT 'product-media',
  object_path TEXT NOT NULL,
  alt_text TEXT,
  mime_type TEXT,
  file_size_bytes INTEGER CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bucket_name, object_path)
);

-- ============================================================================
-- 10. INGREDIENTS AND PRODUCT-INGREDIENT RELATIONSHIPS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  allergen_flag BOOLEAN NOT NULL DEFAULT FALSE,
  allergen_note TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_ingredients (
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  percentage_or_note TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, ingredient_id)
);

-- ============================================================================
-- 11. PRICING AND PROMOTIONS (Scheduled / Variant-Level Price Rules)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.price_promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  discount_type public.discount_type NOT NULL,
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_promo_percentage CHECK (discount_type <> 'percentage' OR discount_value <= 100),
  CONSTRAINT chk_promo_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

-- ============================================================================
-- 12. INVENTORY AND STOCK MOVEMENT LEDGER
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity_delta INTEGER NOT NULL CHECK (quantity_delta <> 0),
  previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
  new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
  reason public.stock_movement_reason NOT NULL,
  reference_type TEXT, -- e.g., 'order', 'manual_adjustment'
  reference_id UUID,
  notes TEXT,
  performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 13. TAX / GST CONFIGURATION (Versioned, Configurable, No Hard-Coded Rates)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tax_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_name TEXT NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  is_gst_registered BOOLEAN NOT NULL DEFAULT FALSE,
  gstin TEXT, -- Null unless FRESHORA confirms registration & GSTIN
  hsn_code TEXT, -- Configurable per verified product/category guidance
  is_tax_inclusive BOOLEAN NOT NULL DEFAULT FALSE,
  gst_rate_percent NUMERIC(5, 2) CHECK (gst_rate_percent IS NULL OR (gst_rate_percent >= 0 AND gst_rate_percent <= 100)),
  cgst_rate_percent NUMERIC(5, 2) CHECK (cgst_rate_percent IS NULL OR (cgst_rate_percent >= 0 AND cgst_rate_percent <= 100)),
  sgst_rate_percent NUMERIC(5, 2) CHECK (sgst_rate_percent IS NULL OR (sgst_rate_percent >= 0 AND sgst_rate_percent <= 100)),
  igst_rate_percent NUMERIC(5, 2) CHECK (igst_rate_percent IS NULL OR (igst_rate_percent >= 0 AND igst_rate_percent <= 100)),
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_to TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 14. COUPONS AND PROMOTION CODES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type public.discount_type NOT NULL,
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value >= 0),
  min_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  max_discount_cap NUMERIC(12, 2) CHECK (max_discount_cap IS NULL OR max_discount_cap >= 0),
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit > 0),
  per_customer_limit INTEGER CHECK (per_customer_limit IS NULL OR per_customer_limit > 0),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  eligible_category_ids UUID[],
  eligible_product_ids UUID[],
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coupon_percentage CHECK (discount_type <> 'percentage' OR discount_value <= 100),
  CONSTRAINT chk_coupon_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

-- ============================================================================
-- 15. CUSTOMERS AND ADDRESSES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'inactive', 'blocked')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  label TEXT, -- e.g., 'Home', 'Office'
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 16. ORDERS AND ORDER ITEMS (With Deliberate Historical Snapshots)
-- ============================================================================
-- Orders preserve prices, discounts, tax breakdown, and delivery address
-- at purchase time so later catalogue/tax edits never alter historical records.
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
  order_status public.order_status NOT NULL DEFAULT 'pending',
  payment_status public.payment_status NOT NULL DEFAULT 'pending',
  currency TEXT NOT NULL DEFAULT 'INR',
  subtotal_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal_amount >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  coupon_code_snapshot TEXT,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  delivery_charge NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  tax_configuration_id UUID REFERENCES public.tax_configurations(id) ON DELETE RESTRICT,
  tax_snapshot JSONB, -- Full tax config & GSTIN/HSN snapshot at order/invoice time
  invoice_number TEXT UNIQUE,
  invoice_issued_at TIMESTAMPTZ,
  delivery_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  admin_notes TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  product_name_snapshot TEXT NOT NULL,
  variant_label_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  hsn_code_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_mrp_snapshot NUMERIC(12, 2) CHECK (unit_mrp_snapshot IS NULL OR unit_mrp_snapshot >= 0),
  unit_price_snapshot NUMERIC(12, 2) NOT NULL CHECK (unit_price_snapshot >= 0),
  discount_amount_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount_snapshot >= 0),
  tax_rate_snapshot NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (tax_rate_snapshot >= 0),
  tax_amount_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount_snapshot >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 17. ORDER STATUS HISTORY
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  previous_status public.order_status,
  new_status public.order_status NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 18. PAYMENT RECORD PLACEHOLDERS (No Razorpay Integration in Phase 1)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  gateway TEXT NOT NULL DEFAULT 'razorpay',
  gateway_order_id TEXT,
  gateway_payment_id TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status public.payment_status NOT NULL DEFAULT 'pending',
  method TEXT,
  metadata JSONB, -- Safe non-secret gateway metadata only
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 19. HOMEPAGE BANNERS AND CONTENT MANAGEMENT
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.homepage_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT,
  cta_label TEXT,
  cta_url TEXT,
  desktop_image_bucket TEXT,
  desktop_image_path TEXT,
  mobile_image_bucket TEXT,
  mobile_image_path TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_banner_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

-- ============================================================================
-- 20. SHIPPING CONFIGURATION (Admin Config Only — No Live Provider Yet)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_home_delivery_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_store_pickup_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  default_delivery_charge NUMERIC(12, 2) CHECK (default_delivery_charge IS NULL OR default_delivery_charge >= 0),
  free_delivery_threshold NUMERIC(12, 2) CHECK (free_delivery_threshold IS NULL OR free_delivery_threshold >= 0),
  delivery_time_slots JSONB DEFAULT '[]'::jsonb,
  delivery_notes TEXT,
  is_configured BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.serviceable_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_name TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Udupi',
  state TEXT NOT NULL DEFAULT 'Karnataka',
  delivery_charge_override NUMERIC(12, 2) CHECK (delivery_charge_override IS NULL OR delivery_charge_override >= 0),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (postal_code, area_name)
);

-- ============================================================================
-- 21. WEBSITE / BUSINESS SETTINGS (Typed Columns, No Secrets)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.business_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_display_name TEXT NOT NULL DEFAULT 'FRESHORA',
  currency_code TEXT NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  announcement_text TEXT,
  announcement_is_active BOOLEAN NOT NULL DEFAULT FALSE,
  invoice_prefix TEXT,
  invoice_legal_name TEXT,
  invoice_address TEXT,
  invoice_footer_note TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 22. ADMIN NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity public.notification_severity NOT NULL DEFAULT 'info',
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 23. AUDIT / ACTIVITY LOGS (Append-Only for Ordinary Admins)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL, -- e.g., 'product.create', 'stock.adjust', 'order.status_update'
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  request_id TEXT,
  summary TEXT,
  before_data JSONB, -- Safe fields only; never store secrets/PII dumps
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 24. TIMESTAMP, STOCK MOVEMENT, AND AUDIT HELPER FUNCTIONS & TRIGGERS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply updated_at triggers to mutable tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'roles', 'user_roles', 'brand_profile', 'categories',
    'suppliers', 'products', 'product_variants', 'product_media',
    'ingredients', 'price_promotions', 'tax_configurations', 'coupons',
    'customers', 'customer_addresses', 'orders', 'payment_records',
    'homepage_banners', 'shipping_settings', 'serviceable_zones',
    'business_settings'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;
       CREATE TRIGGER trg_%I_updated_at
       BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl, tbl, tbl
    );
  END LOOP;
END $$;

-- Prevent UPDATE or DELETE on audit_logs to enforce append-only integrity
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and cannot be modified or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- Atomic stock movement function (prevents negative stock & race conditions)
CREATE OR REPLACE FUNCTION public.record_stock_movement(
  p_variant_id UUID,
  p_quantity_delta INTEGER,
  p_reason public.stock_movement_reason,
  p_performed_by UUID DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev_qty INTEGER;
  v_new_qty INTEGER;
  v_movement public.stock_movements;
BEGIN
  IF p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'quantity_delta cannot be zero';
  END IF;

  SELECT stock_quantity INTO v_prev_qty
  FROM public.product_variants
  WHERE id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant % not found', p_variant_id;
  END IF;

  v_new_qty := v_prev_qty + p_quantity_delta;
  IF v_new_qty < 0 THEN
    RAISE EXCEPTION 'Insufficient stock for variant % (current: %, delta: %)', p_variant_id, v_prev_qty, p_quantity_delta;
  END IF;

  UPDATE public.product_variants
  SET stock_quantity = v_new_qty
  WHERE id = p_variant_id;

  INSERT INTO public.stock_movements (
    variant_id, quantity_delta, previous_quantity, new_quantity,
    reason, reference_type, reference_id, notes, performed_by
  )
  VALUES (
    p_variant_id, p_quantity_delta, v_prev_qty, v_new_qty,
    p_reason, p_reference_type, p_reference_id, p_notes, p_performed_by
  )
  RETURNING * INTO v_movement;

  RETURN v_movement;
END;
$$;

-- ============================================================================
-- 25. INDEXES AND ADDITIONAL CONSTRAINTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_active_order ON public.categories(is_active, display_order);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_stock ON public.product_variants(stock_quantity, reorder_threshold);
CREATE INDEX IF NOT EXISTS idx_product_media_product_id ON public.product_media(product_id, display_order);
CREATE INDEX IF NOT EXISTS idx_stock_movements_variant_created ON public.stock_movements(variant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coupons_active_dates ON public.coupons(is_active, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_customers_email ON public.customers(email);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status_placed ON public.orders(order_status, placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id ON public.order_status_history(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_records_order_id ON public.payment_records(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread ON public.admin_notifications(is_read, created_at DESC);

-- Ensure at most one active default variant per product
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_default_variant
  ON public.product_variants(product_id)
  WHERE is_default = TRUE;

-- ============================================================================
-- 26. ROW LEVEL SECURITY (RLS) HELPERS AND POLICIES
-- ============================================================================
-- Helper functions use SECURITY DEFINER to prevent circular RLS lookups.
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = p_user_id
      AND ur.is_active = TRUE
      AND p.is_active = TRUE
      AND r.is_admin_panel_access = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = p_user_id
      AND ur.is_active = TRUE
      AND p.is_active = TRUE
      AND r.code = 'super_admin'
  );
$$;

-- Enable RLS on all application tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.serviceable_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read own profile; admins can read all; no self-role elevation
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Admin-only full access policies for Phase 1 operational tables
DO $$
DECLARE
  admin_tbl TEXT;
BEGIN
  FOREACH admin_tbl IN ARRAY ARRAY[
    'roles', 'permissions', 'role_permissions', 'brand_profile',
    'categories', 'suppliers', 'products', 'product_categories',
    'product_variants', 'product_media', 'ingredients', 'product_ingredients',
    'price_promotions', 'stock_movements', 'tax_configurations', 'coupons',
    'customers', 'customer_addresses', 'orders', 'order_items',
    'order_status_history', 'payment_records', 'homepage_banners',
    'shipping_settings', 'serviceable_zones', 'business_settings',
    'admin_notifications'
  ]
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I_admin_all ON public.%I;
       CREATE POLICY %I_admin_all ON public.%I
       FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());',
      admin_tbl, admin_tbl, admin_tbl, admin_tbl
    );
  END LOOP;
END $$;

-- user_roles: only super_admin may assign/modify roles; admins may read
DROP POLICY IF EXISTS user_roles_admin_select ON public.user_roles;
CREATE POLICY user_roles_admin_select ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS user_roles_super_admin_write ON public.user_roles;
CREATE POLICY user_roles_super_admin_write ON public.user_roles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- audit_logs: admins can read and insert; nobody can update/delete (enforced by trigger too)
DROP POLICY IF EXISTS audit_logs_admin_select ON public.audit_logs;
CREATE POLICY audit_logs_admin_select ON public.audit_logs
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS audit_logs_admin_insert ON public.audit_logs;
CREATE POLICY audit_logs_admin_insert ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_admin());

-- Explicit least-privilege schema & table grants for PostgREST.
-- RLS remains enabled on all tables; anon has no public table grants.
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles, public.roles TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID), public.is_super_admin(UUID) TO authenticated;

-- ============================================================================
-- 27. SUPABASE STORAGE BUCKET AND OBJECT POLICIES
-- ============================================================================
-- Note: If bucket creation via SQL is restricted in your project, create
-- 'product-media' manually in Supabase Dashboard > Storage (Public bucket).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-media',
  'product-media',
  TRUE,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS product_media_public_read ON storage.objects;
CREATE POLICY product_media_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'product-media');

DROP POLICY IF EXISTS product_media_admin_insert ON storage.objects;
CREATE POLICY product_media_admin_insert ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-media' AND public.is_admin());

DROP POLICY IF EXISTS product_media_admin_update ON storage.objects;
CREATE POLICY product_media_admin_update ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-media' AND public.is_admin());

DROP POLICY IF EXISTS product_media_admin_delete ON storage.objects;
CREATE POLICY product_media_admin_delete ON storage.objects
  FOR DELETE USING (bucket_id = 'product-media' AND public.is_admin());

-- ============================================================================
-- 28. ESSENTIAL INITIAL CONFIGURATION & REFERENCE SEED RECORDS
-- ============================================================================
-- System Roles (Super Admin + future staff roles defined in PROJECT_OVERVIEW)
INSERT INTO public.roles (code, name, description, is_admin_panel_access, is_system)
VALUES
  ('super_admin', 'Super Admin', 'Full administrative control over FRESHORA', TRUE, TRUE),
  ('admin', 'Administrator', 'General admin panel access', TRUE, TRUE),
  ('order_staff', 'Order Management Staff', 'Future Phase: order fulfilment access', FALSE, TRUE),
  ('inventory_staff', 'Inventory Staff', 'Future Phase: stock management access', FALSE, TRUE),
  ('delivery_staff', 'Delivery Staff', 'Future Phase: delivery status access', FALSE, TRUE),
  ('support_staff', 'Customer Support Staff', 'Future Phase: customer support access', FALSE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Single FRESHORA Brand Profile (initial configuration; contact details To Be Confirmed)
INSERT INTO public.brand_profile (brand_name, tagline, city, state, country)
SELECT 'FRESHORA', 'Fresh Juice. Real Goodness.', 'Udupi', 'Karnataka', 'India'
WHERE NOT EXISTS (SELECT 1 FROM public.brand_profile);

-- Default Business Settings (unconfirmed legal/invoice details left NULL)
INSERT INTO public.business_settings (store_display_name, currency_code, timezone)
SELECT 'FRESHORA', 'INR', 'Asia/Kolkata'
WHERE NOT EXISTS (SELECT 1 FROM public.business_settings);

-- Default Shipping Settings (disabled & unconfigured until owner supplies rules)
INSERT INTO public.shipping_settings (is_home_delivery_enabled, is_store_pickup_enabled, is_configured)
SELECT FALSE, FALSE, FALSE
WHERE NOT EXISTS (SELECT 1 FROM public.shipping_settings);

-- Default Tax Configuration (unregistered / unconfigured until owner confirms GST)
INSERT INTO public.tax_configurations (config_name, version_number, is_gst_registered, is_tax_inclusive, is_active, notes)
SELECT 'Initial Unconfigured Tax Profile', 1, FALSE, FALSE, FALSE, 'To Be Confirmed: update with verified GST status, HSN, and rates.'
WHERE NOT EXISTS (SELECT 1 FROM public.tax_configurations);

-- Submitted 8 Product Categories from PROJECT_OVERVIEW (reference seed data)
INSERT INTO public.categories (name, slug, display_order, is_active)
VALUES
  ('Fruit Juices', 'fruit-juices', 1, TRUE),
  ('Green Juices', 'green-juices', 2, TRUE),
  ('Berry Juices', 'berry-juices', 3, TRUE),
  ('Cold-Pressed Juices', 'cold-pressed-juices', 4, TRUE),
  ('Smoothies', 'smoothies', 5, TRUE),
  ('Detox Drinks', 'detox-drinks', 6, TRUE),
  ('Energy Drinks', 'energy-drinks', 7, TRUE),
  ('Juice Combo Packs', 'juice-combo-packs', 8, TRUE)
ON CONFLICT (slug) DO NOTHING;

COMMIT;

-- ============================================================================
-- 29. VERIFICATION QUERIES (Run after execution to confirm setup)
-- ============================================================================
-- 1. List all public tables created:
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. Verify RLS is enabled on all public tables:
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 3. Verify seeded roles and categories:
SELECT code, name, is_admin_panel_access FROM public.roles ORDER BY code;
SELECT name, slug, display_order FROM public.categories ORDER BY display_order;

-- 4. Verify storage bucket:
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'product-media';
