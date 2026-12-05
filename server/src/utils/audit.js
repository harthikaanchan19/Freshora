import { getSupabaseAdmin } from '../config/supabase.js';

export async function recordAuditLog({
  actorUserId = null,
  actorEmail = null,
  action,
  entityType,
  entityId = null,
  requestId = null,
  summary = null,
  beforeData = null,
  afterData = null,
}) {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('audit_logs').insert({
      actor_user_id: actorUserId,
      actor_email: actorEmail,
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      request_id: requestId,
      summary,
      before_data: beforeData,
      after_data: afterData,
    });
  } catch (err) {
    // Audit logging must not crash a primary request, but log safely without secrets
    console.error('[AuditLog] Failed to record audit event:', err.message);
  }
}

export async function createAdminNotification({
  title,
  message,
  severity = 'info',
  entityType = null,
  entityId = null,
}) {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('admin_notifications').insert({
      title,
      message,
      severity,
      entity_type: entityType,
      entity_id: entityId,
    });
  } catch (err) {
    console.error('[Notification] Failed to create admin notification:', err.message);
  }
}
