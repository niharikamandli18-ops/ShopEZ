const PDFDocument = require('pdfkit');

const generateOrderInvoicePdf = (order, items, res) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=ShopEZ-Invoice-${order.orderNumber}.pdf`);

  doc.pipe(res);

  // Header
  doc
    .fillColor('#1b2a4a')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('ShopEZ', 50, 45)
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#6d28d9')
    .text('Smart Commerce & Verified Fulfillment', 50, 72);

  doc
    .fillColor('#1e293b')
    .fontSize(16)
    .font('Helvetica-Bold')
    .text('TAX INVOICE', 400, 45, { align: 'right' })
    .fontSize(10)
    .font('Helvetica')
    .text(`Invoice #: INV-${order.orderNumber}`, 350, 68, { align: 'right' })
    .text(`Order #: ${order.orderNumber}`, 350, 82, { align: 'right' })
    .text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`, 350, 96, { align: 'right' });

  doc.moveTo(50, 120).lineTo(545, 120).strokeColor('#e2e8f0').stroke();

  // Shipping & Payment Info
  const addr = order.shippingAddress || {};
  doc
    .fontSize(11)
    .font('Helvetica-Bold')
    .fillColor('#1b2a4a')
    .text('Billed & Shipped To:', 50, 135)
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#334155')
    .text(addr.fullName || '', 50, 152)
    .text(addr.street || '', 50, 166)
    .text(`${addr.city || ''}, ${addr.state || ''} - ${addr.postalCode || ''}`, 50, 180)
    .text(`Phone: ${addr.phone || ''}`, 50, 194);

  doc
    .fontSize(11)
    .font('Helvetica-Bold')
    .fillColor('#1b2a4a')
    .text('Payment & Order Status:', 330, 135)
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#334155')
    .text(`Payment Method: ${order.paymentMethod}`, 330, 152)
    .text(`Payment Status: ${String(order.paymentStatus).toUpperCase()}`, 330, 166)
    .text(`Order Status: ${String(order.orderStatus).replace(/_/g, ' ').toUpperCase()}`, 330, 180);

  // Table header
  let y = 235;
  doc.rect(50, y, 495, 24).fill('#1b2a4a');
  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text('#', 58, y + 7)
    .text('Product', 80, y + 7)
    .text('Qty', 340, y + 7, { width: 40, align: 'right' })
    .text('Price', 390, y + 7, { width: 70, align: 'right' })
    .text('Total', 465, y + 7, { width: 70, align: 'right' });

  y += 30;
  doc.font('Helvetica').fillColor('#1e293b');

  items.forEach((item, index) => {
    const variant = [item.size, item.color].filter(Boolean).join(' / ');
    const label = variant ? `${item.name} (${variant})` : item.name;
    doc
      .fontSize(9.5)
      .text(String(index + 1), 58, y)
      .text(label, 80, y, { width: 250 })
      .text(String(item.quantity), 340, y, { width: 40, align: 'right' })
      .text(`Rs. ${Number(item.price).toFixed(2)}`, 390, y, { width: 70, align: 'right' })
      .text(`Rs. ${Number(item.subtotal).toFixed(2)}`, 465, y, { width: 70, align: 'right' });

    y += 24;
    if (y > 700) {
      doc.addPage();
      y = 50;
    }
  });

  doc.moveTo(50, y + 5).lineTo(545, y + 5).strokeColor('#cbd5e1').stroke();
  y += 18;

  const summaryRows = [
    ['Subtotal', `Rs. ${Number(order.subtotal).toFixed(2)}`],
    ['Discount', `- Rs. ${Number(order.discountAmount || 0).toFixed(2)}`],
    ['Delivery Charge', `Rs. ${Number(order.deliveryCharge || 0).toFixed(2)}`]
  ];

  summaryRows.forEach(([label, value]) => {
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#475569')
      .text(label, 360, y, { width: 100, align: 'right' })
      .text(value, 465, y, { width: 70, align: 'right' });
    y += 18;
  });

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor('#1b2a4a')
    .text('Grand Total', 360, y + 4, { width: 100, align: 'right' })
    .fillColor('#6d28d9')
    .text(`Rs. ${Number(order.totalAmount).toFixed(2)}`, 465, y + 4, { width: 70, align: 'right' });

  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#64748b')
    .text('Thank you for shopping with ShopEZ! This is a computer-generated invoice.', 50, 760, {
      align: 'center',
      width: 495
    });

  doc.end();
};

module.exports = { generateOrderInvoicePdf };
