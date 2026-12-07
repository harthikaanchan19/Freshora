function toIstDateString(dateInput) {
  const dt = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

function addDaysToIsoDate(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Computes the estimated delivery date range (YYYY-MM-DD in IST) strictly from
 * configured `shipping_settings` and `serviceable_zones` rules.
 * Returns { estimated_delivery_start: null, estimated_delivery_end: null }
 * when delivery rules or lead times are not configured (never invents a fake date).
 */
export async function computeEstimatedDeliveryWindow(supabase, { address = null, baseDate = null } = {}) {
  const { data: shipCfg } = await supabase
    .from('shipping_settings')
    .select('is_configured, estimated_delivery_min_days, estimated_delivery_max_days')
    .limit(1)
    .maybeSingle();

  if (!shipCfg?.is_configured) {
    return { estimated_delivery_start: null, estimated_delivery_end: null };
  }

  let minDays =
    shipCfg.estimated_delivery_min_days !== null && shipCfg.estimated_delivery_min_days !== undefined
      ? Number(shipCfg.estimated_delivery_min_days)
      : null;
  let maxDays =
    shipCfg.estimated_delivery_max_days !== null && shipCfg.estimated_delivery_max_days !== undefined
      ? Number(shipCfg.estimated_delivery_max_days)
      : minDays;

  if (address) {
    const addrPin = String(address.postal_code || '').trim();
    const addrCity = String(address.city || '').trim().toLowerCase();
    const { data: zones } = await supabase
      .from('serviceable_zones')
      .select('postal_code, city, estimated_delivery_days_override')
      .eq('is_active', true);

    const matchedZone = (zones || []).find(
      (z) =>
        (z.postal_code && String(z.postal_code).trim() === addrPin) ||
        (z.city && String(z.city).trim().toLowerCase() === addrCity)
    );

    if (
      matchedZone &&
      matchedZone.estimated_delivery_days_override !== null &&
      matchedZone.estimated_delivery_days_override !== undefined
    ) {
      minDays = Number(matchedZone.estimated_delivery_days_override);
      maxDays = minDays;
    }
  }

  if (minDays === null || !Number.isFinite(minDays) || minDays < 0) {
    return { estimated_delivery_start: null, estimated_delivery_end: null };
  }
  if (maxDays === null || !Number.isFinite(maxDays) || maxDays < minDays) {
    maxDays = minDays;
  }

  const baseIstDate = toIstDateString(baseDate || new Date());
  if (!baseIstDate) {
    return { estimated_delivery_start: null, estimated_delivery_end: null };
  }

  return {
    estimated_delivery_start: addDaysToIsoDate(baseIstDate, minDays),
    estimated_delivery_end: addDaysToIsoDate(baseIstDate, maxDays),
  };
}
