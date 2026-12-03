import express from 'express';

import {
  getSubcategories,
  getSubcategory,
  createSubcategory,
  updateSubcategory,
  toggleSubcategoryStatus,
  deleteSubcategory,
} from '../controllers/subcategoryController.js';

import {
  protect,
  admin,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// PUBLIC: Active subcategories
router.get('/', getSubcategories);

// ADMIN: All subcategories, including inactive
router.get(
  '/admin',
  protect,
  admin,
  (req, res, next) => {
    req.query.admin = 'true';
    next();
  },
  getSubcategories
);

// ADMIN: Create subcategory
router.post(
  '/',
  protect,
  admin,
  createSubcategory
);

// ADMIN: Update subcategory
router.put(
  '/:id',
  protect,
  admin,
  updateSubcategory
);

// ADMIN: Activate / deactivate
router.patch(
  '/:id/status',
  protect,
  admin,
  toggleSubcategoryStatus
);

// ADMIN: Soft delete
router.delete(
  '/:id',
  protect,
  admin,
  deleteSubcategory
);

// PUBLIC: Single subcategory
router.get('/:id', getSubcategory);

export default router;