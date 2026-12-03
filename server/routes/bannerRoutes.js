import express from 'express';

import {
  getBanners,
  getAdminBanners,
  getBanner,
  createBanner,
  updateBanner,
  toggleBannerStatus,
  deleteBanner,
  uploadBannerImage,
} from '../controllers/bannerController.js';

import {
  protect,
  admin,
} from '../middleware/authMiddleware.js';

import upload from '../middleware/upload.js';

const router = express.Router();

// PUBLIC BANNERS
router.get('/', getBanners);

// ADMIN BANNERS
router.get('/admin', protect, admin, getAdminBanners);

// CLOUDINARY IMAGE UPLOAD
router.post(
  '/upload-image',
  protect,
  admin,
  upload.single('image'),
  uploadBannerImage
);

// CREATE
router.post('/', protect, admin, createBanner);

// UPDATE
router.put('/:id', protect, admin, updateBanner);

// ACTIVATE / DEACTIVATE
router.patch('/:id/status', protect, admin, toggleBannerStatus);

// DELETE
router.delete('/:id', protect, admin, deleteBanner);

// SINGLE BANNER
router.get('/:id', protect, admin, getBanner);

export default router;