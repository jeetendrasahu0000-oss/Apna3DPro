import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// ADDRESS SCHEMA
const addressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    addressLine1: {
      type: String,
      required: true,
      trim: true,
    },

    addressLine2: {
      type: String,
      trim: true,
      default: '',
    },

    landmark: {
      type: String,
      trim: true,
      default: '',
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    district: {
      type: String,
      trim: true,
      default: '',
    },

    state: {
      type: String,
      required: true,
      trim: true,
    },

    postalCode: {
      type: String,
      required: true,
      trim: true,
      match: [/^[0-9]{6}$/, 'Invalid 6-digit pincode'],
    },

    country: {
      type: String,
      default: 'India',
      trim: true,
    },

    addressType: {
      type: String,
      enum: ['home', 'work', 'other'],
      default: 'home',
    },

    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// WISHLIST SCHEMA
const wishlistSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },

    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: false,
  }
);

// CART SCHEMA
const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },

    size: {
      type: String,
      trim: true,
      default: '',
    },

    upperSize: {
      type: String,
      trim: true,
      default: '',
    },

    bottomSize: {
      type: String,
      trim: true,
      default: '',
    },

    color: {
      name: {
        type: String,
        default: '',
      },

      slug: {
        type: String,
        default: '',
      },

      hex: {
        type: String,
        default: '',
      },
    },

    variantId: {
      type: String,
      default: '',
    },

    priceAtAdd: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// SAVED PAYMENT METHOD SCHEMA
const paymentMethodSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ['razorpay'],
      required: true,
    },

    providerCustomerId: {
      type: String,
      default: '',
    },

    providerPaymentMethodId: {
      type: String,
      default: '',
      select: false,
    },

    cardBrand: {
      type: String,
      default: '',
    },

    last4: {
      type: String,
      maxlength: 4,
      default: '',
    },

    expiryMonth: {
      type: Number,
      min: 1,
      max: 12,
    },

    expiryYear: {
      type: Number,
    },

    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// USER SCHEMA
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: undefined,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },

    phone: {
      type: String,
      trim: true,
      default: undefined,
    },

    profile: {
      avatar: {
        type: String,
        default: '',
      },

      dateOfBirth: {
        type: Date,
        default: null,
      },

      gender: {
        type: String,
        enum: ['male', 'female', 'other', 'prefer_not_to_say'],
        default: 'prefer_not_to_say',
      },
    },

    // AUTHENTICATION
    googleId: {
      type: String,
      select: false,
    },

    password: {
      type: String,
      minlength: 6,
      select: false,
    },

    authProviders: {
      type: [
        {
          type: String,
          enum: ['google', 'phone', 'password'],
        },
      ],
      default: [],
    },

    phoneVerifiedAt: {
      type: Date,
      default: null,
    },

    emailVerifiedAt: {
      type: Date,
      default: null,
    },

    // ROLE AND ACCOUNT STATUS
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer',
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // BUSINESS DETAILS
    businessName: {
      type: String,
      trim: true,
      default: '',
    },

    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },

    // CUSTOMER DATA
    addresses: {
      type: [addressSchema],
      default: [],
    },

    wishlist: {
      type: [wishlistSchema],
      default: [],
    },

    cart: {
      items: {
        type: [cartItemSchema],
        default: [],
      },
    },

    savedPaymentMethods: {
      type: [paymentMethodSchema],
      default: [],
      select: false,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// CONTACT VALIDATION
userSchema.pre('validate', function () {
  if (!this.email && !this.phone && !this.googleId) {
    this.invalidate(
      'phone',
      'At least one contact or Google account is required.'
    );
  }

  if (this.role === 'admin') {
    if (!this.phone) {
      this.invalidate(
        'phone',
        'Admin mobile number is required.'
      );
    }

    if (!this.phoneVerifiedAt) {
      this.invalidate(
        'phoneVerifiedAt',
        'Admin mobile number must be verified.'
      );
    }

    if (this.password) {
      this.invalidate(
        'password',
        'Admin password login is not allowed.'
      );
    }
  }
});

// PASSWORD ENCRYPTION
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

// PASSWORD VERIFICATION
userSchema.methods.matchPassword = async function (plainPassword) {
  if (!this.password) {
    return false;
  }

  return bcrypt.compare(plainPassword, this.password);
};

// UNIQUE EMAIL INDEX
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: 'string' },
    },
  }
);

// UNIQUE PHONE INDEX
userSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: {
      phone: { $type: 'string' },
    },
  }
);

// UNIQUE GOOGLE ID INDEX
userSchema.index(
  { googleId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      googleId: { $type: 'string' },
    },
  }
);

// HIDE SENSITIVE INFORMATION
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.googleId;
    delete ret.__v;

    if (ret.savedPaymentMethods) {
      ret.savedPaymentMethods = ret.savedPaymentMethods.map(
        (method) => {
          const safeMethod = { ...method };

          delete safeMethod.providerPaymentMethodId;

          return safeMethod;
        }
      );
    }

    return ret;
  },
});

// CREATE OR REUSE USER MODEL
const User =
  mongoose.models.User ||
  mongoose.model('User', userSchema);

// ES MODULE DEFAULT EXPORT
export default User;