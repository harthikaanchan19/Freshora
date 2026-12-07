import { AppError } from './errors.js';

export function assertDeleteAllConfirmed(req) {
  const token = String(req.body?.confirm || req.headers['x-confirm-delete'] || '').trim();
  if (token !== 'DELETE') {
    throw new AppError('Confirmation text "DELETE" is required to delete all records.', 400);
  }
}

/**
 * Deletes all rows from a Supabase table using a filter that matches every UUID row,
 * returning the number of deleted rows.
 */
export async function deleteAllFromTable(supabase, tableName, { ignoreMissingTable = false } = {}) {
  const { count, error } = await supabase
    .from(tableName)
    .delete({ count: 'exact' })
    .not('id', 'is', null);

  if (error) {
    if (ignoreMissingTable && (error.code === '42P01' || error.code === 'PGRST205')) {
      return 0;
    }
    throw new AppError(`Failed to clear ${tableName}: ${error.message}`, 500);
  }
  return count || 0;
}

export async function deleteOrderDependentRows(supabase) {
  await deleteAllFromTable(supabase, 'shipment_events', { ignoreMissingTable: true });
  await deleteAllFromTable(supabase, 'shipments', { ignoreMissingTable: true });
  await deleteAllFromTable(supabase, 'refund_records', { ignoreMissingTable: true });
  await deleteAllFromTable(supabase, 'invoices', { ignoreMissingTable: true });
  await deleteAllFromTable(supabase, 'payment_records');
  await deleteAllFromTable(supabase, 'order_status_history');
  await deleteAllFromTable(supabase, 'order_items');
  await supabase.from('customer_notifications').delete().not('order_id', 'is', null);
  return deleteAllFromTable(supabase, 'orders');
}
