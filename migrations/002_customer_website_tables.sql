-- ============================================================================
-- Migration 002: Phase 2 Customer Website Tables, Order RPC & Grants
-- Safe to run on top of database_setup.sql (uses IF NOT EXISTS).
-- ============================================================================

-- 1. Ensure service_role & authenticated have required privileges on Phase 1 tables
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- 2. Customer Wishlists
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlists_customer_id ON public.wishlists(customer_id);

-- 3. Product Reviews (Moderated, Verified-Purchase Aware)
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  comment TEXT,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_status
  ON public.product_reviews(product_id, moderation_status, created_at DESC);

DROP TRIGGER IF EXISTS trg_product_reviews_updated_at ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_updated_at
BEFORE UPDATE ON public.product_reviews
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Newsletter Subscribers
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  is_subscribed BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_newsletter_subscribers_updated_at ON public.newsletter_subscribers;
CREATE TRIGGER trg_newsletter_subscribers_updated_at
BEFORE UPDATE ON public.newsletter_subscribers
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Enable RLS & Customer Ownership Policies
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Customers can read/update own customer row
DROP POLICY IF EXISTS customers_own_select ON public.customers;
CREATE POLICY customers_own_select ON public.customers
  FOR SELECT USING (auth.uid() = auth_user_id OR public.is_admin());

DROP POLICY IF EXISTS customers_own_update ON public.customers;
CREATE POLICY customers_own_update ON public.customers
  FOR UPDATE USING (auth.uid() = auth_user_id) WITH CHECK (auth.uid() = auth_user_id);

-- Customers can manage own addresses
DROP POLICY IF EXISTS customer_addresses_own_all ON public.customer_addresses;
CREATE POLICY customer_addresses_own_all ON public.customer_addresses
  FOR ALL USING (
    customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
    OR public.is_admin()
  )
  WITH CHECK (
    customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
    OR public.is_admin()
  );

-- Customers can manage own wishlists
DROP POLICY IF EXISTS wishlists_own_all ON public.wishlists;
CREATE POLICY wishlists_own_all ON public.wishlists
  FOR ALL USING (
    customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
    OR public.is_admin()
  )
  WITH CHECK (
    customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
    OR public.is_admin()
  );

-- Approved reviews are readable; customers can create/read their own
DROP POLICY IF EXISTS product_reviews_public_approved ON public.product_reviews;
CREATE POLICY product_reviews_public_approved ON public.product_reviews
  FOR SELECT USING (
    moderation_status = 'approved'
    OR customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS product_reviews_customer_insert ON public.product_reviews;
CREATE POLICY product_reviews_customer_insert ON public.product_reviews
  FOR INSERT WITH CHECK (
    customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
  );

DROP POLICY IF EXISTS product_reviews_admin_all ON public.product_reviews;
CREATE POLICY product_reviews_admin_all ON public.product_reviews
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS newsletter_subscribers_admin_all ON public.newsletter_subscribers;
CREATE POLICY newsletter_subscribers_admin_all ON public.newsletter_subscribers
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Customers can read own orders & order_items & status history
DROP POLICY IF EXISTS orders_customer_select ON public.orders;
CREATE POLICY orders_customer_select ON public.orders
  FOR SELECT USING (
    customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS order_items_customer_select ON public.order_items;
CREATE POLICY order_items_customer_select ON public.order_items
  FOR SELECT USING (
    order_id IN (
      SELECT o.id FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE c.auth_user_id = auth.uid()
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS order_status_history_customer_select ON public.order_status_history;
CREATE POLICY order_status_history_customer_select ON public.order_status_history
  FOR SELECT USING (
    order_id IN (
      SELECT o.id FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE c.auth_user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- Grants for new tables to service_role and authenticated
GRANT ALL ON public.wishlists, public.product_reviews, public.newsletter_subscribers TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wishlists, public.customer_addresses TO authenticated;
GRANT SELECT, INSERT ON public.product_reviews TO authenticated;
GRANT SELECT, UPDATE ON public.customers TO authenticated;
GRANT SELECT ON public.orders, public.order_items, public.order_status_history TO authenticated;
