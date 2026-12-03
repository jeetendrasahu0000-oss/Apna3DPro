import mongoose from 'mongoose';

import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';

import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { uploadBuffer } from '../config/cloudinary.js';

const createSlug = (value = '') => {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
};

// ---------------------------------------------
// GET ALL CATEGORIES
// ---------------------------------------------

export const getCategories = asyncHandler(async (req, res) => {
  const showAll =
    req.query.admin === 'true' &&
    req.user?.role === 'admin';

  const filter = showAll ? {} : { isActive: true };

  const categories = await Category.find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .lean();

  res.status(200).json({
    success: true,
    count: categories.length,
    categories,
  });
});

// ---------------------------------------------
// GET SINGLE CATEGORY
// ---------------------------------------------

export const getCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const filter = mongoose.isValidObjectId(id)
    ? { _id: id }
    : { slug: createSlug(id) };

  const category = await Category.findOne({
    ...filter,
    isActive: true,
  }).lean();

  if (!category) {
    throw new HttpError(404, 'Category not found');
  }

  res.status(200).json({
    success: true,
    category,
  });
});

// ---------------------------------------------
// CREATE CATEGORY
// ---------------------------------------------

export const createCategory = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    image,
    sortOrder,
    seo,
  } = req.body;

  if (!name || !String(name).trim()) {
    throw new HttpError(400, 'Category name is required');
  }

  const slug = createSlug(req.body.slug || name);

  if (!slug) {
    throw new HttpError(400, 'Valid category slug is required');
  }

  const existingCategory = await Category.findOne({
    $or: [
      { slug },
      { name: String(name).trim() },
    ],
  });

  if (existingCategory) {
    throw new HttpError(
      409,
      'Category with this name or slug already exists'
    );
  }

  const category = await Category.create({
    name: String(name).trim(),
    slug,
    description: description || '',
    image: image || '',
    sortOrder: Number(sortOrder) || 0,
    seo: seo || {},
    isActive: true,
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    category,
  });
});

// ---------------------------------------------
// UPDATE CATEGORY
// ---------------------------------------------

export const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid category ID');
  }

  const category = await Category.findById(id);

  if (!category) {
    throw new HttpError(404, 'Category not found');
  }

  const {
    name,
    slug,
    description,
    image,
    sortOrder,
    seo,
  } = req.body;

  if (name !== undefined) {
    if (!String(name).trim()) {
      throw new HttpError(400, 'Category name cannot be empty');
    }

    category.name = String(name).trim();
  }

  if (slug !== undefined || name !== undefined) {
    category.slug = createSlug(
      slug !== undefined ? slug : category.name
    );
  }

  if (description !== undefined) {
    category.description = description;
  }

  if (image !== undefined) {
    category.image = image;
  }

  if (sortOrder !== undefined) {
    category.sortOrder = Number(sortOrder) || 0;
  }

  if (seo !== undefined) {
    category.seo = {
      ...(category.seo?.toObject?.() || category.seo || {}),
      ...seo,
    };
  }

  const duplicate = await Category.findOne({
    _id: { $ne: id },
    $or: [
      { slug: category.slug },
      { name: category.name },
    ],
  });

  if (duplicate) {
    throw new HttpError(
      409,
      'Another category already uses this name or slug'
    );
  }

  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category updated successfully',
    category,
  });
});

// ---------------------------------------------
// ACTIVATE / DEACTIVATE CATEGORY
// ---------------------------------------------

export const toggleCategoryStatus = asyncHandler(
  async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      throw new HttpError(400, 'Invalid category ID');
    }

    const category = await Category.findById(id);

    if (!category) {
      throw new HttpError(404, 'Category not found');
    }

    const requestedStatus = req.body.isActive;

    if (typeof requestedStatus !== 'boolean') {
      throw new HttpError(
        400,
        'Please provide isActive as true or false'
      );
    }

    category.isActive = requestedStatus;

    await category.save();

    res.status(200).json({
      success: true,
      message: requestedStatus
        ? 'Category activated successfully'
        : 'Category deactivated successfully',
      category,
    });
  }
);

// ---------------------------------------------
// SOFT DELETE CATEGORY
// ---------------------------------------------

export const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid category ID');
  }

  const category = await Category.findById(id);

  if (!category) {
    throw new HttpError(404, 'Category not found');
  }

  const subcategoryExists = await Subcategory.exists({
    category: id,
    isActive: true,
  });

  if (subcategoryExists) {
    throw new HttpError(
      400,
      'Please deactivate or move active subcategories before deleting this category'
    );
  }

  category.isActive = false;

  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully',
  });
});

// ---------------------------------------------
// UPLOAD CATEGORY IMAGE
// ---------------------------------------------

export const uploadCategoryImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new HttpError(400, 'Please select an image.');
  }

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ];

  if (!allowedTypes.includes(req.file.mimetype)) {
    throw new HttpError(400, 'Only JPG, PNG and WebP images are allowed.');
  }

  if (req.file.size > 5 * 1024 * 1024) {
    throw new HttpError(400, 'Image must be below 5 MB.');
  }

  const result = await uploadBuffer(
    req.file.buffer,
    'apna-mens-wear/categories'
  );

  res.status(200).json({
    success: true,
    message: 'Category image uploaded successfully.',
    image: result.secure_url,
  });
});