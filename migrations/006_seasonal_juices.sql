-- ============================================================================
-- FRESHORA Migration 006: Seasonal Juice Category & Availability Dates
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS season_start_date DATE,
  ADD COLUMN IF NOT EXISTS season_end_date DATE;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_season_dates;

ALTER TABLE public.products
  ADD CONSTRAINT chk_products_season_dates
  CHECK (
    season_end_date IS NULL
    OR season_start_date IS NULL
    OR season_end_date >= season_start_date
  );

INSERT INTO public.categories (name, slug, description, is_active, display_order)
VALUES (
  'Seasonal Juice',
  'seasonal-juice',
  'Limited-harvest seasonal juices crafted fresh while in season.',
  TRUE,
  8
)
ON CONFLICT (slug) DO UPDATE
SET is_active = TRUE;
