import crypto from 'crypto';
import mongoose from 'mongoose';

import Order from '../models/Order.js';
import Product, {
  UPPER_BODY_SIZES,
  BOTTOM_BODY_SIZES,
} from '../models/Product.js';

import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import generateChallan from '../utils/generateChallan.js';

import {
  getShippingQuote as fetchShippingQuote,
} from '../services/nimbuspostService.js';

const SIZE_KEYS = [
  'S', 'M', 'L', 'XL', 'XXL',
  '28', '30', '32', '34', '36',
];

const ADDRESS_FIELDS = [
  'fullName', 'phone', 'line1',
  'city', 'state', 'pincode',
];

const round2 = (number) => Math.round(number * 100) / 100;

const hashGuestToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

function getGuestToken(req) {
  return String(req.headers['x-guest-order-token'] || '').trim();
}

// Guest aur logged-in customer dono ke order access ko verify karega.
async function verifyOrderAccess(order, req) {
  // Logged-in customer apne account se linked orders access kar sakta hai.
  if (
    req.user &&
    order.user &&
    String(order.user) === String(req.user._id)
  ) {
    return true;
  }

  // Login ke baad bhi guest token se guest order access ho sakega.
  const token = getGuestToken(req);

  if (!token || !order.guestAccessTokenHash) {
    return false;
  }

  const receivedHash = hashGuestToken(token);

  const a = Buffer.from(receivedHash, 'hex');
  const b = Buffer.from(order.guestAccessTokenHash, 'hex');

  return (
    a.length > 0 &&
    a.length === b.length &&
    crypto.timingSafeEqual(a, b)
  );
}

function getProductImage(product, colorSlug = '') {
  if (!product) return '';

  const color = product.colors?.find(
    (entry) => entry.slug === colorSlug
  );

  return (
    color?.images?.front ||
    product.primaryImage ||
    product.images?.find((image) => image.isPrimary)?.url ||
    product.images?.[0]?.url ||
    color?.images?.back ||
    color?.images?.side ||
    ''
  );
}

async function nextChallanNo() {
  const year = new Date().getFullYear();

  const count = await Order.countDocuments({
    challanNo: new RegExp(`^KS/${year}/`),
  });

  return `KS/${year}/${String(count + 1).padStart(5, '0')}`;
}

// POST /api/orders/shipping-quote
export const createShippingQuote = asyncHandler(async (req, res) => {
  const {
    pincode,
    paymentMethod = 'cod',
    declaredValue = 1,
  } = req.body;

  if (!/^\d{6}$/.test(String(pincode || ''))) {
    throw new HttpError(400, 'Enter a valid 6-digit PIN code');
  }

  if (!['cod', 'razorpay'].includes(paymentMethod)) {
    throw new HttpError(400, 'Invalid payment method');
  }

  const value = Number(declaredValue);

  if (!Number.isFinite(value) || value < 0) {
    throw new HttpError(400, 'Invalid declared value');
  }

  let quote;

  try {
    quote = await fetchShippingQuote({
      pincode: String(pincode),
      paymentMethod,
      declaredValue: value,
    });
  } catch (error) {
    throw new HttpError(
      400,
      error.message || 'Unable to calculate shipping'
    );
  }

  res.json({ success: true, quote });
});

