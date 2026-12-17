const PDFDocument = require('pdfkit');

const PAYMENT_METHOD_LABELS = {
  UPI: 'UPI Payment (Demo)',
  CREDIT_CARD: 'Credit Card (Demo)',
  DEBIT_CARD: 'Debit Card (Demo)',
  NET_BANKING: 'Net Banking (Demo)',
  COD: 'Cash on Delivery (COD)'
};

const generateOrderInvoicePdf = (order, items, res) => {
  const doc = new PDFDocument({ margin: 45, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=ShopEZ-Receipt-${order.orderNumber}.pdf`);

  doc.pipe(res);

  // Header & ShopEZ Branding
  doc.rect(45, 40, 34, 34).fill('#14213d');
  doc
    .fillColor('#ffffff')
    .fontSize(15)
    .font('Helvetica-Bold')
    .text('SE', 45, 50, { width: 34, align: 'center' });

  doc
    .fillColor('#14213d')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('ShopEZ', 88, 40)
    .fontSize(9.5)
    .font('Helvetica')
    .fillColor('#6d28d9')
    .text('Smart Commerce & Verified Fulfillment', 88, 65);

  doc
    .fillColor('#1e293b')
    .fontSize(15)
    .font('Helvetica-Bold')
    .text('ORDER RECEIPT / INVOICE', 330, 40, { align: 'right', width: 220 })
    .fontSize(9.5)
    .font('Helvetica')
    .text(`Receipt #: RCPT-${order.orderNumber}`, 330, 60, { align: 'right', width: 220 })
    .text(`Order ID: ${order.orderNumber}`, 330, 74, { align: 'right', width: 220 })
    .text(`Date: ${new Date(order.createdAt).toLocaleString('en-IN')}`, 330, 88, {
      align: 'right',
      width: 220
    });

  // Payment Banner (Demo Notice or COD Pending)
  const isCod = order.paymentMethod === 'COD';
  const isDemoPaid = String(order.paymentStatus).toUpperCase() === 'DEMO_PAID';
  let bannerText = '';
  let bannerBg = '#f3e8ff';
  let bannerColor = '#5b21b6';

  if (isDemoPaid) {
    bannerText = `DEMO PAYMENT - NO REAL MONEY TRANSFERRED  |  Txn Ref: ${order.transactionReference || 'N/A'}`;
    bannerBg = '#dcfce7';
    bannerColor = '#166534';
  } else if (isCod && String(order.paymentStatus).toUpperCase() === 'PENDING') {
    bannerText = 'PAYMENT PENDING - CASH ON DELIVERY';
    bannerBg = '#fef3c7';
    bannerColor = '#92400e';
  }

  let topY = 112;
  if (bannerText) {
    doc.rect(45, topY, 505, 22).fill(bannerBg);
    doc
      .fillColor(bannerColor)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(bannerText, 55, topY + 6, { width: 485, align: 'center' });
    topY += 32;
  }

  doc.moveTo(45, topY).lineTo(550, topY).strokeColor('#e2e8f0').stroke();
  topY += 12;

  // Customer & Payment Info
  const addr = order.shippingAddress || {};
  doc
    .fontSize(10.5)
    .font('Helvetica-Bold')
    .fillColor('#14213d')
    .text('Customer & Delivery Address:', 45, topY)
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor('#334155')
    .text(addr.fullName || '', 45, topY + 16)
    .text(addr.street || '', 45, topY + 30, { width: 250 })
    .text(`${addr.city || ''}, ${addr.state || ''} - ${addr.postalCode || ''}`, 45, topY + 44)
    .text(`Phone: ${addr.phone || ''}`, 45, topY + 58);

  const methodLabel = PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod;
  const paymentStatusLabel =
    isCod && String(order.paymentStatus).toUpperCase() === 'PENDING'
      ? 'PAYMENT PENDING - CASH ON DELIVERY'
      : String(order.paymentStatus).toUpperCase();

  doc
    .fontSize(10.5)
    .font('Helvetica-Bold')
    .fillColor('#14213d')
    .text('Payment & Order Details:', 315, topY)
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor('#334155')
    .text(`Payment Method: ${methodLabel}`, 315, topY + 16, { width: 235 })
    .text(`Payment Status: ${paymentStatusLabel}`, 315, topY + 30, { width: 235 })
    .text(`Order Status: ${String(order.orderStatus).replace(/_/g, ' ').toUpperCase()}`, 315, topY + 44, {
      width: 235
    });

  if (order.transactionReference) {
    doc.text(`Txn Ref: ${order.transactionReference}`, 315, topY + 58, { width: 235 });
  }

  // Table header
  let y = topY + 86;
  doc.rect(45, y, 505, 24).fill('#14213d');
  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .text('#', 53, y + 7)
    .text('Product', 75, y + 7)
    .text('Qty', 345, y + 7, { width: 40, align: 'right' })
    .text('Price', 395, y + 7, { width: 70, align: 'right' })
    .text('Total', 470, y + 7, { width: 70, align: 'right' });

  y += 30;
  doc.font('Helvetica').fillColor('#1e293b');

  items.forEach((item, index) => {
    const variant = [item.size, item.color].filter(Boolean).join(' / ');
    const label = variant ? `${item.name} (${variant})` : item.name;
    doc
      .fontSize(9.5)
      .text(String(index + 1), 53, y)
      .text(label, 75, y, { width: 260 })
      .text(String(item.quantity), 345, y, { width: 40, align: 'right' })
      .text(`Rs. ${Number(item.price).toFixed(2)}`, 395, y, { width: 70, align: 'right' })
      .text(`Rs. ${Number(item.subtotal).toFixed(2)}`, 470, y, { width: 70, align: 'right' });

    y += 24;
    if (y > 700) {
      doc.addPage();
      y = 45;
    }
  });

  doc.moveTo(45, y + 5).lineTo(550, y + 5).strokeColor('#cbd5e1').stroke();
  y += 18;

  const summaryRows = [
    ['Subtotal', `Rs. ${Number(order.subtotal).toFixed(2)}`],
    ['Discount', `- Rs. ${Number(order.discountAmount || 0).toFixed(2)}`],
    ['Delivery Charges', `Rs. ${Number(order.deliveryCharge || 0).toFixed(2)}`]
  ];

  summaryRows.forEach(([label, value]) => {
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#475569')
      .text(label, 355, y, { width: 110, align: 'right' })
      .text(value, 470, y, { width: 70, align: 'right' });
    y += 18;
  });

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor('#14213d')
    .text('Final Total', 355, y + 4, { width: 110, align: 'right' })
    .fillColor('#6d28d9')
    .text(`Rs. ${Number(order.totalAmount).toFixed(2)}`, 470, y + 4, { width: 70, align: 'right' });

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#64748b')
    .text(
      isDemoPaid
        ? 'Educational Demo Receipt - DEMO PAYMENT: NO REAL MONEY TRANSFERRED. Thank you for testing ShopEZ!'
        : 'Thank you for shopping with ShopEZ! This is a computer-generated order receipt.',
      45,
      765,
      { align: 'center', width: 505 }
    );

  doc.end();
};

module.exports = { generateOrderInvoicePdf };
