import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      index: true,
    },

    purpose: {
      type: String,
      required: true,
      enum: [
        'customer_login',
        'admin_login',
        'checkout',
        'phone_verification',
      ],
      index: true,
    },

    otpHash: {
      type: String,
      required: [true, 'OTP hash is required'],
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    maxAttempts: {
      type: Number,
      default: 5,
      min: 1,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    isUsed: {
      type: Boolean,
      default: false,
    },

    usedAt: {
      type: Date,
      default: null,
    },

    resendCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastSentAt: {
      type: Date,
      default: Date.now,
    },

    ipAddress: {
      type: String,
      default: '',
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

// AUTOMATIC OTP EXPIRY
otpSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

// PHONE AND PURPOSE SEARCH
otpSchema.index({
  phone: 1,
  purpose: 1,
  createdAt: -1,
});

const Otp =
  mongoose.models.Otp ||
  mongoose.model('Otp', otpSchema);

export default Otp;