// POST /api/orders
export const createOrder = asyncHandler(async (req, res) => {
  const {
    items,
    shippingAddress,
    notes,
    customerEmail = '',
    paymentMethod = 'cod',
  } = req.body;

  if (!['cod', 'razorpay'].includes(paymentMethod)) {
    throw new HttpError(400, 'Invalid payment method');
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'Cart is empty');
  }

  if (items.length > 50) {
    throw new HttpError(400, 'Too many items in one order');
  }

  if (
    !shippingAddress ||
    ADDRESS_FIELDS.some(
      (field) => !String(shippingAddress[field] || '').trim()
    )
  ) {
    throw new HttpError(
      400,
      `Shipping address requires: ${ADDRESS_FIELDS.join(', ')}`
    );
  }

  if (!/^[6-9]\d{9}$/.test(String(shippingAddress.phone))) {
    throw new HttpError(400, 'Invalid mobile number');
  }

  if (!/^\d{6}$/.test(String(shippingAddress.pincode))) {
    throw new HttpError(400, 'Invalid delivery PIN code');
  }

  const lines = [];
  const productQuantities = new Map();

  for (const item of items) {
    if (!item.productId || !item.colorSlug) {
      throw new HttpError(400, 'Invalid product information in cart');
    }

    if (!mongoose.isValidObjectId(item.productId)) {
      throw new HttpError(400, 'Invalid product ID');
    }

    const product = await Product.findOne({
      _id: item.productId,
      isActive: true,
    });

    if (!product) {
      throw new HttpError(
        400,
        'A product in your cart is no longer available'
      );
    }

    const color = product.colors.find(
      (entry) => entry.slug === item.colorSlug
    );

    if (!color) {
      throw new HttpError(
        400,
        `Colour not available for ${product.name}`
      );
    }

    const isCordSet = product.category === 'cord-set';

    const isBottomProduct = [
      'lower-trackpants',
      'shorts',
    ].includes(product.category);

    const allowedUpperSizes = isBottomProduct
      ? []
      : product.sizes?.length
        ? product.sizes
        : UPPER_BODY_SIZES;

    const allowedBottomSizes = isCordSet
      ? product.bottomSizes?.length
        ? product.bottomSizes
        : BOTTOM_BODY_SIZES
      : isBottomProduct
        ? product.sizes?.length
          ? product.sizes
          : BOTTOM_BODY_SIZES
        : [];

    const sizeBreakup = {};
    let upperQty = 0;
    let bottomQty = 0;

    for (const key of SIZE_KEYS) {
      const value = Number(item.sizeBreakup?.[key] ?? 0);

      if (!Number.isInteger(value) || value < 0) {
        throw new HttpError(400, `Invalid quantity for size ${key}`);
      }

      const isUpperSize = UPPER_BODY_SIZES.includes(key);
      const isBottomSize = BOTTOM_BODY_SIZES.includes(key);

      if (
        value > 0 &&
        (
          (isUpperSize && !allowedUpperSizes.includes(key)) ||
          (isBottomSize && !allowedBottomSizes.includes(key))
        )
      ) {
        throw new HttpError(
          400,
          `${key} is not available for ${product.name}`
        );
      }

      sizeBreakup[key] = value;

      if (isUpperSize) upperQty += value;
      if (isBottomSize) bottomQty += value;
    }

    let qty;

    if (isCordSet) {
      if (upperQty === 0 || bottomQty === 0 || upperQty !== bottomQty) {
        throw new HttpError(
          400,
          `${product.name}: select matching upper and bottom quantities`
        );
      }

      qty = upperQty;
    } else if (isBottomProduct) {
      qty = bottomQty;
    } else {
      qty = upperQty;
    }

    const minimumQty = Math.max(1, Number(product.moq) || 1);

    if (qty < minimumQty) {
      throw new HttpError(
        400,
        `${product.name}: minimum order is ${minimumQty} piece(s)`
      );
    }

    const productKey = String(product._id);

    productQuantities.set(
      productKey,
      (productQuantities.get(productKey) || 0) + qty
    );

    lines.push({
      product: product._id,
      name: product.name,
      colorName: color.name,
      colorSlug: color.slug,
      image: getProductImage(product, color.slug),
      sizeBreakup,
      qty,
      price: product.pricePerPiece,
      gstRate: 0,
    });
  }

  // Stock validation
  for (const [productId, requestedQty] of productQuantities) {
    const product = await Product.findById(productId).select('name stock');

    if (!product) {
      throw new HttpError(400, 'A product in your cart is unavailable');
    }

    const availableStock = Number(product.stock);

    if (
      !Number.isFinite(availableStock) ||
      availableStock < requestedQty
    ) {
      throw new HttpError(
        400,
        `Only ${availableStock} pieces of ${product.name} are available`
      );
    }
  }

  const subtotal = round2(
    lines.reduce((sum, line) => sum + line.qty * line.price, 0)
  );

  const gstAmount = 0;

  let shippingQuote;

  try {
    shippingQuote = await fetchShippingQuote({
      pincode: shippingAddress.pincode.trim(),
      paymentMethod,
      declaredValue: subtotal,
    });
  } catch (error) {
    throw new HttpError(
      400,
      error.message || 'Unable to calculate shipping'
    );
  }

  const shippingCharge = round2(Number(shippingQuote.shippingCharge));

  if (!Number.isFinite(shippingCharge) || shippingCharge < 0) {
    throw new HttpError(400, 'Invalid shipping charge received');
  }

  const totalAmount = round2(subtotal + shippingCharge);

  // Guest order ke liye secure access token generate hoga.
  const isGuest = !req.user;

  const guestAccessToken = isGuest
    ? crypto.randomBytes(32).toString('hex')
    : null;

  const order = await Order.create({
    user: req.user?._id || null,

    ...(isGuest && {
      guestAccessTokenHash: hashGuestToken(guestAccessToken),

      guestDetails: {
        name: shippingAddress.fullName.trim(),
        phone: shippingAddress.phone.trim(),
        email: String(customerEmail || '').trim().toLowerCase(),
      },
    }),

    items: lines,

    shippingAddress: {
      fullName: shippingAddress.fullName.trim(),
      phone: shippingAddress.phone.trim(),
      line1: shippingAddress.line1.trim(),
      line2: String(shippingAddress.line2 || '').trim(),
      city: shippingAddress.city.trim(),
      state: shippingAddress.state.trim(),
      pincode: shippingAddress.pincode.trim(),
    },

    gstNumber: '',
    notes: notes || '',
    subtotal,
    gstAmount,
    shippingCharge,
    totalAmount,
    paymentMethod,

    payment: {
      method: paymentMethod,
      status: 'pending',
    },

    shipping: {
      provider: 'nimbuspost',
      shippingCharge,
      courierName: shippingQuote.courierName || '',
      status: 'pending',
    },

    shippingQuote,
    challanNo: await nextChallanNo(),
  });

  res.status(201).json({
    success: true,
    order,

    // Frontend ko guest token milega, jise browser mein save karna hai.
    ...(isGuest && { guestAccessToken }),
  });
});

