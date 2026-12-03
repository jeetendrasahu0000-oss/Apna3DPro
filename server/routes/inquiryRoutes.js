import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createInquiry, getInquiries, updateInquiry, deleteInquiry } from '../controllers/inquiryController.js';
import { protect } from '../middleware/auth.js';
import admin from '../middleware/admin.js';

const formLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

const r = Router();
r.post('/', formLimiter, createInquiry);
r.get('/', protect, admin, getInquiries);
r.put('/:id', protect, admin, updateInquiry);
r.delete('/:id', protect, admin, deleteInquiry);
export default r;
