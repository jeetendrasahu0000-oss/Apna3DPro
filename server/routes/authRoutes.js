import express from 'express';

import {
  sendOtp,
  verifyOtp,
  adminLogin,
  googleLogin,
  getMe,
  updateProfile,
  logout,
} from '../controllers/authController.js';

import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// =====================================
// CUSTOMER SIGNUP / LOGIN OTP
// =====================================

router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);

// =====================================
// GOOGLE CUSTOMER LOGIN / SIGNUP
// =====================================

router.post('/google', googleLogin);

// =====================================
// ADMIN OTP LOGIN
// =====================================

router.post('/admin/login', adminLogin);

// =====================================
// LOGGED-IN USER ROUTES
// =====================================

router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

// =====================================
// LOGOUT
// =====================================

router.post('/logout', logout);

export default router;