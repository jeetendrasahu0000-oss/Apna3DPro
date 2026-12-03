import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import User from '../models/User.js';

// ---------------------------------------------
// TOKEN EXTRACTION
// ---------------------------------------------

const getTokenFromRequest = (req) => {
  // Authorization: Bearer <token>
  const authorization = req.headers.authorization;

  if (
    authorization &&
    authorization.startsWith('Bearer ')
  ) {
    return authorization.split(' ')[1];
  }

  // Cookie support, if enabled
  if (req.cookies?.token) {
    return req.cookies.token;
  }

  return null;
};

// ---------------------------------------------
// TOKEN VERIFICATION
// ---------------------------------------------

const verifyAccessToken = (token) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.verify(token, secret, {
    issuer: 'apna-mens-wear',
    audience: 'apna-mens-wear-users',
  });
};

// ---------------------------------------------
// CUSTOMER / USER AUTHENTICATION
// ---------------------------------------------

export const protect = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Please login to continue',
      });
    }

    let decoded;

    try {
      decoded = verifyAccessToken(token);
    } catch (error) {
      return res.status(401).json({
        success: false,
        message:
          error.name === 'TokenExpiredError'
            ? 'Your session has expired. Please login again.'
            : 'Invalid authentication token',
      });
    }

    const userId =
      decoded.id ||
      decoded._id ||
      decoded.userId ||
      decoded.sub;

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication',
      });
    }

    const user = await User.findById(userId).select(
      '-password -googleId'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been disabled',
      });
    }

    req.user = user;
    req.auth = decoded;

    next();
  } catch (error) {
    console.error('Authentication error:', error);

    return res.status(500).json({
      success: false,
      message: 'Authentication failed',
    });
  }
};

// ---------------------------------------------
// ADMIN AUTHORIZATION
// ---------------------------------------------

export const admin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Please login first',
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required',
    });
  }

  next();
};

// ---------------------------------------------
// CUSTOMER ONLY
// ---------------------------------------------

export const customerOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Please login first',
    });
  }

  if (req.user.role !== 'customer') {
    return res.status(403).json({
      success: false,
      message: 'Customer access only',
    });
  }

  next();
};

// ---------------------------------------------
// OPTIONAL AUTHENTICATION
// Guest checkout and logged-in checkout
// ---------------------------------------------

export const optionalProtect = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);

    if (!token) {
      req.user = null;
      return next();
    }

    let decoded;

    try {
      decoded = verifyAccessToken(token);
    } catch {
      req.user = null;
      return next();
    }

    const userId =
      decoded.id ||
      decoded._id ||
      decoded.userId ||
      decoded.sub;

    if (!userId || !mongoose.isValidObjectId(userId)) {
      req.user = null;
      return next();
    }

    const user = await User.findById(userId).select(
      '-password -googleId'
    );

    if (!user || user.isActive === false) {
      req.user = null;
      return next();
    }

    req.user = user;
    req.auth = decoded;

    next();
  } catch (error) {
    console.error('Optional authentication error:', error);

    res.status(500).json({
      success: false,
      message: 'Authentication failed',
    });
  }
};

// ---------------------------------------------
// EXPORT DEFAULT
// ---------------------------------------------

export default {
  protect,
  admin,
  customerOnly,
  optionalProtect,
};