import Order from '../models/Order.js';

import Product, {
  UPPER_BODY_SIZES,
  BOTTOM_BODY_SIZES,
} from '../models/Product.js';

import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import generateChallan from '../utils/generateChallan.js';

// ---------------------------------------------
// CONSTANTS
// ---------------------------------------------

const SIZE_KEYS = [
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '28',
  '30',
  '32',
  '34',
  '36',
];

const ADDRESS_FIELDS = [
  'fullName',
  'phone',
  'line1',
  'city',
  'state',
  'pincode',
];

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const gstRateFor = (price) => (price <= 1000 ? 5 : 12);

const round2 = (number) =>
  Math.round(number * 100) / 100;

// ---------------------------------------------
// PRODUCT IMAGE HELPER
// ---------------------------------------------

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

// ---------------------------------------------
// GENERATE CHALLAN NUMBER
// ---------------------------------------------

async function nextChallanNo() {
  const year = new Date().getFullYear();

  const count = await Order.countDocuments({
    challanNo: new RegExp(`^KS/${year}/`),
  });

  return `KS/${year}/${String(count + 1).padStart(5, '0')}`;
}

// ---------------------------------------------
// POST /api/orders
// CREATE ORDER
// ---------------------------------------------

export const createOrder = asyncHandler(async (req, res) => {
  const {
    items,
    shippingAddress,
    gstNumber,
    notes,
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

  if (
    gstNumber &&
    !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(gstNumber)
  ) {
    throw new HttpError(400, 'Invalid GSTIN');
  }

  const lines = [];
  const productQuantities = new Map();

  // ---------------------------------------------
  // VALIDATE CART ITEMS
  // ---------------------------------------------

  for (const item of items) {
    if (!item.productId || !item.colorSlug) {
      throw new HttpError(
        400,
        'Invalid product information in cart'
      );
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

    // ---------------------------------------------
    // SIZE VALIDATION
    // ---------------------------------------------

    for (const key of SIZE_KEYS) {
      const rawValue = item.sizeBreakup?.[key] ?? 0;
      const value = Number(rawValue);

      if (!Number.isInteger(value) || value < 0) {
        throw new HttpError(
          400,
          `Invalid quantity for size ${key}`
        );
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

      if (isUpperSize) {
        upperQty += value;
      }

      if (isBottomSize) {
        bottomQty += value;
      }
    }

    // ---------------------------------------------
    // QUANTITY CALCULATION
    // ---------------------------------------------

    let qty;

    if (isCordSet) {
      if (upperQty === 0 || bottomQty === 0) {
        throw new HttpError(
          400,
          `${product.name}: select both upper and bottom sizes`
        );
      }

      if (upperQty !== bottomQty) {
        throw new HttpError(
          400,
          `${product.name}: upper and bottom size quantities must be equal`
        );
      }

      qty = upperQty;
    } else if (isBottomProduct) {
      qty = bottomQty;
    } else {
      qty = upperQty;
    }

    const minimumQty = Math.max(
      1,
      Number(product.moq) || 1
    );

    if (qty < minimumQty) {
      throw new HttpError(
        400,
        `${product.name} (${color.name}): minimum order is ${minimumQty} piece(s), you chose ${qty}`
      );
    }

    // ---------------------------------------------
    // PRODUCT QUANTITY TRACKING
    // ---------------------------------------------

    const productKey = String(product._id);

    productQuantities.set(
      productKey,
      (productQuantities.get(productKey) || 0) + qty
    );

    // ---------------------------------------------
    // PRODUCT IMAGE
    // ---------------------------------------------

    const productImage = getProductImage(
      product,
      color.slug
    );

    // ---------------------------------------------
    // ORDER ITEM
    // ---------------------------------------------

    lines.push({
      product: product._id,
      name: product.name,
      colorName: color.name,
      colorSlug: color.slug,

      // Save actual product image
      image: productImage,

      sizeBreakup,
      qty,
      price: product.pricePerPiece,
      gstRate: gstRateFor(product.pricePerPiece),
    });
  }

  // ---------------------------------------------
  // CHECK AVAILABLE STOCK
  // ---------------------------------------------

  for (const [productId, requestedQty] of productQuantities) {
    const product = await Product.findById(productId).select(
      'name stock'
    );

    if (!product) {
      throw new HttpError(
        400,
        'A product in your cart is no longer available'
      );
    }

    const availableStock = Number(product.stock);

    if (
      !Number.isFinite(availableStock) ||
      availableStock < 0
    ) {
      throw new HttpError(
        400,
        `Stock information is unavailable for ${product.name}`
      );
    }

    if (requestedQty > availableStock) {
      throw new HttpError(
        400,
        `Only ${availableStock} pieces of ${product.name} are currently available. You requested ${requestedQty}.`
      );
    }
  }

  // ---------------------------------------------
  // CALCULATE TOTALS
  // ---------------------------------------------

  const subtotal = round2(
    lines.reduce(
      (sum, line) => sum + line.qty * line.price,
      0
    )
  );

  const gstAmount = round2(
    lines.reduce(
      (sum, line) =>
        sum + (line.qty * line.price * line.gstRate) / 100,
      0
    )
  );

  const totalAmount = round2(
    subtotal + gstAmount
  );

  // ---------------------------------------------
  // CREATE ORDER
  // ---------------------------------------------

  const order = await Order.create({
    user: req.user._id,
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

    gstNumber: gstNumber || req.user.gstNumber || '',
    notes: notes || '',
    subtotal,
    gstAmount,
    totalAmount,
    paymentMethod,
    challanNo: await nextChallanNo(),
  });

  res.status(201).json({
    success: true,
    order,
  });
});

// ---------------------------------------------
// GET /api/orders/my
// CUSTOMER ORDERS WITH PRODUCT IMAGES
// ---------------------------------------------

export const getMyOrders = asyncHandler(async (req, res) => {
  // Fetch customer orders
  const orders = await Order.find({
    user: req.user._id,
  }).sort({ createdAt: -1 });

  // ---------------------------------------------
  // COLLECT PRODUCT IDS
  // ---------------------------------------------

  const productIds = [
    ...new Set(
      orders.flatMap((order) =>
        order.items
          .map((item) => item.product?.toString())
          .filter(Boolean)
      )
    ),
  ];

  // ---------------------------------------------
  // FETCH PRODUCTS
  // ---------------------------------------------

  const products = productIds.length
    ? await Product.find({
        _id: { $in: productIds },
      })
        .select('colors primaryImage images')
        .lean()
    : [];

  // ---------------------------------------------
  // PRODUCT LOOKUP MAP
  // ---------------------------------------------

  const productMap = new Map(
    products.map((product) => [
      String(product._id),
      product,
    ])
  );

  // ---------------------------------------------
  // ADD PRODUCT IMAGES TO OLD ORDERS
  // ---------------------------------------------

  const formattedOrders = orders.map((order) => {
    const orderObject = order.toObject();

    orderObject.items = orderObject.items.map((item) => {
      const product = productMap.get(
        String(item.product)
      );

      // Existing saved image gets priority.
      // If empty, fetch current product image.
      const image =
        item.image ||
        getProductImage(product, item.colorSlug);

      return {
        ...item,
        image,
      };
    });

    return orderObject;
  });

  res.json({
    success: true,
    orders: formattedOrders,
  });
});

// ---------------------------------------------
// LOAD OWN ORDER
// ---------------------------------------------

async function loadOwnOrder(req) {
  const order = await Order.findById(req.params.id).populate(
    'user',
    'name email phone businessName gstNumber'
  );

  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  const isOwner =
    String(order.user._id) === String(req.user._id);

  if (!isOwner && req.user.role !== 'admin') {
    throw new HttpError(403, 'Not allowed');
  }

  return order;
}

// ---------------------------------------------
// GET /api/orders/:id
// ---------------------------------------------

export const getOrder = asyncHandler(async (req, res) => {
  const order = await loadOwnOrder(req);

  res.json({
    order,
  });
});

// ---------------------------------------------
// GET /api/orders/:id/challan
// ---------------------------------------------

export const downloadChallan = asyncHandler(
  async (req, res) => {
    const order = await loadOwnOrder(req);

    res.setHeader(
      'Content-Type',
      'application/pdf'
    );

    res.setHeader(
      'Content-Disposition',
      `inline; filename="challan-${order.challanNo.replace(/\//g, '-')}.pdf"`
    );

    generateChallan(order, res);
  }
);

// ---------------------------------------------
// GET /api/orders
// ADMIN ORDERS
// ---------------------------------------------

// ---------------------------------------------
// GET /api/orders
// ADMIN ORDERS WITH PRODUCT IMAGES
// ---------------------------------------------

export const getAllOrders = asyncHandler(
  async (req, res) => {
    const {
      status,
      page = 1,
      limit = 30,
    } = req.query;

    const filter = status
      ? { orderStatus: status }
      : {};

    const pg = Math.max(
      1,
      parseInt(page, 10) || 1
    );

    const lm = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 30)
    );

    // Fetch orders and total count
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate(
          'user',
          'name email phone businessName'
        )
        .sort({ createdAt: -1 })
        .skip((pg - 1) * lm)
        .limit(lm),

      Order.countDocuments(filter),
    ]);

    // Collect all product IDs from orders
    const productIds = [
      ...new Set(
        orders.flatMap((order) =>
          order.items
            .map((item) => item.product?.toString())
            .filter(Boolean)
        )
      ),
    ];

    // Fetch current product images
    const products = productIds.length
      ? await Product.find({
          _id: { $in: productIds },
        })
          .select('colors primaryImage images')
          .lean()
      : [];

    // Create product lookup map
    const productMap = new Map(
      products.map((product) => [
        String(product._id),
        product,
      ])
    );

    // Add images to order items
    const formattedOrders = orders.map((order) => {
      const orderObject = order.toObject();

      orderObject.items = orderObject.items.map((item) => {
        const product = productMap.get(
          String(item.product)
        );

        const image =
          item.image ||
          getProductImage(product, item.colorSlug);

        return {
          ...item,
          image,
        };
      });

      return orderObject;
    });

    res.json({
      success: true,
      orders: formattedOrders,
      total,
      page: pg,
      pages: Math.ceil(total / lm),
    });
  }
);

// ---------------------------------------------
// PUT /api/orders/:id/status
// ADMIN UPDATE ORDER STATUS
// ---------------------------------------------

export const updateOrderStatus = asyncHandler(
  async (req, res) => {
    const { orderStatus } = req.body;

    const allowed =
      Order.schema.path('orderStatus').enumValues;

    if (!allowed.includes(orderStatus)) {
      throw new HttpError(
        400,
        `orderStatus must be one of: ${allowed.join(', ')}`
      );
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!order) {
      throw new HttpError(
        404,
        'Order not found'
      );
    }

    res.json({
      order,
    });
  }
);