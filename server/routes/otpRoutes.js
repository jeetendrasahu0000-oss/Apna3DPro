
import { Router } from 'express';

import {
  sendOTP,
  verifyOTP,
  sendAdminOTP,
  verifyAdminOTP,
} from '../controllers/otpController.js';

const router = Router();

// Customer OTP login / signup
router.post('/send', sendOTP);
router.post('/verify', verifyOTP);

// Admin OTP login only
router.post('/admin/send', sendAdminOTP);
router.post('/admin/verify', verifyAdminOTP);

export default router;
