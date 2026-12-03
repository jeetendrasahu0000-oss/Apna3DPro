import crypto from 'crypto';
import Order from '../models/Order.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getRazorpay } from '../utils/razorpay.js';

// POST /api/payment/create   body: { orderId }
export const createPayment = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.body.orderId, user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.paymentStatus === 'paid') throw new HttpError(400, 'Order is already paid');

  const rzp = getRazorpay();
  const rzpOrder = await rzp.orders.create({
    amount: Math.round(order.totalAmount * 100), // paise, from DB total
    currency: 'INR',
    receipt: order.challanNo.replace(/\//g, '-'),
  });
  order.razorpayOrderId = rzpOrder.id;
  await order.save();

  res.json({
    keyId: process.env.RAZORPAY_KEY_ID,
    razorpayOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    orderId: order._id,
  });
});

// POST /api/payment/verify   body: { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
export const verifyPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new HttpError(400, 'Missing payment fields');
  }
  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.razorpayOrderId !== razorpay_order_id) throw new HttpError(400, 'Payment does not match this order');

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(String(razorpay_signature));
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!valid) {
    order.paymentStatus = 'failed';
    await order.save();
    throw new HttpError(400, 'Payment verification failed');
  }

  order.paymentStatus = 'paid';
  order.razorpayPaymentId = razorpay_payment_id;
  if (order.orderStatus === 'placed') order.orderStatus = 'confirmed';
  await order.save();
  res.json({ message: 'Payment verified', order });
});
