import express from 'express';

import {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
  deleteCategory,
} from '../controllers/categoryController.js';
import { uploadCategoryImage } from '../controllers/categoryController.js';
import upload from '../middleware/upload.js';

import {
  protect,
  admin,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// PUBLIC: Active categories
router.get('/', getCategories);

// ADMIN: All categories, including inactive ones
router.get(
  '/admin',
  protect,
  admin,
  (req, res, next) => {
    req.query.admin = 'true';
    next();
  },
  getCategories
);

// PUBLIC: Single category
router.get('/:id', getCategory);

// ADMIN: Create category
router.post(
  '/',
  protect,
  admin,
  createCategory
);

// ADMIN: Update category
router.put(
  '/:id',
  protect,
  admin,
  updateCategory
);

// ADMIN: Activate / deactivate category
router.patch(
  '/:id/status',
  protect,
  admin,
  toggleCategoryStatus
);

// ADMIN: Soft delete category
router.delete(
  '/:id',
  protect,
  admin,
  deleteCategory
);

router.post(
  '/upload-image',
  protect,
  admin,
  upload.single('image'),
  uploadCategoryImage
);

export default router;