
import crypto from 'crypto';

import User from '../models/User.js';
import OTPVerification from '../models/OTPVerification.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendToken } from '../utils/generateToken.js';

const OTP_EXPIRY_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;

// ---------------------------------------------
// PHONE NORMALIZATION
// ---------------------------------------------

const normalizePhone = (value) => {
  let phone = String(value || '').replace(/\D/g, '');

  if (phone.startsWith('91') && phone.length === 12) {
    phone = phone.slice(2);
  }

  if (!/^[6-9]\d{9}$/.test(phone)) {
    throw new HttpError(400, 'Please enter a valid 10-digit mobile number');
  }

  return phone;
};

// ---------------------------------------------
// AUTHORIZED ADMIN PHONES
// ---------------------------------------------

const getAdminPhones = () => {
  return String(process.env.ADMIN_PHONES || '')
    .split(',')
    .map((phone) => phone.replace(/\D/g, ''))
    .map((phone) => {
      if (phone.startsWith('91') && phone.length === 12) {
        return phone.slice(2);
      }
      return phone;
    })
    .filter((phone) => /^[6-9]\d{9}$/.test(phone));
};

const isAuthorizedAdminPhone = (phone) => {
  return getAdminPhones().includes(phone);
};

// ---------------------------------------------
// OTP HASH
// ---------------------------------------------

const hashOTP = (phone, otp) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new HttpError(500, 'Server security configuration is missing');
  }

  return crypto
    .createHmac('sha256', secret)
    .update(`${phone}:${otp}`)
    .digest('hex');
};

// ---------------------------------------------
// SEND OTP THROUGH APITXT
// ---------------------------------------------

const deliverOTP = async (phone, purpose) => {
  const authKey = process.env.APITXT_AUTH_KEY;

  if (!authKey) {
    throw new HttpError(503, 'OTP service is not configured');
  }

  const existingOTP = await OTPVerification.findOne({ phone, purpose });

  if (existingOTP) {
    const elapsedSeconds =
      (Date.now() - existingOTP.createdAt.getTime()) / 1000;

    if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
      const remaining = Math.ceil(
        RESEND_COOLDOWN_SECONDS - elapsedSeconds
      );

      throw new HttpError(
        429,
        `Please wait ${remaining} seconds before requesting another OTP`
      );
    }
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashOTP(phone, otp);

  const expiresAt = new Date(
    Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
  );

  const formData = new URLSearchParams({
    authkey: authKey,
    mobile: phone,
    otp,
    country: '91',
    channel: 'sms',
  });

  if (process.env.APITXT_TEMPLATE_ID) {
    formData.set('template_id', process.env.APITXT_TEMPLATE_ID);
  }

  let apiResponse;

  try {
    const response = await fetch('https://apitxt.com/api/sendOTP', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData,
      signal: AbortSignal.timeout(15000),
    });

    apiResponse = await response.json();

    if (!response.ok || apiResponse.status !== 'success') {
      throw new Error('OTP provider rejected request');
    }
  } catch {
    throw new HttpError(502, 'Unable to send OTP. Please try again.');
  }

  await OTPVerification.findOneAndUpdate(
    { phone, purpose },
    {
      $set: {
        otpHash,
        expiresAt,
        attempts: 0,
        verifiedAt: null,
        isUsed: false,
        requestId: apiResponse.data?.request_id || '',
      },
      $setOnInsert: {
        phone,
        purpose,
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );

  return {
    success: true,
    message: 'OTP sent successfully',
    expiresIn: OTP_EXPIRY_MINUTES * 60,
    resendAfter: RESEND_COOLDOWN_SECONDS,
  };
};

// ---------------------------------------------
// VERIFY OTP RECORD
// ---------------------------------------------

const verifyOTPRecord = async (phone, otp, purpose) => {
  if (!/^\d{6}$/.test(otp)) {
    throw new HttpError(400, 'Please enter a valid 6-digit OTP');
  }

  const record = await OTPVerification.findOne({
    phone,
    purpose,
    isUsed: false,
  }).select('+otpHash');

  if (!record) {
    throw new HttpError(400, 'OTP not found or already used');
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    throw new HttpError(400, 'OTP has expired. Please request a new OTP');
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    throw new HttpError(429, 'Too many incorrect attempts. Request a new OTP');
  }

  const submittedHash = hashOTP(phone, otp);
  const expected = Buffer.from(record.otpHash, 'hex');
  const submitted = Buffer.from(submittedHash, 'hex');

  const isValid =
    expected.length === submitted.length &&
    crypto.timingSafeEqual(expected, submitted);

  if (!isValid) {
    const updatedRecord = await OTPVerification.findOneAndUpdate(
      {
        _id: record._id,
        isUsed: false,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: MAX_OTP_ATTEMPTS },
      },
      { $inc: { attempts: 1 } },
      { new: true }
    );

    if (!updatedRecord) {
      throw new HttpError(
        429,
        'OTP expired or maximum attempts reached. Request a new OTP'
      );
    }

    throw new HttpError(400, 'Incorrect OTP');
  }

  const consumedOTP = await OTPVerification.findOneAndUpdate(
    {
      _id: record._id,
      isUsed: false,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_OTP_ATTEMPTS },
      otpHash: record.otpHash,
    },
    {
      $set: {
        isUsed: true,
        verifiedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!consumedOTP) {
    throw new HttpError(
      400,
      'OTP expired or already used. Please request a new OTP'
    );
  }
};

// ---------------------------------------------
// CUSTOMER: SEND OTP
// POST /api/otp/send
// ---------------------------------------------

export const sendOTP = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const purpose = req.body.purpose || 'login';

  if (!['login', 'signup'].includes(purpose)) {
    throw new HttpError(400, 'Invalid OTP purpose');
  }

  const existingUser = await User.findOne({ phone });

  if (purpose === 'signup' && existingUser) {
    throw new HttpError(409, 'Mobile number already registered');
  }

  if (purpose === 'login' && !existingUser) {
    throw new HttpError(404, 'No account found with this mobile number');
  }

  if (existingUser?.isActive === false) {
    throw new HttpError(403, 'Your account has been disabled');
  }

  if (existingUser?.role === 'admin') {
    throw new HttpError(403, 'Please use the Admin Login');
  }

  const result = await deliverOTP(phone, purpose);
  res.status(200).json(result);
});

