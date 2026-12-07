-- ============================================================================
-- FRESHORA Migration 005: Per-Order-Item 5-Star Ratings & Reviews
-- Extends existing public.product_reviews without breaking existing reviews.
-- ============================================================================

ALTER TABLE public.product_reviews
  ADD COLUMN IF NOT EXISTS order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL;

-- Allow a customer to review each purchased order item separately while preventing duplicates per item
ALTER TABLE public.product_reviews
  DROP CONSTRAINT IF EXISTS product_reviews_customer_id_product_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_reviews_customer_order_item
  ON public.product_reviews (customer_id, order_item_id)
  WHERE order_item_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_product_reviews_customer_id
  ON public.product_reviews (customer_id, created_at DESC);

-- Ensure RLS allows customers to read/insert/update only their own reviews
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read approved reviews" ON public.product_reviews;
CREATE POLICY "Public can read approved reviews"
  ON public.product_reviews
  FOR SELECT
  USING (moderation_status = 'approved');

DROP POLICY IF EXISTS "Customers can read own reviews" ON public.product_reviews;
CREATE POLICY "Customers can read own reviews"
  ON public.product_reviews
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = product_reviews.customer_id AND c.auth_user_id = auth.uid()
    )
  );

GRANT ALL ON public.product_reviews TO service_role;
GRANT SELECT ON public.product_reviews TO anon, authenticated;
