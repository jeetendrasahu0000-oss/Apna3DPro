
import User from '../models/User.js';
import { OAuth2Client } from 'google-auth-library';

import {
  createOtp,
  verifyOtp as verifyOtpCode,
  normalizePhone,
} from '../services/otpService.js';

import { sendOtpSms } from '../services/smsService.js';
import { generateAuthToken } from '../services/authTokenService.js';

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

// =====================================
// ADMIN MOBILE NUMBER ALLOWLIST
// =====================================

function getAdminPhones() {
  return String(process.env.ADMIN_PHONES || '')
    .split(',')
    .map((phone) => normalizePhone(phone))
    .filter(Boolean);
}

function isAdminPhone(phone) {
  return getAdminPhones().includes(normalizePhone(phone));
}

// =====================================
// DEVELOPMENT OTP FALLBACK
// =====================================

function canUseDevelopmentOtp() {
  return process.env.NODE_ENV !== 'production';
}

function isSmsConfigured() {
  return Boolean(
    process.env.APITXT_AUTH_KEY &&
    process.env.APITXT_API_KEY &&
    process.env.APITXT_SENDER
  );
}

// =====================================
// SEND OTP
// =====================================

export const sendOtp = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    const purpose = req.body.purpose || 'customer_login';
    const name = String(req.body.name || '').trim();

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid 10-digit mobile number enter karein.',
      });
    }

    // Signup requires a customer name
    if (purpose === 'signup' && !name) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your full name.',
      });
    }

    if (name.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Name cannot exceed 80 characters.',
      });
    }

    // All supported OTP purposes
    const allowedPurposes = [
      'customer_login',
      'signup',
      'admin_login',
      'checkout',
      'phone_verification',
    ];

    if (!allowedPurposes.includes(purpose)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP purpose.',
      });
    }

    // Admin phone authorization
    if (purpose === 'admin_login' && !isAdminPhone(phone)) {
      return res.status(403).json({
        success: false,
        message: 'This mobile number is not authorized for admin login.',
      });
    }

    const existingUser = await User.findOne({ phone });

    if (existingUser && !existingUser.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact support.',
      });
    }

    // Signup cannot be used to access an admin account
    if (purpose === 'signup' && existingUser?.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot use customer signup.',
      });
    }

    const otpData = await createOtp({
      phone,
      purpose,
      ipAddress: req.ip || '',
    });

    let smsSent = false;

    if (isSmsConfigured()) {
      try {
        await sendOtpSms({
          phone,
          otp: otpData.otp,
        });

        smsSent = true;
      } catch (smsError) {
        console.error('OTP SMS failed:', smsError.message);

        if (!canUseDevelopmentOtp()) {
          return res.status(503).json({
            success: false,
            message: 'OTP SMS could not be sent. Please try again.',
          });
        }
      }
    }

    // Development OTP fallback
    if (!smsSent) {
      if (!canUseDevelopmentOtp()) {
        return res.status(503).json({
          success: false,
          message: 'SMS service is not configured.',
        });
      }

      console.log('--------------------------------');
      console.log('APNA MENS WEAR DEVELOPMENT OTP');
      console.log('Mobile:', phone);
      console.log('Purpose:', purpose);
      console.log('OTP:', otpData.otp);
      console.log('--------------------------------');
    }

    return res.status(200).json({
      success: true,
      message: smsSent
        ? 'OTP successfully sent to your mobile.'
        : 'Development OTP generated. Check the backend terminal.',
      expiresIn: otpData.expiresIn,
      resendAfter: 60,
      smsSent,
    });
  } catch (error) {
    console.error('Send OTP Error:', error.message);

    const statusCode =
      error.message.includes('wait') ||
      error.message.includes('resend') ||
      error.message.includes('Maximum')
        ? 429
        : 400;

    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Unable to send OTP.',
    });
  }
};

// =====================================
// FIND OR CREATE CUSTOMER
// =====================================

async function findOrCreateCustomer(phone, name = '') {
  let user = await User.findOne({ phone });

  if (user) {
    if (!user.isActive) {
      throw new Error('Your account is inactive.');
    }

    if (user.role === 'admin') {
      throw new Error(
        'Customer login is not allowed for admin accounts.'
      );
    }

    return user;
  }

  user = await User.create({
    name: String(name || 'Customer').trim().slice(0, 80),
    phone,
    role: 'customer',
    phoneVerifiedAt: new Date(),
    authProviders: ['phone'],
    lastLoginAt: new Date(),
  });

  return user;
}

// =====================================
// VERIFY CUSTOMER / SIGNUP / CHECKOUT OTP
// =====================================

export const verifyOtp = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    const otp = String(req.body.otp || '').trim();
    const purpose = req.body.purpose || 'customer_login';
    const name = String(req.body.name || '').trim();

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid mobile number enter karein.',
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Valid 6-digit OTP enter karein.',
      });
    }

    // Signup is now an accepted verification purpose
    const allowedPurposes = [
      'customer_login',
      'signup',
      'checkout',
      'phone_verification',
    ];

    if (!allowedPurposes.includes(purpose)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer OTP purpose.',
      });
    }

    if (purpose === 'signup' && !name) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your full name.',
      });
    }

    if (name.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Name cannot exceed 80 characters.',
      });
    }

    // Verify OTP against the same purpose used while sending
    const verification = await verifyOtpCode({
      phone,
      purpose,
      otp,
    });

    if (!verification.verified) {
      return res.status(400).json({
        success: false,
        message: 'OTP verification failed.',
      });
    }

    const user = await findOrCreateCustomer(phone, name);

    // Update name when creating a signup account
    if (name && (!user.name || user.name === 'Customer')) {
      user.name = name.slice(0, 80);
    }

    user.phoneVerifiedAt = new Date();

    if (!Array.isArray(user.authProviders)) {
      user.authProviders = [];
    }

    if (!user.authProviders.includes('phone')) {
      user.authProviders.push('phone');
    }

    user.lastLoginAt = new Date();

    await user.save();

    // Generate customer JWT
    const token = generateAuthToken(user);

    return res.status(200).json({
      success: true,
      message:
        purpose === 'signup'
          ? 'Account created successfully.'
          : 'Mobile number verified successfully.',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Verify OTP Error:', error.message);

    return res.status(400).json({
      success: false,
      message: error.message || 'OTP verification failed.',
    });
  }
};

