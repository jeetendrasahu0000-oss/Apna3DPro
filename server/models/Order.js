import mongoose from 'mongoose';

export const SIZE_KEYS = [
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

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    line1: {
      type: String,
      required: true,
      trim: true,
    },
    line2: {
      type: String,
      default: '',
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    pincode: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    colorName: {
      type: String,
      default: '',
    },
    colorSlug: {
      type: String,
      default: '',
    },
    image: {
      type: String,
      default: '',
    },
    sizeBreakup: {
      type: Map,
      of: Number,
      default: {},
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    gstRate: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: true }
);

const shippingSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      default: 'shiprocket',
    },
    shipmentId: {
      type: String,
      default: '',
    },
    orderId: {
      type: String,
      default: '',
    },
    awbCode: {
      type: String,
      default: '',
    },
    courierName: {
      type: String,
      default: '',
    },
    trackingUrl: {
      type: String,
      default: '',
    },
    shippingCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    estimatedDelivery: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      default: 'pending',
    },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ['cod', 'razorpay'],
      default: 'cod',
    },
    status: {
      type: String,
      enum: [
        'pending',
        'paid',
        'failed',
        'refunded',
      ],
      default: 'pending',
    },
    razorpayOrderId: {
      type: String,
      default: '',
    },
    razorpayPaymentId: {
      type: String,
      default: '',
    },
    razorpaySignature: {
      type: String,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) =>
          Array.isArray(items) && items.length > 0,
        message: 'Order must contain at least one item',
      },
    },

    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },

    gstNumber: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
    },

    notes: {
      type: String,
      default: '',
      trim: true,
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    shippingCharge: {
      type: Number,
      default: 0,
      min: 0,
    },

    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    paymentMethod: {
      type: String,
      enum: ['cod', 'razorpay'],
      default: 'cod',
    },

    paymentStatus: {
      type: String,
      enum: [
        'pending',
        'paid',
        'failed',
        'refunded',
      ],
      default: 'pending',
    },

    payment: {
      type: paymentSchema,
      default: () => ({}),
    },

    shipping: {
      type: shippingSchema,
      default: () => ({}),
    },

    shippingQuote: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    orderStatus: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'processing',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'returned',
      ],
      default: 'pending',
      index: true,
    },

    challanNo: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    cancellationReason: {
      type: String,
      default: '',
    },

    adminNotes: {
      type: String,
      default: '',
    },

    guestDetails: {
      name: {
        type: String,
        default: '',
      },
      phone: {
        type: String,
        default: '',
      },
      email: {
        type: String,
        default: '',
      },
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });

const Order =
  mongoose.models.Order ||
  mongoose.model('Order', orderSchema);

export default Order;