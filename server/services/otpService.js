import crypto from 'crypto';
import Otp from '../models/Otp.js';

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_RESENDS = 5;

const ALLOWED_PURPOSES = [
  'customer_login',
  'admin_login',
  'checkout',
  'phone_verification',
];

export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

function getOtpSecret() {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('OTP_SECRET or JWT_SECRET is not configured');
  }

  return secret;
}

function generateOtp() {
  return crypto
    .randomInt(0, 1000000)
    .toString()
    .padStart(OTP_LENGTH, '0');
}

function hashOtp(phone, purpose, otp) {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${normalizePhone(phone)}:${purpose}:${otp}`)
    .digest('hex');
}

function compareOtp(phone, purpose, otp, storedHash) {
  const submittedHash = Buffer.from(
    hashOtp(phone, purpose, otp),
    'hex'
  );

  const savedHash = Buffer.from(storedHash || '', 'hex');

  if (submittedHash.length !== savedHash.length) {
    return false;
  }

  return crypto.timingSafeEqual(submittedHash, savedHash);
}

function validatePurpose(purpose) {
  if (!ALLOWED_PURPOSES.includes(purpose)) {
    throw new Error('Invalid OTP purpose');
  }
}

function validatePhone(phone) {
  const normalized = normalizePhone(phone);

  if (!/^[6-9]\d{9}$/.test(normalized)) {
    throw new Error('Please enter a valid 10-digit mobile number');
  }

  return normalized;
}

// CREATE AND SAVE OTP
export async function createOtp({
  phone,
  purpose,
  ipAddress = '',
}) {
  const normalizedPhone = validatePhone(phone);
  validatePurpose(purpose);

  const now = new Date();

  const previousOtp = await Otp.findOne({
    phone: normalizedPhone,
    purpose,
    isUsed: false,
    expiresAt: { $gt: now },
  }).sort({ createdAt: -1 });

  if (previousOtp) {
    const elapsedSeconds =
      (now.getTime() - previousOtp.lastSentAt.getTime()) / 1000;

    if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
      throw new Error(
        `Please wait ${Math.ceil(
          RESEND_COOLDOWN_SECONDS - elapsedSeconds
        )} seconds before requesting another OTP`
      );
    }

    if (previousOtp.resendCount >= MAX_RESENDS) {
      throw new Error('Maximum OTP resend limit reached');
    }

    previousOtp.isUsed = true;
    previousOtp.usedAt = now;

    await previousOtp.save();
  }

  const otp = generateOtp();
  const otpHash = hashOtp(normalizedPhone, purpose, otp);

  const otpRecord = await Otp.create({
    phone: normalizedPhone,
    purpose,
    otpHash,
    expiresAt: new Date(
      now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000
    ),
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    resendCount: previousOtp
      ? previousOtp.resendCount + 1
      : 0,
    lastSentAt: now,
    ipAddress,
  });

  return {
    otp,
    otpId: otpRecord._id,
    expiresIn: OTP_EXPIRY_MINUTES * 60,
  };
}

// VERIFY OTP
export async function verifyOtp({
  phone,
  purpose,
  otp,
}) {
  const normalizedPhone = validatePhone(phone);
  validatePurpose(purpose);

  const submittedOtp = String(otp || '').trim();

  if (!/^\d{6}$/.test(submittedOtp)) {
    throw new Error('Please enter a valid 6-digit OTP');
  }

  const otpRecord = await Otp.findOne({
    phone: normalizedPhone,
    purpose,
    isUsed: false,
    expiresAt: { $gt: new Date() },
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });

  if (!otpRecord) {
    throw new Error(
      'OTP expired or not found. Please request a new OTP'
    );
  }

  if (otpRecord.attempts >= otpRecord.maxAttempts) {
    otpRecord.isUsed = true;
    otpRecord.usedAt = new Date();

    await otpRecord.save();

    throw new Error('Maximum OTP verification attempts reached');
  }

  const isValid = compareOtp(
    normalizedPhone,
    purpose,
    submittedOtp,
    otpRecord.otpHash
  );

  if (!isValid) {
    otpRecord.attempts += 1;

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      otpRecord.isUsed = true;
      otpRecord.usedAt = new Date();
    }

    await otpRecord.save();

    throw new Error('Incorrect OTP');
  }

  otpRecord.isVerified = true;
  otpRecord.verifiedAt = new Date();
  otpRecord.isUsed = true;
  otpRecord.usedAt = new Date();

  await otpRecord.save();

  return {
    verified: true,
    phone: normalizedPhone,
    purpose,
    verifiedAt: otpRecord.verifiedAt,
  };
}