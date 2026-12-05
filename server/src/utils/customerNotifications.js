import { getSupabaseAdmin } from '../config/supabase.js';

export async function createCustomerNotification({
  customerId,
  orderId = null,
  title,
  message,
  type = 'info',
}) {
  if (!customerId || !title || !message) return;
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('customer_notifications').insert({
      customer_id: customerId,
      order_id: orderId,
      title,
      message,
      type,
    });
  } catch {
    // Notification persistence should not break core transactional flows
  }
}
