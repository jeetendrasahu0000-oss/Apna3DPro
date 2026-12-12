import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

import User from '../models/User.js';

// ---------------------------------------------
// TOKEN EXTRACTION
// ---------------------------------------------

const getTokenFromRequest = (req) => {
  const authorization = req.headers.authorization;

  if (
    authorization &&
    authorization.startsWith('Bearer ')
  ) {
    return authorization.slice(7).trim();
  }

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
// GET USER FROM TOKEN
// ---------------------------------------------

const getUserFromToken = async (token) => {
  const decoded = verifyAccessToken(token);

  const userId =
    decoded.id ||
    decoded._id ||
    decoded.userId ||
    decoded.sub;

  if (!userId || !mongoose.isValidObjectId(userId)) {
    const error = new Error('Invalid user authentication');
    error.status = 401;
    throw error;
  }

  const user = await User.findById(userId).select(
    '-password -googleId'
  );

  if (!user) {
    const error = new Error('User account not found');
    error.status = 401;
    throw error;
  }

  if (user.isActive === false) {
    const error = new Error('Your account has been disabled');
    error.status = 403;
    throw error;
  }

  return { user, decoded };
};

// ---------------------------------------------
// CUSTOMER / USER AUTHENTICATION
// LOGIN REQUIRED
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

    try {
      const { user, decoded } = await getUserFromToken(token);

      req.user = user;
      req.auth = decoded;

      return next();
    } catch (error) {
      return res.status(error.status || 401).json({
        success: false,
        message:
          error.name === 'TokenExpiredError'
            ? 'Your session has expired. Please login again.'
            : error.status === 403
              ? error.message
              : 'Invalid authentication token',
      });
    }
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

  return next();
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

  return next();
};

// ---------------------------------------------
// OPTIONAL AUTHENTICATION
// GUEST + LOGGED-IN CHECKOUT
// ---------------------------------------------

export const optionalProtect = async (req, res, next) => {
  try {
    const token = getTokenFromRequest(req);

    // No token means guest customer.
    if (!token) {
      req.user = null;
      req.auth = null;

      return next();
    }

    // If token exists, it MUST be valid.
    // Invalid or expired token must not become guest access.
    try {
      const { user, decoded } = await getUserFromToken(token);

      req.user = user;
      req.auth = decoded;

      return next();
    } catch (error) {
      return res.status(error.status || 401).json({
        success: false,
        message:
          error.name === 'TokenExpiredError'
            ? 'Your session has expired. Please login again.'
            : error.status === 403
              ? error.message
              : 'Invalid authentication token',
      });
    }
  } catch (error) {
    console.error('Optional authentication error:', error);

    return res.status(500).json({
      success: false,
      message: 'Authentication failed',
    });
  }
};

// ---------------------------------------------
// DEFAULT EXPORT
// ---------------------------------------------

export default {
  protect,
  admin,
  customerOnly,
  optionalProtect,
};