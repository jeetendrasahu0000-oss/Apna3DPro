import { Router } from 'express';

import {
  createPayment,
  verifyPayment,
} from '../controllers/paymentController.js';

import { optionalProtect } from '../middleware/auth.js';

const router = Router();

// Guest and logged-in payment
router.post('/create', optionalProtect, createPayment);
router.post('/verify', optionalProtect, verifyPayment);

export default router;