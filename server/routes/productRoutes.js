import express from 'express';

import {
  getProducts,
  getAdminProducts,
  getAdminProductById,
  getBestSellers,
  getProduct,
  getRelatedProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
} from '../controllers/productController.js';

import {
  uploadProductImages,
} from '../controllers/productUploadController.js';

import {
  protect,
  admin,
} from '../middleware/authMiddleware.js';

import upload from '../middleware/upload.js';

const router = express.Router();

// ---------------------------------------------
// PUBLIC PRODUCT ROUTES
// ---------------------------------------------

router.get('/best-sellers', getBestSellers);

router.get('/', getProducts);

// Related products must be before /:slug.
router.get('/:slug/related', getRelatedProducts);

// ---------------------------------------------
// ADMIN PRODUCT ROUTES
// ---------------------------------------------

router.get(
  '/admin',
  protect,
  admin,
  getAdminProducts
);

router.get(
  '/admin/:id',
  protect,
  admin,
  getAdminProductById
);

// Upload multiple images before product creation.
router.post(
  '/upload-images',
  protect,
  admin,
  upload.array('images', 10),
  uploadProductImages
);

// Create product
router.post(
  '/',
  protect,
  admin,
  createProduct
);

// Existing product image upload
router.post(
  '/:id/images',
  protect,
  admin,
  upload.single('image'),
  uploadProductImage
);

// Update product
router.put(
  '/:id',
  protect,
  admin,
  updateProduct
);

// Soft delete product
router.delete(
  '/:id',
  protect,
  admin,
  deleteProduct
);

// ---------------------------------------------
// SINGLE PRODUCT
// ---------------------------------------------

router.get('/:slug', getProduct);

export default router;