// =====================================
// GOOGLE CUSTOMER LOGIN / SIGNUP
// =====================================

export const googleLogin = async (req, res) => {
  try {
    const credential = req.body.credential;

    if (!credential) {
      return res.status(400).json({
        success: false,
        message: 'Google credential is required.',
      });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      console.error(
        'GOOGLE_CLIENT_ID is missing in backend environment.'
      );

      return res.status(500).json({
        success: false,
        message: 'Google Login is not configured on the server.',
      });
    }

    // Verify Google ID token on backend
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.sub) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google account.',
      });
    }

    if (!payload.email || payload.email_verified !== true) {
      return res.status(401).json({
        success: false,
        message: 'Google email is not verified.',
      });
    }

    const googleId = payload.sub;
    const email = String(payload.email).trim().toLowerCase();
    const name = String(payload.name || 'Customer')
      .trim()
      .slice(0, 80);

    let user = await User.findOne({ googleId });

    // Link Google to an existing verified email account
    if (!user) {
      user = await User.findOne({ email });
    }

    if (user) {
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Your account is inactive. Please contact support.',
        });
      }

      // Google login must never grant admin access
      if (user.role === 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Admin accounts must use Admin OTP Login.',
        });
      }

      user.googleId = googleId;
      user.email = email;

      if (!user.name || user.name === 'Customer') {
        user.name = name;
      }

      if (!Array.isArray(user.authProviders)) {
        user.authProviders = [];
      }

      if (!user.authProviders.includes('google')) {
        user.authProviders.push('google');
      }

      user.lastLoginAt = new Date();

      await user.save();
    } else {
      // Create new Google customer
      user = await User.create({
        name,
        email,
        googleId,
        role: 'customer',
        authProviders: ['google'],
        lastLoginAt: new Date(),
      });
    }

    const token = generateAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Google login successful.',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Google Login Error:', error.message);

    return res.status(401).json({
      success: false,
      message: 'Google login verification failed. Please try again.',
    });
  }
};

// =====================================
// ADMIN OTP LOGIN
// =====================================

export const adminLogin = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    const otp = req.body.otp;

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Valid admin mobile number enter karein.',
      });
    }

    if (!isAdminPhone(phone)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to access admin dashboard.',
      });
    }

    const verification = await verifyOtpCode({
      phone,
      purpose: 'admin_login',
      otp,
    });

    if (!verification.verified) {
      return res.status(400).json({
        success: false,
        message: 'Admin OTP verification failed.',
      });
    }

    let admin = await User.findOne({ phone });

    if (admin && !admin.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Admin account is inactive.',
      });
    }

    if (admin && admin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message:
          'This mobile number is not registered as an admin account.',
      });
    }

    if (!admin) {
      admin = await User.create({
        name: 'APNA MENS WEAR ADMIN',
        phone,
        role: 'admin',
        phoneVerifiedAt: new Date(),
        authProviders: ['phone'],
        lastLoginAt: new Date(),
      });
    } else {
      admin.phoneVerifiedAt = new Date();
      admin.lastLoginAt = new Date();

      if (!Array.isArray(admin.authProviders)) {
        admin.authProviders = [];
      }

      if (!admin.authProviders.includes('phone')) {
        admin.authProviders.push('phone');
      }

      await admin.save();
    }

    const token = generateAuthToken(admin);

    return res.status(200).json({
      success: true,
      message: 'Admin login successful.',
      token,
      user: admin.toJSON(),
    });
  } catch (error) {
    console.error('Admin Login Error:', error.message);

    return res.status(400).json({
      success: false,
      message: error.message || 'Admin login failed.',
    });
  }
};

// =====================================
// GET LOGGED-IN USER PROFILE
// =====================================

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User account not found or inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Get Profile Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch profile.',
    });
  }
};

// =====================================
// UPDATE CUSTOMER PROFILE
// =====================================

export const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const allowedFields = [
      'name',
      'email',
      'businessName',
      'gstNumber',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        user[field] = req.body[field];
      }
    });

    if (req.body.profile && typeof req.body.profile === 'object') {
      const allowedProfileFields = [
        'avatar',
        'dateOfBirth',
        'gender',
      ];

      if (!user.profile) {
        user.profile = {};
      }

      allowedProfileFields.forEach((field) => {
        if (req.body.profile[field] !== undefined) {
          user.profile[field] = req.body.profile[field];
        }
      });
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Update Profile Error:', error.message);

    return res.status(400).json({
      success: false,
      message: error.message || 'Unable to update profile.',
    });
  }
};

// =====================================
// LOGOUT
// =====================================

export const logout = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    console.error('Logout Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Logout failed.',
    });
  }
};
