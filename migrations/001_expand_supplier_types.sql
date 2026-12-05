-- ============================================================================
-- Migration 001: Expand public.supplier_type enum for FRESHORA Suppliers
-- Safe to run multiple times (uses IF NOT EXISTS).
-- ============================================================================

ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'fruits';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'vegetables_herbs';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'dairy_products';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'sweeteners';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'beverage_ingredients';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'bottles';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'bottle_caps_closures';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'labels_seals';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'packaging_materials';
ALTER TYPE public.supplier_type ADD VALUE IF NOT EXISTS 'processing_supplies';
