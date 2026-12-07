# FRESHORA — Razorpay Payment Gateway Architecture

**Last updated:** 2026-12-07

## Overview
- **Currency:** INR
- **Gateway:** Razorpay (Test Mode until live business/GST details & test scenarios are verified)
- **Order Creation:** Server-side only (`POST /api/checkout/place-order`) via `createRazorpayOrder()` in `client/server/src/utils/razorpay.js`.
- **Verification:** Server-side HMAC SHA-256 verification (`POST /api/checkout/verify-payment`) + Razorpay Payment fetch (`fetchRazorpayPayment`) + amount/currency/ownership validation before marking `payment_status = 'paid'` and `order_status = 'confirmed'`.

## Backend Endpoints
- `POST /api/checkout/preview` — Calculates cart totals, coupon discount, delivery charge, and GST breakdown.
- `POST /api/checkout/place-order` — Atomically reserves stock, creates internal order + `payment_records`, and creates a Razorpay Order (`awaiting_payment`).
- `POST /api/checkout/verify-payment` — Verifies Razorpay signature & captured payment, finalizes order, generates invoice, and sends order confirmation email.
- `POST /api/checkout/payment-failed` — Marks failed payment and releases reserved stock idempotently.
- `POST /api/checkout/webhook` — Raw-body HMAC verification (`x-razorpay-signature`), deduplicated via `razorpay_webhook_events.event_id`, handling `payment.captured`, `order.paid`, `payment.failed`, `refund.created`, `refund.processed`, `refund.failed`.
- `GET /api/payments`, `GET /api/payments/refunds`, `GET /api/payments/webhooks`, `POST /api/payments/orders/:orderId/refund` — Admin payment, webhook, and full/partial refund management.

## Security Rules
- `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` are strictly backend-only env vars (never `VITE_`).
- Client-submitted prices, discounts, tax amounts, and totals are never trusted; all totals are recomputed on the backend.
