const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function normalizeState(val) {
  return String(val || '').trim().toLowerCase();
}

/**
 * Computes product-level GST breakdown for a validated cart.
 * Never invents GST rates: only taxes items when GST registration is active
 * and a positive rate is configured on the product or active tax_configuration.
 */
export function calculateOrderTax({
  items = [],
  discountAmount = 0,
  deliveryCharge = 0,
  taxConfig = null,
  businessSettings = null,
  deliveryState = '',
}) {
  const isGstRegistered = Boolean(
    businessSettings?.is_gst_registered ?? taxConfig?.is_gst_registered
  );
  const gstin = businessSettings?.gstin || taxConfig?.gstin || null;
  const sellerState = normalizeState(businessSettings?.registered_state);
  const buyerState = normalizeState(deliveryState);

  let supplyType = 'unconfigured';
  if (isGstRegistered) {
    if (sellerState && buyerState) {
      supplyType = sellerState === buyerState ? 'intra_state' : 'inter_state';
    } else {
      supplyType = 'intra_state';
    }
  }

  const subtotal = round2(items.reduce((sum, i) => sum + Number(i.line_total || 0), 0));
  const totalDiscount = round2(Math.min(subtotal, Math.max(0, Number(discountAmount || 0))));

  let totalTaxableValue = 0;
  let totalTaxAmount = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  let highestRate = 0;
  let remainingDiscount = totalDiscount;

  const itemBreakdowns = items.map((item, idx) => {
    const lineGross = round2(item.line_total || 0);
    const isLast = idx === items.length - 1;
    const itemDiscount =
      subtotal > 0
        ? isLast
          ? round2(remainingDiscount)
          : round2((lineGross / subtotal) * totalDiscount)
        : 0;
    remainingDiscount = round2(remainingDiscount - itemDiscount);

    const netAfterDiscount = round2(Math.max(0, lineGross - itemDiscount));
    const hsnCode = item.hsn_code || taxConfig?.hsn_code || '';
    const rate =
      item.gst_rate_percent !== null && item.gst_rate_percent !== undefined
        ? Number(item.gst_rate_percent)
        : Number(taxConfig?.gst_rate_percent || 0);
    const isInclusive =
      item.is_tax_inclusive !== null && item.is_tax_inclusive !== undefined
        ? Boolean(item.is_tax_inclusive)
        : Boolean(taxConfig?.is_tax_inclusive);

    if (rate > highestRate) highestRate = rate;

    if (!isGstRegistered || rate <= 0) {
      totalTaxableValue = round2(totalTaxableValue + netAfterDiscount);
      return {
        variant_id: item.variant_id,
        hsn_code: hsnCode,
        gst_rate_percent: 0,
        is_tax_inclusive: isInclusive,
        taxable_value: netAfterDiscount,
        tax_amount: 0,
        cgst_amount: 0,
        sgst_amount: 0,
        igst_amount: 0,
        line_total_with_tax: netAfterDiscount,
      };
    }

    let taxableValue = netAfterDiscount;
    let taxAmount = 0;
    if (isInclusive) {
      taxableValue = round2(netAfterDiscount / (1 + rate / 100));
      taxAmount = round2(netAfterDiscount - taxableValue);
    } else {
      taxAmount = round2((taxableValue * rate) / 100);
    }

    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    if (supplyType === 'intra_state') {
      cgst = round2(taxAmount / 2);
      sgst = round2(taxAmount - cgst);
    } else {
      igst = taxAmount;
    }

    totalTaxableValue = round2(totalTaxableValue + taxableValue);
    totalTaxAmount = round2(totalTaxAmount + taxAmount);
    totalCgst = round2(totalCgst + cgst);
    totalSgst = round2(totalSgst + sgst);
    totalIgst = round2(totalIgst + igst);

    return {
      variant_id: item.variant_id,
      hsn_code: hsnCode,
      gst_rate_percent: rate,
      is_tax_inclusive: isInclusive,
      taxable_value: taxableValue,
      tax_amount: taxAmount,
      cgst_amount: cgst,
      sgst_amount: sgst,
      igst_amount: igst,
      line_total_with_tax: isInclusive ? netAfterDiscount : round2(taxableValue + taxAmount),
    };
  });

  // Optional tax on shipping if configured in business_settings
  let shippingTax = 0;
  let shippingCgst = 0;
  let shippingSgst = 0;
  let shippingIgst = 0;
  const shipCharge = round2(deliveryCharge || 0);
  if (isGstRegistered && businessSettings?.shipping_is_taxable && shipCharge > 0 && highestRate > 0) {
    shippingTax = round2((shipCharge * highestRate) / 100);
    if (supplyType === 'intra_state') {
      shippingCgst = round2(shippingTax / 2);
      shippingSgst = round2(shippingTax - shippingCgst);
    } else {
      shippingIgst = shippingTax;
    }
    totalTaxableValue = round2(totalTaxableValue + shipCharge);
    totalTaxAmount = round2(totalTaxAmount + shippingTax);
    totalCgst = round2(totalCgst + shippingCgst);
    totalSgst = round2(totalSgst + shippingSgst);
    totalIgst = round2(totalIgst + shippingIgst);
  }

  // Grand total = sum of item line totals (tax-aware) + shipping + shippingTax
  const itemsGrand = round2(itemBreakdowns.reduce((s, b) => s + b.line_total_with_tax, 0));
  const grandTotal = round2(Math.max(0, itemsGrand + shipCharge + shippingTax));

  return {
    is_gst_registered: isGstRegistered,
    gstin,
    seller_state: businessSettings?.registered_state || null,
    buyer_state: deliveryState || null,
    supply_type: supplyType,
    subtotal,
    discount_amount: totalDiscount,
    delivery_charge: shipCharge,
    shipping_tax: shippingTax,
    taxable_value: totalTaxableValue,
    tax_amount: totalTaxAmount,
    cgst_amount: totalCgst,
    sgst_amount: totalSgst,
    igst_amount: totalIgst,
    grand_total: grandTotal,
    items: itemBreakdowns,
  };
}
