# FRESHORA — Database Changes (Step 8)

**Migration file:** `migrations/003_payments_gst_invoices.sql` (ready for review in Supabase SQL Editor)

## Summary of Changes
1. **`public.payment_status` enum:** Added `'cancelled'` value (`ADD VALUE IF NOT EXISTS`).
2. **`public.products`:** Added optional per-product `hsn_code`, `gst_rate_percent`, `is_tax_inclusive`.
3. **`public.business_settings`:** Added `is_gst_registered`, `gstin`, `registered_state`, `support_email`, `support_phone`, `shipping_is_taxable`.
4. **`public.razorpay_webhook_events`:** Stores incoming Razorpay webhook `event_id` (UNIQUE), `event_type`, `razorpay_order_id`, `razorpay_payment_id`, `razorpay_refund_id`, `status`, `error_message`, `payload`, `processed_at`.
5. **`public.refund_records`:** Tracks full/partial refunds linked to `orders` and `payment_records`, with `razorpay_refund_id` (UNIQUE), `amount`, `status`, `reason`, `initiated_by`.
6. **`public.invoices`:** Stores immutable invoice snapshots (`order_id` UNIQUE, `invoice_number` UNIQUE, `invoice_type`, seller/customer/address/items/tax snapshots, totals, payment info).
7. **RLS & Grants:** RLS enabled on all new tables; customers can `SELECT` their own `invoices` and `refund_records`; privileged writes remain on `service_role` only.
