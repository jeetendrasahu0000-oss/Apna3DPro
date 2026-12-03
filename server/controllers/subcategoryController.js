import mongoose from 'mongoose';
import Subcategory from '../models/Subcategory.js';
import Category from '../models/Category.js';

function slugify(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// GET ALL SUBCATEGORIES
export const getSubcategories = async (req, res) => {
  try {
    const filter = {};

    if (req.query.admin !== 'true') {
      filter.isActive = true;
    }

    if (req.query.category) {
      filter.category = req.query.category;
    }

    if (req.query.homepage === 'true') {
      filter.showOnHomepage = true;
    }

    const subcategories = await Subcategory.find(filter)
      .populate('category', 'name slug')
      .sort({ sortOrder: 1, name: 1 });

    return res.status(200).json({
      success: true,
      count: subcategories.length,
      subcategories,
    });
  } catch (error) {
    console.error('Get Subcategories Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch subcategories.',
    });
  }
};

// GET SINGLE SUBCATEGORY
export const getSubcategory = async (req, res) => {
  try {
    const { id } = req.params;

    const filter = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { slug: slugify(id) };

    const subcategory = await Subcategory.findOne({
      ...filter,
      isActive: true,
    }).populate('category', 'name slug');

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: 'Subcategory not found.',
      });
    }

    return res.status(200).json({
      success: true,
      subcategory,
    });
  } catch (error) {
    console.error('Get Subcategory Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch subcategory.',
    });
  }
};

// CREATE SUBCATEGORY
export const createSubcategory = async (req, res) => {
  try {
    const {
      name,
      category,
      description,
      image,
      sortOrder,
      isActive,
      showOnHomepage,
      seo,
    } = req.body;

    if (!name?.trim() || !category) {
      return res.status(400).json({
        success: false,
        message: 'Subcategory name and parent category are required.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(category)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category ID.',
      });
    }

    const parentCategory = await Category.findOne({
      _id: category,
      isActive: true,
    });

    if (!parentCategory) {
      return res.status(404).json({
        success: false,
        message: 'Active parent category not found.',
      });
    }

    const slug = slugify(req.body.slug || name);

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: 'Valid subcategory slug is required.',
      });
    }

    const existing = await Subcategory.findOne({
      category,
      slug,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'This subcategory already exists in this category.',
      });
    }

    const subcategory = await Subcategory.create({
      name: name.trim(),
      slug,
      category,
      description,
      image,
      sortOrder,
      isActive,
      showOnHomepage,
      seo,
    });

    await subcategory.populate('category', 'name slug');

    return res.status(201).json({
      success: true,
      message: 'Subcategory created successfully.',
      subcategory,
    });
  } catch (error) {
    console.error('Create Subcategory Error:', error);

    return res.status(400).json({
      success: false,
      message: error.code === 11000
        ? 'This subcategory already exists in this category.'
        : error.message || 'Unable to create subcategory.',
    });
  }
};

// UPDATE SUBCATEGORY
export const updateSubcategory = async (req, res) => {
  try {
    const subcategory = await Subcategory.findById(req.params.id);

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: 'Subcategory not found.',
      });
    }

    const allowedFields = [
      'name',
      'description',
      'image',
      'sortOrder',
      'isActive',
      'showOnHomepage',
      'seo',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        subcategory[field] = req.body[field];
      }
    });

    if (req.body.slug !== undefined) {
      subcategory.slug = slugify(req.body.slug);
    } else if (req.body.name !== undefined) {
      subcategory.slug = slugify(req.body.name);
    }

    if (req.body.category !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(req.body.category)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category ID.',
        });
      }

      const parentCategory = await Category.findOne({
        _id: req.body.category,
        isActive: true,
      });

      if (!parentCategory) {
        return res.status(404).json({
          success: false,
          message: 'Active parent category not found.',
        });
      }

      subcategory.category = req.body.category;
    }

    await subcategory.save();
    await subcategory.populate('category', 'name slug');

    return res.status(200).json({
      success: true,
      message: 'Subcategory updated successfully.',
      subcategory,
    });
  } catch (error) {
    console.error('Update Subcategory Error:', error);

    return res.status(400).json({
      success: false,
      message: error.code === 11000
        ? 'This subcategory already exists in this category.'
        : error.message || 'Unable to update subcategory.',
    });
  }
};

// ACTIVATE / DEACTIVATE SUBCATEGORY
export const toggleSubcategoryStatus = async (req, res) => {
  try {
    const subcategory = await Subcategory.findById(req.params.id);

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: 'Subcategory not found.',
      });
    }

    subcategory.isActive =
      typeof req.body.isActive === 'boolean'
        ? req.body.isActive
        : !subcategory.isActive;

    await subcategory.save();

    return res.status(200).json({
      success: true,
      message: subcategory.isActive
        ? 'Subcategory activated.'
        : 'Subcategory deactivated.',
      subcategory,
    });
  } catch (error) {
    console.error('Toggle Subcategory Error:', error);

    return res.status(400).json({
      success: false,
      message: 'Unable to update subcategory status.',
    });
  }
};

// SOFT DELETE SUBCATEGORY
export const deleteSubcategory = async (req, res) => {
  try {
    const subcategory = await Subcategory.findById(req.params.id);

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: 'Subcategory not found.',
      });
    }

    subcategory.isActive = false;
    subcategory.showOnHomepage = false;

    await subcategory.save();

    return res.status(200).json({
      success: true,
      message: 'Subcategory deactivated successfully.',
    });
  } catch (error) {
    console.error('Delete Subcategory Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to delete subcategory.',
    });
  }
};