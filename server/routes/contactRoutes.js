import express from 'express';

import {
  createContact,
  getContacts,
  updateContactStatus,
  deleteContact,
} from '../controllers/contactController.js';

import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public contact form submission
router.post('/', createContact);

// Admin routes
router.get('/', protect, admin, getContacts);

router.patch(
  '/:id/status',
  protect,
  admin,
  updateContactStatus
);

router.delete(
  '/:id',
  protect,
  admin,
  deleteContact
);

export default router;