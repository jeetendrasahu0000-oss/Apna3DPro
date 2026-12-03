import express from 'express';

import {
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} from '../controllers/addressController.js';

import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All address routes require customer authentication.
router.use(protect);

// GET /api/addresses
router.get('/', getAddresses);

// POST /api/addresses
router.post('/', addAddress);

// PUT /api/addresses/:id
router.put('/:id', updateAddress);

// PATCH /api/addresses/:id/default
router.patch('/:id/default', setDefaultAddress);

// DELETE /api/addresses/:id
router.delete('/:id', deleteAddress);

export default router;