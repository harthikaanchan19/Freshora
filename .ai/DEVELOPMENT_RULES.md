# FRESHORA — Development Rules

**Last updated:** 2026-12-03 21:40 IST

## 1. Stack & Architecture Integrity
- Preserve React + Vite + Tailwind CSS, Node.js + Express.js, Supabase, and Razorpay.
- Express.js is the trusted server boundary for auth/RBAC, pricing, discounts, tax, stock, Razorpay order creation/verification, webhooks, and audit logs.
- Never expose Supabase service-role keys or Razorpay secrets in Vite/browser code.

## 2. Requirement & Data Integrity
- Label assumptions clearly: `CONFIRMED`, `PROPOSED`, `TO BE CONFIRMED`.
- Never invent product names, prices, bottle sizes, ingredients, nutrition facts, freshness claims, GST rates/GSTIN/HSN, delivery zones/fees, subscription rules, loyalty rules, or reviews.
- Use clearly labelled development seed data only in non-production environments.

## 3. Security & Payment Rules
- Enforce RBAC on every protected Express route (not just in React UI).
- Verify Razorpay payment signatures and webhook signatures on the backend; handle webhooks idempotently.
- Never mark an order paid from a frontend redirect alone.

## 4. `.ai/` Memory & Session Discipline
- Update `.ai/CURRENT_STATE.md`, `.ai/PROGRESS.md`, `.ai/TASKS.md`, `.ai/DEVELOPMENT_LOG.md`, and affected docs whenever work completes, files change, schemas change, decisions are made, or tests run.
- Never store secrets, tokens, or PII in `.ai/`.
- Never claim a test passed or deployment succeeded without running and observing it.
