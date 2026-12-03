import mongoose from 'mongoose';

const storeSettingsSchema = new mongoose.Schema(
  {
    storeName: {
      type: String,
      default: 'APNA MENS WEAR',
      trim: true,
    },

    email: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
    },

    phone: {
      type: String,
      default: '',
      trim: true,
    },

    address: {
      type: String,
      default: '',
      trim: true,
    },

    currency: {
      type: String,
      default: 'INR',
      enum: ['INR'],
    },

    shippingCharge: {
      type: Number,
      default: 0,
      min: 0,
    },

    freeShipping: {
      type: Boolean,
      default: false,
      immutable: true,
    },

    returnPolicy: {
      type: String,
      default: 'No return policy.',
      immutable: true,
    },

    deliveryNote: {
      type: String,
      default: 'Delivery charges apply on all orders.',
    },

    instagram: {
      type: String,
      default: '',
      trim: true,
    },

    facebook: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

const StoreSettings = mongoose.model(
  'StoreSettings',
  storeSettingsSchema
);

export default StoreSettings;