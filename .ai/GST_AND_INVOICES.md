# FRESHORA — GST & Invoice Management

**Last updated:** 2026-12-07

## Configurable GST Engine (`client/server/src/utils/gst.js`)
- **No hard-coded rates or assumptions:** Taxes are only applied when `is_gst_registered` is enabled (`business_settings.is_gst_registered` or active `tax_configurations.is_gst_registered`) and a positive rate is configured.
- **Per-product & global fallback:** Supports product-level `hsn_code`, `gst_rate_percent`, and `is_tax_inclusive`, falling back to the active `tax_configurations` record.
- **Discount & Shipping:** Coupon discounts are allocated proportionally across items before tax calculation. Shipping tax is applied only if `business_settings.shipping_is_taxable` is `true`.
- **Intra-state vs. Inter-state:** Compares `business_settings.registered_state` against `delivery_address.state`:
  - Same state → `intra_state` (splits GST 50/50 into `cgst_amount` + `sgst_amount`).
  - Different state → `inter_state` (`igst_amount`).

## GST Assumptions Requiring Tax Professional Confirmation
- Confirm whether FRESHORA is GST-registered and supply verified `GSTIN`, legal business name, registered address, and registered state in Admin → Website & Business Settings.
- Confirm exact HSN codes and GST rates for each juice/smoothie/combo category and whether prices are GST-inclusive or GST-exclusive.
- Confirm whether delivery charges are taxable.

## Invoices (`client/server/src/utils/invoice.js`, `client/src/components/InvoiceModal.jsx`)
- Automatically generated once (`ensureOrderInvoice`) upon payment verification.
- Persists immutable historical snapshots in `public.invoices`.
- Issues `tax_invoice` only when `is_gst_registered = true`; otherwise issues `bill_of_supply` (`Bill of Supply / Order Invoice`).
- Accessible from Customer Order Details (`GET /api/customer/orders/:id/invoice`) and Admin Orders/Payments (`GET /api/orders/:id/invoice`) with Print / Save PDF support.
