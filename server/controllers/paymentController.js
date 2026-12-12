import crypto from 'crypto';
import Order from '../models/Order.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getRazorpay } from '../utils/razorpay.js';

const hashGuestToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

async function findAuthorizedOrder(orderId, req) {
  const order = await Order.findById(orderId).select('+guestAccessTokenHash');

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  if (req.user) {
    if (String(order.user || '') !== String(req.user._id)) {
      throw new HttpError(403, 'Order access denied');
    }
  } else {
    const token = String(
      req.headers['x-guest-order-token'] || ''
    ).trim();

    if (!token || !order.guestAccessTokenHash) {
      throw new HttpError(403, 'Guest order verification required');
    }

    const received = Buffer.from(hashGuestToken(token), 'hex');
    const saved = Buffer.from(order.guestAccessTokenHash, 'hex');

    const valid =
      received.length === saved.length &&
      crypto.timingSafeEqual(received, saved);

    if (!valid) {
      throw new HttpError(403, 'Invalid guest order token');
    }
  }

  return order;
}

// POST /api/payment/create
export const createPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.body;

  if (!orderId) {
    throw new HttpError(400, 'Order ID is required');
  }

  const order = await findAuthorizedOrder(orderId, req);

  if (order.paymentStatus === 'paid') {
    throw new HttpError(400, 'Order is already paid');
  }

  if (order.paymentMethod !== 'razorpay') {
    throw new HttpError(
      400,
      'This order is not configured for online payment'
    );
  }

  const rzp = getRazorpay();

  const rzpOrder = await rzp.orders.create({
    amount: Math.round(Number(order.totalAmount) * 100),
    currency: 'INR',
    receipt: String(order.challanNo || order._id).replace(/\//g, '-'),
  });

  order.payment = order.payment || {};
  order.payment.method = 'razorpay';
  order.payment.status = 'pending';
  order.payment.razorpayOrderId = rzpOrder.id;
  order.paymentStatus = 'pending';

  await order.save();

  res.json({
    success: true,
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

  const order = await findAuthorizedOrder(orderId, req);

  if (
    order.paymentStatus === 'paid' &&
    order.payment?.razorpayPaymentId === razorpay_payment_id
  ) {
    return res.json({
      success: true,
      message: 'Payment already verified',
      order,
    });
  }

  if (
    order.payment?.razorpayOrderId !== razorpay_order_id
  ) {
    throw new HttpError(400, 'Razorpay Order ID mismatch');
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (!secret) {
    throw new HttpError(500, 'Razorpay secret is not configured');
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expected = Buffer.from(expectedSignature, 'hex');
  const received = Buffer.from(String(razorpay_signature), 'hex');

  const valid =
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received);

  if (!valid) {
    order.payment.status = 'failed';
    order.paymentStatus = 'failed';
    await order.save();

    throw new HttpError(400, 'Payment signature verification failed');
  }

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
    success: true,
    message: 'Payment verified successfully',
    order,
  });
});