// ---------------------------------------------
// CUSTOMER: VERIFY OTP
// POST /api/otp/verify
// ---------------------------------------------

export const verifyOTP = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const otp = String(req.body.otp || '').trim();
  const purpose = req.body.purpose || 'login';
  const name = String(req.body.name || '').trim();

  if (!['login', 'signup'].includes(purpose)) {
    throw new HttpError(400, 'Invalid OTP purpose');
  }

  if (purpose === 'signup' && !name) {
    throw new HttpError(400, 'Name is required for signup');
  }

  const existingUser = await User.findOne({ phone });

  if (existingUser?.role === 'admin') {
    throw new HttpError(403, 'Please use the Admin Login');
  }

  if (purpose === 'login' && !existingUser) {
    throw new HttpError(404, 'No account found with this mobile number');
  }

  if (purpose === 'signup' && existingUser) {
    throw new HttpError(409, 'Mobile number already registered');
  }

  if (existingUser?.isActive === false) {
    throw new HttpError(403, 'Your account has been disabled');
  }

  await verifyOTPRecord(phone, otp, purpose);

  let user = existingUser;

  if (purpose === 'signup') {
    try {
      user = await User.create({
        name,
        phone,
        role: 'customer',
        authProviders: ['phone'],
        phoneVerifiedAt: new Date(),
        lastLoginAt: new Date(),
      });
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpError(409, 'Mobile number already registered');
      }
      throw error;
    }
  } else {
    user.phoneVerifiedAt = user.phoneVerifiedAt || new Date();

    if (!user.authProviders.includes('phone')) {
      user.authProviders.push('phone');
    }

    user.lastLoginAt = new Date();
    await user.save();
  }

  sendToken(res, user);
});

// ---------------------------------------------
// ADMIN: SEND OTP
// POST /api/otp/admin/send
// ---------------------------------------------

export const sendAdminOTP = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);

  if (!isAuthorizedAdminPhone(phone)) {
    throw new HttpError(403, 'This mobile number is not authorized for admin login');
  }

  const user = await User.findOne({ phone, role: 'admin' });

  if (!user) {
    throw new HttpError(403, 'Admin account is not configured for this mobile number');
  }

  if (user.isActive === false) {
    throw new HttpError(403, 'Your admin account has been disabled');
  }

  const result = await deliverOTP(phone, 'admin-login');
  res.status(200).json(result);
});

// ---------------------------------------------
// ADMIN: VERIFY OTP
// POST /api/otp/admin/verify
// ---------------------------------------------

export const verifyAdminOTP = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const otp = String(req.body.otp || '').trim();

  if (!isAuthorizedAdminPhone(phone)) {
    throw new HttpError(403, 'This mobile number is not authorized for admin login');
  }

  let user = await User.findOne({ phone, role: 'admin' });

  if (!user) {
    throw new HttpError(403, 'Admin account is not configured for this mobile number');
  }

  if (user.isActive === false) {
    throw new HttpError(403, 'Your admin account has been disabled');
  }

  await verifyOTPRecord(phone, otp, 'admin-login');

  user.phoneVerifiedAt = user.phoneVerifiedAt || new Date();

  if (!user.authProviders.includes('phone')) {
    user.authProviders.push('phone');
  }

  user.lastLoginAt = new Date();
  await user.save();

  sendToken(res, user);
});
