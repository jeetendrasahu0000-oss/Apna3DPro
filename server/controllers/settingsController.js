import StoreSettings from '../models/StoreSettings.js';

const DEFAULT_SETTINGS = {
  storeName: 'APNA MENS WEAR',
  email: '',
  phone: '',
  address: '',
  currency: 'INR',
  shippingCharge: 0,
  freeShipping: false,
  returnPolicy: 'No return policy.',
  deliveryNote: 'Delivery charges apply on all orders.',
  instagram: '',
  facebook: '',
};

const ALLOWED_FIELDS = [
  'storeName',
  'email',
  'phone',
  'address',
  'currency',
  'shippingCharge',
  'deliveryNote',
  'instagram',
  'facebook',
];

export async function getSettings(req, res, next) {
  try {
    let settings = await StoreSettings.findOne();

    if (!settings) {
      settings = await StoreSettings.create(DEFAULT_SETTINGS);
    }

    res.json({
      success: true,
      settings,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const updates = {};

    for (const field of ALLOWED_FIELDS) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (
      updates.shippingCharge !== undefined &&
      (
        !Number.isFinite(Number(updates.shippingCharge)) ||
        Number(updates.shippingCharge) < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Shipping charge must be a valid non-negative number.',
      });
    }

    if (updates.currency && updates.currency !== 'INR') {
      return res.status(400).json({
        success: false,
        message: 'Only INR currency is supported.',
      });
    }

    if (updates.email) {
      updates.email = String(updates.email).trim().toLowerCase();
    }

    if (updates.shippingCharge !== undefined) {
      updates.shippingCharge = Number(updates.shippingCharge);
    }

    let settings = await StoreSettings.findOne();

    if (!settings) {
      settings = new StoreSettings(DEFAULT_SETTINGS);
    }

    Object.assign(settings, updates);

    // Store policy: no free delivery and no returns.
    settings.freeShipping = false;
    settings.returnPolicy = 'No return policy.';

    await settings.save();

    res.json({
      success: true,
      message: 'Store settings updated successfully.',
      settings,
    });
  } catch (error) {
    next(error);
  }
}