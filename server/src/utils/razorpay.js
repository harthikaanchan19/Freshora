import crypto from 'crypto';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

function assertRazorpayConfigured() {
  if (!env.isRazorpayConfigured) {
    throw new AppError(
      'Razorpay payment gateway is not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.',
      503
    );
  }
}

function getAuthHeader() {
  assertRazorpayConfigured();
  const token = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  return `Basic ${token}`;
}

async function razorpayRequest(path, options = {}) {
  const res = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.description || data?.error?.reason || 'Razorpay API request failed';
    throw new AppError(msg, res.status >= 400 && res.status < 500 ? res.status : 502);
  }
  return data;
}

export async function createRazorpayOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
  return razorpayRequest('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: Math.round(amountPaise),
      currency,
      receipt,
      payment_capture: 1,
      notes,
    }),
  });
}

export async function fetchRazorpayPayment(paymentId) {
  if (!paymentId) throw new AppError('Razorpay payment ID is required', 400);
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
  });
}

export async function refundRazorpayPayment(paymentId, { amountPaise, notes = {} } = {}) {
  if (!paymentId) throw new AppError('Razorpay payment ID is required for refund', 400);
  const body = { notes };
  if (amountPaise !== undefined && amountPaise !== null) {
    body.amount = Math.round(amountPaise);
  }
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function verifyRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  assertRazorpayConfigured();
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.razorpayKeySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(razorpaySignature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature({ rawBody, signature }) {
  if (!env.razorpayWebhookSecret || !signature || !rawBody) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.razorpayWebhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
