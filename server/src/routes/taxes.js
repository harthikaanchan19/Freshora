import { Router } from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler, assertSupabaseOk } from '../utils/errors.js';
import { recordAuditLog } from '../utils/audit.js';

const router = Router();
router.use(requireAdmin);

const toNullablePercent = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const configurations = assertSupabaseOk(
      await supabase
        .from('tax_configurations')
        .select('*')
        .order('version_number', { ascending: false })
        .order('created_at', { ascending: false }),
      'Failed to fetch tax configurations'
    );
    res.json({ configurations });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      config_name,
      is_gst_registered = false,
      gstin,
      hsn_code,
      is_tax_inclusive = false,
      gst_rate_percent,
      cgst_rate_percent,
      sgst_rate_percent,
      igst_rate_percent,
      effective_from,
      effective_to,
      is_active = false,
      notes,
    } = req.body;

    if (!config_name?.trim()) throw new AppError('Configuration name is required', 400);

    const supabase = getSupabaseAdmin();
    const latestRes = await supabase
      .from('tax_configurations')
      .select('version_number')
      .order('version_number', { ascending: false })
      .limit(1);
    const latest = assertSupabaseOk(latestRes);
    const nextVersion = (latest[0]?.version_number || 0) + 1;

    if (is_active) {
      await supabase.from('tax_configurations').update({ is_active: false }).eq('is_active', true);
    }

    const configuration = assertSupabaseOk(
      await supabase
        .from('tax_configurations')
        .insert({
          config_name: config_name.trim(),
          version_number: nextVersion,
          is_gst_registered: Boolean(is_gst_registered),
          gstin: gstin?.trim() || null,
          hsn_code: hsn_code?.trim() || null,
          is_tax_inclusive: Boolean(is_tax_inclusive),
          gst_rate_percent: toNullablePercent(gst_rate_percent),
          cgst_rate_percent: toNullablePercent(cgst_rate_percent),
          sgst_rate_percent: toNullablePercent(sgst_rate_percent),
          igst_rate_percent: toNullablePercent(igst_rate_percent),
          effective_from: effective_from || new Date().toISOString(),
          effective_to: effective_to || null,
          is_active: Boolean(is_active),
          notes: notes || null,
          created_by: req.admin.id,
        })
        .select()
        .single(),
      'Failed to create tax configuration'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'tax_config.create',
      entityType: 'tax_configurations',
      entityId: configuration.id,
      summary: `Created tax configuration v${configuration.version_number}: ${configuration.config_name}`,
      afterData: configuration,
    });

    res.status(201).json({ configuration });
  })
);

router.patch(
  '/:id/activate',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const supabase = getSupabaseAdmin();
    await supabase.from('tax_configurations').update({ is_active: false }).eq('is_active', true);
    const configuration = assertSupabaseOk(
      await supabase.from('tax_configurations').update({ is_active: true }).eq('id', id).select().single(),
      'Failed to activate tax configuration'
    );

    await recordAuditLog({
      actorUserId: req.admin.id,
      actorEmail: req.admin.email,
      action: 'tax_config.activate',
      entityType: 'tax_configurations',
      entityId: id,
      summary: `Activated tax configuration ${configuration.config_name}`,
    });

    res.json({ configuration });
  })
);

export default router;
