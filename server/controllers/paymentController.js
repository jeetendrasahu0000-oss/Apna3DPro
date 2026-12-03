import crypto from 'crypto';
import Order from '../models/Order.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getRazorpay } from '../utils/razorpay.js';

// POST /api/payment/create
export const createPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.body;

  if (!orderId) {
    throw new HttpError(400, 'Order ID is required');
  }

  const order = await Order.findOne({
    _id: orderId,
    user: req.user._id,
  });

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  if (order.paymentStatus === 'paid') {
    throw new HttpError(400, 'Order is already paid');
  }

  if (order.paymentMethod !== 'razorpay') {
    throw new HttpError(400, 'This order is not configured for online payment');
  }

  const rzp = getRazorpay();

  const rzpOrder = await rzp.orders.create({
    amount: Math.round(Number(order.totalAmount) * 100),
    currency: 'INR',
    receipt: String(order.challanNo || order._id).replace(/\//g, '-'),
  });

  // Razorpay details must be saved inside payment object.
  order.payment = order.payment || {};

  order.payment.method = 'razorpay';
  order.payment.status = 'pending';
  order.payment.razorpayOrderId = rzpOrder.id;

  // Keep top-level status synchronized.
  order.paymentStatus = 'pending';

  await order.save();

  res.json({
    keyId: process.env.RAZORPAY_KEY_ID,
    razorpayOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    orderId: order._id,
  });
});

// POST /api/payment/verify
export const verifyPayment = asyncHandler(async (req, res) => {
  const {
    orderId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  if (
    !orderId ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    throw new HttpError(400, 'Missing payment fields');
  }

  const order = await Order.findOne({
    _id: orderId,
    user: req.user._id,
  });

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  // Already verified: return success without processing again.
  if (
    order.paymentStatus === 'paid' &&
    order.payment?.razorpayPaymentId === razorpay_payment_id
  ) {
    return res.json({
      message: 'Payment already verified',
      order,
    });
  }

  // Compare against the nested Razorpay Order ID.
  const savedRazorpayOrderId = order.payment?.razorpayOrderId;

  if (
    !savedRazorpayOrderId ||
    savedRazorpayOrderId !== razorpay_order_id
  ) {
    throw new HttpError(
      400,
      'Payment does not match this order. Razorpay Order ID mismatch.'
    );
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (!secret) {
    throw new HttpError(500, 'Razorpay secret is not configured');
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuffer = Buffer.from(expectedSignature);
  const receivedBuffer = Buffer.from(String(razorpay_signature));

  const valid =
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

  if (!valid) {
    order.payment.status = 'failed';
    order.paymentStatus = 'failed';

    await order.save();

    throw new HttpError(400, 'Payment signature verification failed');
  }

  // Payment verified successfully.
  order.payment.method = 'razorpay';
  order.payment.status = 'paid';
  order.payment.razorpayPaymentId = razorpay_payment_id;
  order.payment.razorpaySignature = razorpay_signature;
  order.payment.paidAt = new Date();

  order.paymentStatus = 'paid';

  if (['pending', 'placed'].includes(order.orderStatus)) {
    order.orderStatus = 'confirmed';
  }

  await order.save();

  res.json({
    message: 'Payment verified successfully',
    order,
  });
});