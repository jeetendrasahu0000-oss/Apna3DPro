import PDFDocument from 'pdfkit';

const inr = (n) => `Rs. ${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Streams a GST delivery challan / invoice PDF for an order (populated with user)
export default function generateChallan(order, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(res);

  doc.fontSize(20).font('Helvetica-Bold').text('KAPSTICH', { align: 'left' });
  doc.fontSize(9).font('Helvetica').text('Kapoor Industries, Ludhiana, Punjab', { align: 'left' });
  doc.moveUp(2).fontSize(16).font('Helvetica-Bold').text('DELIVERY CHALLAN / INVOICE', { align: 'right' });
  doc.moveDown(1.5);

  doc.fontSize(10).font('Helvetica');
  doc.text(`Challan No: ${order.challanNo}`);
  doc.text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`);
  doc.text(`Payment: ${order.paymentStatus.toUpperCase()}`);
  doc.moveDown();

  const a = order.shippingAddress;
  doc.font('Helvetica-Bold').text('Bill / Ship To');
  doc.font('Helvetica');
  if (order.user?.businessName) doc.text(order.user.businessName);
  doc.text(a.fullName);
  doc.text(`${a.line1}${a.line2 ? ', ' + a.line2 : ''}`);
  doc.text(`${a.city}, ${a.state} - ${a.pincode}`);
  doc.text(`Phone: ${a.phone}`);
  if (order.gstNumber) doc.text(`GSTIN: ${order.gstNumber}`);
  doc.moveDown();

  const cols = [40, 210, 290, 400, 460, 520];
  let y = doc.y;
  doc.font('Helvetica-Bold');
  ['Item', 'Colour', 'Sizes', 'Qty', 'Rate'].forEach((h, i) => doc.text(h, cols[i], y, { width: cols[i + 1] - cols[i] - 4 }));
  y += 16;
  doc.moveTo(40, y).lineTo(555, y).stroke();
  y += 6;
  doc.font('Helvetica');

  order.items.forEach((it) => {
    const sizes = Object.entries(it.sizeBreakup || {})
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${k}:${v}`)
      .join(' ');
    if (y > 740) {
      doc.addPage();
      y = 40;
    }
    doc.text(it.name, cols[0], y, { width: cols[1] - cols[0] - 4 });
    doc.text(it.colorName, cols[1], y, { width: cols[2] - cols[1] - 4 });
    doc.text(sizes, cols[2], y, { width: cols[3] - cols[2] - 4 });
    doc.text(String(it.qty), cols[3], y, { width: cols[4] - cols[3] - 4 });
    doc.text(inr(it.price), cols[4], y, { width: 70 });
    y = Math.max(doc.y, y + 16) + 4;
  });

  doc.moveTo(40, y).lineTo(555, y).stroke();
  y += 10;
  doc.font('Helvetica').text(`Subtotal: ${inr(order.subtotal)}`, 340, y, { align: 'right', width: 215 });
  doc.text(`GST: ${inr(order.gstAmount)}`, 340, doc.y, { align: 'right', width: 215 });
  doc.font('Helvetica-Bold').text(`Total: ${inr(order.totalAmount)}`, 340, doc.y, { align: 'right', width: 215 });

  doc.fontSize(8).font('Helvetica').text('This is a computer generated document.', 40, 780, { align: 'center', width: 515 });
  doc.end();
}