// GET /api/orders/my
export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({
    user: req.user._id,
  }).sort({ createdAt: -1 });

  res.json({ success: true, orders });
});

// GET /api/orders/:id
export const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .select('+guestAccessTokenHash');

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  const allowed =
    req.user?.role === 'admin' ||
    await verifyOrderAccess(order, req);

  if (!allowed) {
    throw new HttpError(403, 'Order access denied');
  }

  res.json({ success: true, order });
});

// GET /api/orders/:id/challan
export const downloadChallan = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .select('+guestAccessTokenHash');

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  const allowed =
    req.user?.role === 'admin' ||
    await verifyOrderAccess(order, req);

  if (!allowed) {
    throw new HttpError(403, 'Order access denied');
  }

  res.setHeader('Content-Type', 'application/pdf');

  res.setHeader(
    'Content-Disposition',
    `inline; filename="challan-${String(order.challanNo || order._id).replace(/\//g, '-')}.pdf"`
  );

  generateChallan(order, res);
});

// GET /api/orders
export const getAllOrders = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 30 } = req.query;

  const filter = status ? { orderStatus: status } : {};

  const pg = Math.max(1, parseInt(page, 10) || 1);
  const lm = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email phone businessName')
      .sort({ createdAt: -1 })
      .skip((pg - 1) * lm)
      .limit(lm),

    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    orders,
    total,
    page: pg,
    pages: Math.ceil(total / lm),
  });
});

// PUT /api/orders/:id/status
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { orderStatus } = req.body;

  const allowed = Order.schema.path('orderStatus').enumValues;

  if (!allowed.includes(orderStatus)) {
    throw new HttpError(
      400,
      `orderStatus must be one of: ${allowed.join(', ')}`
    );
  }

  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { orderStatus },
    { new: true, runValidators: true }
  );

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  res.json({ success: true, order });
});