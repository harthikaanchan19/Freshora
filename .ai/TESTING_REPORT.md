# FRESHORA — Step 8 Testing Report

**Last updated:** 2026-12-07

## Automated Verification Run
- `npm --prefix client run build` — Frontend production Vite bundle build.
- `npm --prefix client/server run check` — Express backend syntax check.
- Unit & integration checks (local Node runner):
  - GST calculation (`calculateOrderTax`): unregistered `₹0` GST, intra-state CGST+SGST split, inter-state IGST, tax-inclusive back-calculation, proportional coupon discount.
  - Razorpay HMAC signature verification (`verifyRazorpaySignature`, `verifyRazorpayWebhookSignature`) with valid & tampered payloads.
  - Backend `/api/checkout/preview`, `/api/payments` auth guard (`401` without token), `/api/checkout/webhook` invalid signature rejection.

## Manual Razorpay Test Mode Checklist (Required Before Live Mode)
1. Apply `migrations/003_payments_gst_invoices.sql` in Supabase SQL Editor.
2. Add Razorpay Test Mode credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) to `client/.env` and Vercel Backend Env Vars.
3. Run Test Mode scenarios: UPI success, Card success, failed payment, cancelled checkout, duplicate/delayed webhook, full & partial refund, invoice print/PDF, and email delivery.
