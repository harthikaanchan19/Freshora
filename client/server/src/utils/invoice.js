import PDFDocument from 'pdfkit';

/**
 * Generates and persists an immutable invoice snapshot in `invoices`
 * after an order is confirmed/paid. Safe to call multiple times (idempotent).
 * Falls back to an in-memory snapshot from live Supabase order records if
 * the `invoices` table has not yet been migrated.
 */
export async function ensureOrderInvoice(supabase, { orderId, paymentMethod = null, paymentStatus = 'paid' }) {
  const [orderRes, itemsRes, prRes, bizRes, brandRes] = await Promise.all([
    supabase.from('orders').select('*').eq('id', orderId).maybeSingle(),
    supabase.from('order_items').select('*').eq('order_id', orderId).order('created_at', { ascending: true }),
    supabase
      .from('payment_records')
      .select('gateway, gateway_order_id, gateway_payment_id, method, status, recorded_at, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('business_settings').select('*').limit(1).maybeSingle(),
    supabase.from('brand_profile').select('*').limit(1).maybeSingle(),
  ]);

  const order = orderRes.data;
  if (!order) return null;

  const latestPr = prRes.data || null;
  const enrichment = {
    order_number: order.order_number,
    order_date: order.placed_at || order.created_at,
    razorpay_payment_id: latestPr?.gateway_payment_id || null,
    razorpay_order_id: latestPr?.gateway_order_id || null,
    payment_method: latestPr?.method || paymentMethod || 'razorpay',
    payment_status: order.payment_status || paymentStatus || 'paid',
  };

  const { data: existing, error: existingErr } = await supabase
    .from('invoices')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();

  if (!existingErr && existing) {
    return { ...existing, ...enrichment };
  }

  const biz = bizRes.data || {};
  const brand = brandRes.data || {};
  const taxSnap = order.tax_snapshot || {};
  const isGstRegistered = Boolean(taxSnap.is_gst_registered ?? biz.is_gst_registered);
  const invoiceType = isGstRegistered ? 'tax_invoice' : 'bill_of_supply';

  const prefix = (biz.invoice_prefix || 'FR-INV').trim().replace(/-+$/, '');
  const year = new Date().getFullYear();
  const suffix = String(order.order_number || order.id).replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase();
  const invoiceNumber = order.invoice_number || `${prefix}-${year}-${suffix}`;
  const issuedAt = order.invoice_issued_at || new Date().toISOString();

  const sellerSnapshot = {
    legal_name: biz.invoice_legal_name || brand.brand_name || biz.store_display_name || 'FRESHORA',
    store_name: biz.store_display_name || brand.brand_name || 'FRESHORA',
    tagline: brand.tagline || 'Fresh Juice. Real Goodness.',
    address: biz.invoice_address || [brand.city, brand.state, brand.country].filter(Boolean).join(', ') || null,
    registered_state: biz.registered_state || taxSnap.seller_state || brand.state || null,
    gstin: isGstRegistered ? (biz.gstin || taxSnap.gstin || null) : null,
    is_gst_registered: isGstRegistered,
    support_email: biz.support_email || brand.support_email || null,
    support_phone: biz.support_phone || brand.support_phone || null,
    footer_note: biz.invoice_footer_note || 'Thank you for choosing FRESHORA — Fresh Juice. Real Goodness.',
  };

  const dbPayload = {
    order_id: order.id,
    customer_id: order.customer_id,
    invoice_number: invoiceNumber,
    invoice_type: invoiceType,
    issued_at: issuedAt,
    seller_snapshot: sellerSnapshot,
    customer_snapshot: order.customer_snapshot || {},
    delivery_address_snapshot: order.delivery_address_snapshot || {},
    items_snapshot: itemsRes.data || [],
    tax_breakdown: taxSnap,
    subtotal: Number(order.subtotal_amount || 0),
    discount_amount: Number(order.discount_amount || 0),
    delivery_charge: Number(order.delivery_charge || 0),
    taxable_value: Number(
      taxSnap.taxable_value ?? Math.max(0, Number(order.subtotal_amount || 0) - Number(order.discount_amount || 0))
    ),
    tax_amount: Number(order.tax_amount || 0),
    cgst_amount: Number(order.cgst_amount || 0),
    sgst_amount: Number(order.sgst_amount || 0),
    igst_amount: Number(order.igst_amount || 0),
    grand_total: Number(order.grand_total || 0),
    currency: order.currency || 'INR',
    payment_method: enrichment.payment_method,
    payment_status: enrichment.payment_status,
    notes: sellerSnapshot.footer_note,
  };

  if (!existingErr) {
    const { data: created, error } = await supabase
      .from('invoices')
      .insert(dbPayload)
      .select()
      .single();

    if (!error && created) {
      await supabase
        .from('orders')
        .update({ invoice_number: invoiceNumber, invoice_issued_at: issuedAt })
        .eq('id', order.id);
      return { ...created, ...enrichment };
    }

    if (error?.code === '23505') {
      const { data: raceInv } = await supabase
        .from('invoices')
        .select('*')
        .eq('order_id', orderId)
        .maybeSingle();
      if (raceInv) return { ...raceInv, ...enrichment };
    }
    if (error) {
      console.warn('Invoice persistence skipped (returning live snapshot):', error.message);
    }
  }

  return { ...dbPayload, ...enrichment };
}

function money(val) {
  return `INR ${Number(val || 0).toFixed(2)}`;
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Renders a formatted A4 PDF Buffer for an invoice object using PDFKit.
 */
export function renderInvoicePdfBuffer(invoice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const seller = invoice.seller_snapshot || {};
    const customer = invoice.customer_snapshot || {};
    const addr = invoice.delivery_address_snapshot || {};
    const items = Array.isArray(invoice.items_snapshot) ? invoice.items_snapshot : [];
    const isTaxInvoice = invoice.invoice_type === 'tax_invoice';

    // Header
    doc.fillColor('#193A22').fontSize(20).font('Helvetica-Bold').text(seller.store_name || 'FRESHORA', 42, 42);
    doc.fillColor('#6C7167').fontSize(9).font('Helvetica').text(seller.tagline || 'Fresh Juice. Real Goodness.', 42, 66);

    let sellerY = 82;
    if (seller.legal_name && seller.legal_name !== seller.store_name) {
      doc.fillColor('#292D27').text(seller.legal_name, 42, sellerY);
      sellerY += 13;
    }
    if (seller.address) {
      doc.fillColor('#6C7167').text(seller.address, 42, sellerY, { width: 250 });
      sellerY += 24;
    }
    if (seller.registered_state) {
      doc.fillColor('#6C7167').text(`State: ${seller.registered_state}`, 42, sellerY);
      sellerY += 13;
    }
    if (isTaxInvoice && seller.gstin) {
      doc.fillColor('#292D27').font('Helvetica-Bold').text(`GSTIN: ${seller.gstin}`, 42, sellerY);
      doc.font('Helvetica');
      sellerY += 13;
    }
    if (seller.support_email || seller.support_phone) {
      doc.fillColor('#6C7167').text([seller.support_email, seller.support_phone].filter(Boolean).join(' | '), 42, sellerY);
    }

    // Right-hand Invoice Metadata
    doc.fillColor('#193A22').fontSize(15).font('Helvetica-Bold').text(isTaxInvoice ? 'TAX INVOICE' : 'BILL OF SUPPLY', 330, 42, { align: 'right', width: 223 });
    doc.fontSize(9).font('Helvetica').fillColor('#292D27');
    doc.text(`Invoice No: ${invoice.invoice_number}`, 330, 64, { align: 'right', width: 223 });
    doc.text(`Invoice Date: ${fmtDate(invoice.issued_at)}`, 330, 78, { align: 'right', width: 223 });
    if (invoice.order_number) {
      doc.text(`Order ID: ${invoice.order_number}`, 330, 92, { align: 'right', width: 223 });
    }
    if (invoice.order_date) {
      doc.text(`Order Date: ${fmtDate(invoice.order_date)}`, 330, 106, { align: 'right', width: 223 });
    }

    const dividerY = Math.max(sellerY + 18, 132);
    doc.moveTo(42, dividerY).lineTo(553, dividerY).strokeColor('#E7E6DA').stroke();

    // Customer & Delivery Boxes
    const boxY = dividerY + 14;
    doc.fillColor('#6C7167').fontSize(8).font('Helvetica-Bold').text('BILLED TO', 42, boxY);
    doc.font('Helvetica').fontSize(9).fillColor('#193A22').text(customer.full_name || addr.recipient_name || 'Customer', 42, boxY + 14);
    let custY = boxY + 28;
    if (customer.email) {
      doc.fillColor('#6C7167').text(customer.email, 42, custY);
      custY += 13;
    }
    if (customer.phone || addr.phone) {
      doc.fillColor('#6C7167').text(customer.phone || addr.phone, 42, custY);
    }

    doc.fillColor('#6C7167').fontSize(8).font('Helvetica-Bold').text('DELIVERY ADDRESS', 300, boxY);
    doc.font('Helvetica').fontSize(9).fillColor('#193A22').text(addr.recipient_name || customer.full_name || 'Customer', 300, boxY + 14);
    const addrLine = [addr.address_line1, addr.address_line2, addr.landmark].filter(Boolean).join(', ');
    const cityLine = [addr.city, addr.state, addr.postal_code].filter(Boolean).join(', ');
    doc.fillColor('#6C7167').text([addrLine, cityLine].filter(Boolean).join('\n'), 300, boxY + 28, { width: 253 });

    // Items Table
    let tableY = boxY + 84;
    doc.rect(42, tableY, 511, 22).fill('#EEF2E5');
    doc.fillColor('#193A22').fontSize(8.5).font('Helvetica-Bold');
    doc.text('Product', 50, tableY + 7, { width: 210 });
    doc.text('HSN', 265, tableY + 7, { width: 55 });
    doc.text('Qty', 325, tableY + 7, { width: 40, align: 'center' });
    doc.text('Unit Price', 370, tableY + 7, { width: 85, align: 'right' });
    doc.text('Total', 460, tableY + 7, { width: 85, align: 'right' });

    tableY += 26;
    doc.font('Helvetica').fontSize(8.5).fillColor('#292D27');
    for (const item of items) {
      if (tableY > 690) {
        doc.addPage();
        tableY = 48;
      }
      const title = item.variant_label_snapshot
        ? `${item.product_name_snapshot} (${item.variant_label_snapshot})`
        : item.product_name_snapshot || 'Item';
      doc.text(title, 50, tableY, { width: 210 });
      doc.text(item.hsn_code_snapshot || '—', 265, tableY, { width: 55 });
      doc.text(String(item.quantity || 1), 325, tableY, { width: 40, align: 'center' });
      doc.text(money(item.unit_price_snapshot), 370, tableY, { width: 85, align: 'right' });
      doc.text(money(item.line_total), 460, tableY, { width: 85, align: 'right' });
      tableY += 22;
      doc.moveTo(42, tableY - 4).lineTo(553, tableY - 4).strokeColor('#F0EFE6').stroke();
    }

    // Totals & Payment Info
    let sumY = tableY + 12;
    if (sumY > 650) {
      doc.addPage();
      sumY = 48;
    }

    // Left: Payment details
    doc.fillColor('#6C7167').fontSize(8).font('Helvetica-Bold').text('PAYMENT DETAILS', 42, sumY);
    doc.font('Helvetica').fontSize(8.5).fillColor('#292D27');
    doc.text(`Status: ${String(invoice.payment_status || 'paid').toUpperCase()}`, 42, sumY + 14);
    doc.text(`Method: ${invoice.payment_method || 'razorpay'}`, 42, sumY + 28);
    if (invoice.razorpay_payment_id) {
      doc.text(`Razorpay Payment ID: ${invoice.razorpay_payment_id}`, 42, sumY + 42);
    }
    if (invoice.razorpay_order_id) {
      doc.text(`Razorpay Order ID: ${invoice.razorpay_order_id}`, 42, sumY + 56);
    }

    // Right: Totals
    const addRow = (label, val, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 8.5).fillColor(bold ? '#193A22' : '#292D27');
      doc.text(label, 340, sumY, { width: 110 });
      doc.text(val, 455, sumY, { width: 90, align: 'right' });
      sumY += bold ? 18 : 15;
    };

    addRow('Subtotal', money(invoice.subtotal));
    if (Number(invoice.discount_amount || 0) > 0) {
      addRow('Discount', `-${money(invoice.discount_amount)}`);
    }
    addRow('Taxable Value', money(invoice.taxable_value));
    if (Number(invoice.cgst_amount || 0) > 0 || Number(invoice.sgst_amount || 0) > 0) {
      addRow('CGST', money(invoice.cgst_amount));
      addRow('SGST', money(invoice.sgst_amount));
    } else if (Number(invoice.igst_amount || 0) > 0) {
      addRow('IGST', money(invoice.igst_amount));
    } else {
      addRow('GST / Tax', money(invoice.tax_amount));
    }
    addRow('Delivery Charge', money(invoice.delivery_charge));
    doc.moveTo(340, sumY - 2).lineTo(545, sumY - 2).strokeColor('#193A22').stroke();
    sumY += 4;
    addRow('Grand Total', money(invoice.grand_total), true);

    // Footer
    doc.fillColor('#6C7167').fontSize(8).font('Helvetica').text(
      invoice.notes || 'Thank you for choosing FRESHORA — Fresh Juice. Real Goodness.',
      42,
      760,
      { align: 'center', width: 511 }
    );

    doc.end();
  });
}
