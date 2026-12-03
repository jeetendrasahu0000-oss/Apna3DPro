
import mongoose from 'mongoose';

const otpVerificationSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
    },

    otpHash: {
      type: String,
      required: true,
      select: false,
    },

    purpose: {
      type: String,
      enum: ['login', 'signup', 'admin-login'],
      default: 'login',
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    requestId: {
      type: String,
      default: '',
    },

    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// One OTP record per phone and purpose.
otpVerificationSchema.index(
  { phone: 1, purpose: 1 },
  { unique: true }
);

const OTPVerification =
  mongoose.models.OTPVerification ||
  mongoose.model('OTPVerification', otpVerificationSchema);

export default OTPVerification;
