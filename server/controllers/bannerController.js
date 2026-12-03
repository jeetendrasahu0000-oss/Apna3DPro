import mongoose from 'mongoose';

import Banner from '../models/Banner.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { uploadBuffer } from '../config/cloudinary.js';

// ---------------------------------------------
// GET PUBLIC BANNERS
// Only active home promotional banners
// ---------------------------------------------

export const getBanners = asyncHandler(async (req, res) => {
  const now = new Date();

  const filter = {
    placement: 'home-promo',
    isActive: true,

    $and: [
      {
        $or: [
          { startDate: null },
          { startDate: { $exists: false } },
          { startDate: { $lte: now } },
        ],
      },
      {
        $or: [
          { endDate: null },
          { endDate: { $exists: false } },
          { endDate: { $gte: now } },
        ],
      },
    ],
  };

  const banners = await Banner.find(filter)
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: banners.length,
    banners,
  });
});

// ---------------------------------------------
// GET ADMIN BANNERS
// ---------------------------------------------

export const getAdminBanners = asyncHandler(async (req, res) => {
  const filter = {
    placement: 'home-promo',
  };

  if (req.query.status === 'active') {
    filter.isActive = true;
  }

  if (req.query.status === 'inactive') {
    filter.isActive = false;
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const [banners, total] = await Promise.all([
    Banner.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Banner.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: banners.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    banners,
  });
});

// ---------------------------------------------
// GET SINGLE BANNER
// ---------------------------------------------

export const getBanner = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid banner ID');
  }

  const banner = await Banner.findOne({
    _id: id,
    placement: 'home-promo',
  }).lean();

  if (!banner) {
    throw new HttpError(404, 'Banner not found');
  }

  res.status(200).json({
    success: true,
    banner,
  });
});

// ---------------------------------------------
// UPLOAD BANNER IMAGE TO CLOUDINARY
// ---------------------------------------------

export const uploadBannerImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new HttpError(400, 'Please select an image');
  }

  if (!req.file.mimetype?.startsWith('image/')) {
    throw new HttpError(400, 'Only image files are allowed');
  }

  if (!req.file.buffer) {
    throw new HttpError(400, 'Invalid image file');
  }

  const result = await uploadBuffer(
    req.file.buffer,
    'apna-mens-wear/banners'
  );

  if (!result?.secure_url) {
    throw new HttpError(500, 'Image upload failed');
  }

  res.status(200).json({
    success: true,
    message: 'Banner image uploaded successfully',
    url: result.secure_url,
  });
});

// ---------------------------------------------
// CREATE BANNER
// ---------------------------------------------

export const createBanner = asyncHandler(async (req, res) => {
  const {
    title,
    subtitle,
    description,
    desktopImage,
    mobileImage,
    link,
    buttonText,
    sortOrder,
    startDate,
    endDate,
    seo,
  } = req.body;

  if (!title?.trim()) {
    throw new HttpError(400, 'Banner title is required');
  }

  if (!desktopImage?.trim()) {
    throw new HttpError(400, 'Desktop banner image is required');
  }

  const banner = await Banner.create({
    title: title.trim(),
    subtitle: subtitle || '',
    description: description || '',

    desktopImage: desktopImage.trim(),
    mobileImage: mobileImage?.trim() || '',

    link: link || '',
    buttonText: buttonText || 'Shop Now',

    placement: 'home-promo',

    sortOrder: Number(sortOrder) || 0,

    startDate: startDate || null,
    endDate: endDate || null,

    seo: seo || {},

    isActive: true,
  });

  res.status(201).json({
    success: true,
    message: 'Banner created successfully',
    banner,
  });
});

// ---------------------------------------------
// UPDATE BANNER
// ---------------------------------------------

export const updateBanner = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid banner ID');
  }

  const banner = await Banner.findOne({
    _id: id,
    placement: 'home-promo',
  });

  if (!banner) {
    throw new HttpError(404, 'Banner not found');
  }

  const allowedFields = [
    'title',
    'subtitle',
    'description',
    'desktopImage',
    'mobileImage',
    'link',
    'buttonText',
    'sortOrder',
    'startDate',
    'endDate',
    'isActive',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      banner[field] =
        field === 'sortOrder'
          ? Number(req.body[field])
          : req.body[field];
    }
  }

  if (req.body.seo !== undefined) {
    banner.seo = {
      ...(banner.seo?.toObject?.() || banner.seo || {}),
      ...req.body.seo,
    };
  }

  if (!banner.title?.trim()) {
    throw new HttpError(400, 'Banner title is required');
  }

  if (!banner.desktopImage?.trim()) {
    throw new HttpError(400, 'Desktop banner image is required');
  }

  banner.placement = 'home-promo';

  await banner.save();

  res.status(200).json({
    success: true,
    message: 'Banner updated successfully',
    banner,
  });
});

// ---------------------------------------------
// TOGGLE BANNER STATUS
// ---------------------------------------------

export const toggleBannerStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid banner ID');
  }

  const banner = await Banner.findOne({
    _id: id,
    placement: 'home-promo',
  });

  if (!banner) {
    throw new HttpError(404, 'Banner not found');
  }

  if (typeof req.body.isActive !== 'boolean') {
    throw new HttpError(400, 'isActive must be true or false');
  }

  banner.isActive = req.body.isActive;

  await banner.save();

  res.status(200).json({
    success: true,
    message: banner.isActive
      ? 'Banner activated successfully'
      : 'Banner deactivated successfully',
    banner,
  });
});

// ---------------------------------------------
// DELETE BANNER
// Soft delete
// ---------------------------------------------

export const deleteBanner = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid banner ID');
  }

  const banner = await Banner.findOne({
    _id: id,
    placement: 'home-promo',
  });

  if (!banner) {
    throw new HttpError(404, 'Banner not found');
  }

  banner.isActive = false;

  await banner.save();

  res.status(200).json({
    success: true,
    message: 'Banner deleted successfully',
  });
});