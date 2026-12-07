import { env } from '../config/env.js';

/**
 * Sends a transactional email via Resend HTTP API when configured.
 * Never throws or blocks checkout/refund flows if email credentials are absent.
 */
export async function sendTransactionalEmail({ to, subject, html }) {
  if (!to || !env.resendApiKey || !env.emailFrom) {
    return { sent: false, reason: 'email_provider_not_configured' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn('Transactional email failed:', res.status, text.slice(0, 200));
      return { sent: false, reason: `http_${res.status}` };
    }

    const data = await res.json().catch(() => ({}));
    return { sent: true, id: data?.id || null };
  } catch (err) {
    console.warn('Transactional email error:', err.message);
    return { sent: false, reason: err.message };
  }
}

export function buildOrderConfirmationEmail({ order, invoice }) {
  const customerName = order.customer_snapshot?.full_name || 'Customer';
  const total = Number(order.grand_total || 0).toFixed(2);
  const invLine = invoice?.invoice_number ? `<p><strong>Invoice Number:</strong> ${invoice.invoice_number}</p>` : '';
  return {
    subject: `FRESHORA Order Confirmed — ${order.order_number}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#193A22;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E7E6DA;border-radius:12px;">
        <h2 style="margin:0 0 8px;">Thank you, ${customerName}!</h2>
        <p style="margin:0 0 16px;color:#555;">Your FRESHORA order has been confirmed and payment has been verified.</p>
        <p><strong>Order Number:</strong> ${order.order_number}</p>
        ${invLine}
        <p><strong>Amount Paid:</strong> ₹${total}</p>
        <p style="margin-top:20px;font-size:12px;color:#6C7167;">FRESHORA — Fresh Juice. Real Goodness.</p>
      </div>
    `,
  };
}

export function buildRefundConfirmationEmail({ order, refund }) {
  const customerName = order.customer_snapshot?.full_name || 'Customer';
  const amount = Number(refund.amount || 0).toFixed(2);
  return {
    subject: `FRESHORA Refund Initiated — ${order.order_number}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#193A22;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E7E6DA;border-radius:12px;">
        <h2 style="margin:0 0 8px;">Refund Update for ${customerName}</h2>
        <p style="margin:0 0 16px;color:#555;">A refund has been initiated for your FRESHORA order.</p>
        <p><strong>Order Number:</strong> ${order.order_number}</p>
        <p><strong>Refund Amount:</strong> ₹${amount}</p>
        ${refund.razorpay_refund_id ? `<p><strong>Razorpay Refund ID:</strong> ${refund.razorpay_refund_id}</p>` : ''}
        <p style="margin-top:20px;font-size:12px;color:#6C7167;">FRESHORA — Fresh Juice. Real Goodness.</p>
      </div>
    `,
  };
}
