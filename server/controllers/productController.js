import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';

import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

function slugify(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function numberValue(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function parseArray(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return [];
}

function parseBoolean(value) {
  return value === true || value === 'true';
}

function normalizeSizes(value) {
  return [...new Set(
    parseArray(value)
      .map((size) => String(size).trim().toUpperCase())
      .filter(Boolean)
  )];
}

function normalizeColors(colors = []) {
  return parseArray(colors)
    .filter((color) => color && typeof color === 'object')
    .map((color) => ({
      name: String(color.name || '').trim(),
      slug: slugify(color.slug || color.name || ''),
      hex: String(color.hex || '#000000').trim(),
      images: {
        front: String(color.images?.front || '').trim(),
        back: String(color.images?.back || '').trim(),
        side: String(color.images?.side || '').trim(),
      },
      isActive: color.isActive !== false,
    }))
    .filter((color) => color.name);
}

function normalizeVariants(variants = []) {
  return parseArray(variants)
    .filter((variant) => variant && typeof variant === 'object')
    .map((variant) => ({
      sku: String(variant.sku || '').trim(),
      size: String(variant.size || '').trim().toUpperCase(),
      bottomSize: String(variant.bottomSize || '').trim(),
      color: String(variant.color || '').trim(),
      colorSlug: slugify(
        variant.colorSlug || variant.color || ''
      ),
      stock: Math.max(0, numberValue(variant.stock)),
      lowStockThreshold: Math.max(
        0,
        numberValue(variant.lowStockThreshold, 5)
      ),
      isActive: variant.isActive !== false,
    }));
}

// ---------------------------------------------
// CATEGORY VALIDATION
// ---------------------------------------------

async function validateCategoryAndSubcategory(
  categoryId,
  subcategoryId
) {
  let category = null;
  let subcategory = null;

  if (categoryId) {
    if (!mongoose.isValidObjectId(categoryId)) {
      throw new Error('Invalid category ID.');
    }

    category = await Category.findOne({
      _id: categoryId,
      isActive: true,
    });

    if (!category) {
      throw new Error('Active category not found.');
    }
  }

  if (subcategoryId) {
    if (!mongoose.isValidObjectId(subcategoryId)) {
      throw new Error('Invalid subcategory ID.');
    }

    subcategory = await Subcategory.findOne({
      _id: subcategoryId,
      isActive: true,
    });

    if (!subcategory) {
      throw new Error('Active subcategory not found.');
    }

    if (
      category &&
      subcategory.category.toString() !== category._id.toString()
    ) {
      throw new Error(
        'Selected subcategory does not belong to this category.'
      );
    }

    if (!category) {
      category = await Category.findById(subcategory.category);

      if (!category || !category.isActive) {
        throw new Error('Parent category is inactive.');
      }
    }
  }

  if (!category) {
    throw new Error('Please select a product category.');
  }

  return { category, subcategory };
}

// ---------------------------------------------
// STOCK
// ---------------------------------------------

function calculateTotalStock(variants = [], fallback = 0) {
  if (!variants.length) {
    return Math.max(0, numberValue(fallback));
  }

  return variants.reduce(
    (total, variant) =>
      total + Math.max(0, numberValue(variant.stock)),
    0
  );
}

// ---------------------------------------------
// PRODUCT DATA PREPARATION
// ---------------------------------------------

function prepareProductData(
  body,
  category,
  subcategory,
  existingProduct = null
) {
  const variants = normalizeVariants(
    body.variants !== undefined
      ? body.variants
      : existingProduct?.variants || []
  );

  const price = numberValue(
    body.price ?? body.pricePerPiece ??
    existingProduct?.price
  );

  const rawDiscount =
    body.discountPrice !== undefined
      ? body.discountPrice
      : existingProduct?.discountPrice;

  const discountPrice =
    rawDiscount === '' || rawDiscount === null ||
    rawDiscount === undefined
      ? undefined
      : numberValue(rawDiscount);

  if (price <= 0) {
    throw new Error('Product price must be greater than zero.');
  }

  if (
    discountPrice !== undefined &&
    (discountPrice < 0 || discountPrice >= price)
  ) {
    throw new Error(
      'Discount price must be less than regular price.'
    );
  }

  const sizes = normalizeSizes(
    body.sizes !== undefined
      ? body.sizes
      : existingProduct?.sizes || []
  );

  const bottomSizes = normalizeSizes(
    body.bottomSizes !== undefined
      ? body.bottomSizes
      : existingProduct?.bottomSizes || []
  );

  const colors = normalizeColors(
    body.colors !== undefined
      ? body.colors
      : existingProduct?.colors || []
  );

  const images = parseArray(
    body.images !== undefined
      ? body.images
      : existingProduct?.images || []
  );

  const isPublished =
    body.status !== undefined
      ? body.status === 'published'
      : existingProduct?.status === 'published';

  const name = String(
    body.name || body.title || existingProduct?.name || ''
  ).trim();

  if (!name) {
    throw new Error('Product title is required.');
  }

  const slug = slugify(
    body.slug || existingProduct?.slug || name
  );

  if (!slug) {
    throw new Error('Product URL slug is required.');
  }

  const categorySlug = category.slug || slugify(category.name);

  const type = String(
    body.type || existingProduct?.type || 'other'
  ).trim().toLowerCase();

  const allowedTypes = [
    'upper',
    'bottom',
    'cord-set',
    'tshirt',
    'hoodie',
    'sweatshirt',
    'pants',
    'shorts',
    'other',
  ];

  if (!allowedTypes.includes(type)) {
    throw new Error('Invalid product type selected.');
  }

  const stock = calculateTotalStock(
    variants,
    body.stock !== undefined
      ? body.stock
      : existingProduct?.stock || 0
  );

  const lowStockThreshold = Math.max(
    0,
    numberValue(
      body.lowStockThreshold,
      existingProduct?.lowStockThreshold ?? 5
    )
  );

  const seoInput = body.seo || {};

  return {
    name,
    title: String(body.title || name).trim(),

    slug,

    category: categorySlug,
    categoryId: category._id,
    subcategoryId: subcategory?._id || null,

    brand: String(
      body.brand ?? existingProduct?.brand ?? 'APNA MENS WEAR'
    ).trim(),

    type,

    description: String(
      body.description ?? existingProduct?.description ?? ''
    ).trim(),

    fabric: String(
      body.fabric ?? existingProduct?.fabric ?? ''
    ).trim(),

    price,
    pricePerPiece: price,
    discountPrice,

    // Retail sale: one piece minimum.
    moq: 1,

    sizes,
    bottomSizes,

    colors,
    variants,

    stock,
    lowStockThreshold,

    images,

    primaryImage: String(
      body.primaryImage ??
      existingProduct?.primaryImage ??
      ''
    ).trim(),

    sideImage: String(
      body.sideImage ??
      existingProduct?.sideImage ??
      ''
    ).trim(),

    isFeatured: body.isFeatured !== undefined
      ? parseBoolean(body.isFeatured)
      : existingProduct?.isFeatured || false,

    isBestSeller: body.isBestSeller !== undefined
      ? parseBoolean(body.isBestSeller)
      : existingProduct?.isBestSeller || false,

    isNewArrival: body.isNewArrival !== undefined
      ? parseBoolean(body.isNewArrival)
      : existingProduct?.isNewArrival || false,

    status: isPublished ? 'published' : 'draft',
    isActive: isPublished,

    publishedAt: isPublished
      ? existingProduct?.publishedAt || new Date()
      : null,

    seo: {
      slug: slugify(seoInput.slug || slug),
      metaTitle: String(
        seoInput.metaTitle ??
        body.metaTitle ??
        existingProduct?.seo?.metaTitle ??
        ''
      ).trim(),

      metaDescription: String(
        seoInput.metaDescription ??
        body.metaDescription ??
        existingProduct?.seo?.metaDescription ??
        ''
      ).trim(),
    },

    metaTitle: String(
      body.metaTitle ??
      existingProduct?.metaTitle ??
      ''
    ).trim(),

    metaDescription: String(
      body.metaDescription ??
      existingProduct?.metaDescription ??
      ''
    ).trim(),

    source: 'admin',
  };
}

// ---------------------------------------------
// PUBLIC: GET PRODUCTS
// GET /api/products
// ---------------------------------------------

export const getProducts = async (req, res) => {
  try {
    const {
      search = '',
      category = '',
      subcategory = '',
      bestSeller,
      featured,
      newArrival,
      page = 1,
      limit = 12,
      sort = 'newest',
    } = req.query;

    const filter = {
      source: 'admin',
      isActive: true,
      status: 'published',
    };

    if (category && category !== 'all') {
      const categoryQuery = {
        isActive: true,
        $or: [
          { slug: slugify(category) },
          ...(mongoose.isValidObjectId(category)
            ? [{ _id: category }]
            : []),
        ],
      };

      const categoryDoc = await Category.findOne(categoryQuery);

      if (categoryDoc) {
        filter.categoryId = categoryDoc._id;
      } else {
        filter.category = slugify(category);
      }
    }

    if (subcategory) {
      let subcategoryDoc = null;

      if (mongoose.isValidObjectId(subcategory)) {
        subcategoryDoc = await Subcategory.findOne({
          _id: subcategory,
          isActive: true,
        });
      } else {
        subcategoryDoc = await Subcategory.findOne({
          slug: slugify(subcategory),
          isActive: true,
        });
      }

      if (!subcategoryDoc) {
        return res.status(200).json({
          success: true,
          products: [],
          total: 0,
          page: Number(page),
          pages: 0,
        });
      }

      filter.subcategoryId = subcategoryDoc._id;
    }

    if (bestSeller === 'true') {
      filter.isBestSeller = true;
    }

    if (featured === 'true') {
      filter.isFeatured = true;
    }

    if (newArrival === 'true') {
      filter.isNewArrival = true;
    }

    if (String(search).trim()) {
      filter.$or = [
        { name: { $regex: String(search).trim(), $options: 'i' } },
        { title: { $regex: String(search).trim(), $options: 'i' } },
        {
          description: {
            $regex: String(search).trim(),
            $options: 'i',
          },
        },
        { brand: { $regex: String(search).trim(), $options: 'i' } },
      ];
    }

    const pageNumber = Math.max(1, numberValue(page, 1));
    const pageSize = Math.min(
      50,
      Math.max(1, numberValue(limit, 12))
    );

    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      price_low: { price: 1 },
      price_high: { price: -1 },
      name: { name: 1 },
    };

    const sortBy = sortOptions[sort] || sortOptions.newest;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name slug')
        .populate('subcategoryId', 'name slug')
        .sort(sortBy)
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      products,
      total,
      page: pageNumber,
      pages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error('Get Products Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch products.',
    });
  }
};

// ---------------------------------------------
// ADMIN: GET PRODUCTS
// GET /api/products/admin
// ---------------------------------------------

export const getAdminProducts = async (req, res) => {
  try {
    const {
      search = '',
      category = '',
      status = '',
      page = 1,
      limit = 20,
    } = req.query;

    const filter = {
      source: 'admin',
    };

    if (category && mongoose.isValidObjectId(category)) {
      filter.categoryId = category;
    }

    if (status === 'active') {
      filter.isActive = true;
    } else if (status === 'inactive') {
      filter.isActive = false;
    } else if (status === 'draft') {
      filter.status = 'draft';
    } else if (status === 'published') {
      filter.status = 'published';
    }

    if (String(search).trim()) {
      const searchText = String(search).trim();

      filter.$or = [
        { name: { $regex: searchText, $options: 'i' } },
        { title: { $regex: searchText, $options: 'i' } },
        { brand: { $regex: searchText, $options: 'i' } },
        { slug: { $regex: searchText, $options: 'i' } },
      ];
    }

    const pageNumber = Math.max(1, numberValue(page, 1));
    const pageSize = Math.min(
      100,
      Math.max(1, numberValue(limit, 20))
    );

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name slug')
        .populate('subcategoryId', 'name slug')
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      products,
      total,
      page: pageNumber,
      pages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error('Get Admin Products Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch admin products.',
    });
  }
};

// ---------------------------------------------
// PUBLIC: BEST SELLERS
// GET /api/products/best-sellers
// ---------------------------------------------

export const getBestSellers = async (req, res) => {
  try {
    const products = await Product.find({
      source: 'admin',
      isActive: true,
      status: 'published',
      isBestSeller: true,
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    return res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    console.error('Best Sellers Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch best sellers.',
    });
  }
};

// ---------------------------------------------
// PUBLIC: SINGLE PRODUCT
// GET /api/products/:slug
// ---------------------------------------------

export const getProduct = async (req, res) => {
  try {
    const product = await Product.findOne({
      slug: slugify(req.params.slug),
      source: 'admin',
      isActive: true,
      status: 'published',
    })
      .populate('categoryId', 'name slug')
      .populate('subcategoryId', 'name slug');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    console.error('Get Product Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch product.',
    });
  }
};

// ---------------------------------------------
// ADMIN: CREATE PRODUCT
// POST /api/products
// ---------------------------------------------

export const createProduct = async (req, res) => {
  try {
    const categoryId =
      req.body.categoryId || req.body.category;

    const subcategoryId =
      req.body.subcategoryId || req.body.subcategory;

    const { category, subcategory } =
      await validateCategoryAndSubcategory(
        categoryId,
        subcategoryId
      );

    const productData = prepareProductData(
      req.body,
      category,
      subcategory
    );

    const existingSlug = await Product.findOne({
      slug: productData.slug,
    });

    if (existingSlug) {
      return res.status(409).json({
        success: false,
        message: 'Product with this URL slug already exists.',
      });
    }

    const product = await Product.create(productData);

    return res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      product,
    });
  } catch (error) {
    console.error('Create Product Error:', error);

    return res.status(
      error.code === 11000 ? 409 : 400
    ).json({
      success: false,
      message: error.code === 11000
        ? 'Product slug already exists.'
        : error.message || 'Unable to create product.',
    });
  }
};

// ---------------------------------------------
// ADMIN: UPDATE PRODUCT
// PUT /api/products/:id
// ---------------------------------------------

export const updateProduct = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.',
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      source: 'admin',
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const categoryId =
      req.body.categoryId ||
      req.body.category ||
      product.categoryId?.toString();

    const subcategoryId =
      req.body.subcategoryId ||
      req.body.subcategory ||
      product.subcategoryId?.toString();

    const { category, subcategory } =
      await validateCategoryAndSubcategory(
        categoryId,
        subcategoryId
      );

    const productData = prepareProductData(
      req.body,
      category,
      subcategory,
      product
    );

    const duplicateSlug = await Product.findOne({
      slug: productData.slug,
      _id: { $ne: product._id },
    });

    if (duplicateSlug) {
      return res.status(409).json({
        success: false,
        message: 'Another product already uses this URL slug.',
      });
    }

    Object.assign(product, productData);

    await product.save();

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      product,
    });
  } catch (error) {
    console.error('Update Product Error:', error);

    return res.status(
      error.code === 11000 ? 409 : 400
    ).json({
      success: false,
      message: error.code === 11000
        ? 'Product slug already exists.'
        : error.message || 'Unable to update product.',
    });
  }
};

// ---------------------------------------------
// ADMIN: DELETE PRODUCT
// DELETE /api/products/:id
// ---------------------------------------------

export const deleteProduct = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.',
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      source: 'admin',
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    product.isActive = false;
    product.status = 'draft';
    product.publishedAt = null;

    await product.save();

    return res.status(200).json({
      success: true,
      message: 'Product deactivated successfully.',
      product,
    });
  } catch (error) {
    console.error('Delete Product Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to delete product.',
    });
  }
};

// ---------------------------------------------
// ADMIN: UPLOAD PRODUCT IMAGE
// POST /api/products/:id/images
// ---------------------------------------------

export const uploadProductImage = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.',
      });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: 'Please select an image to upload.',
      });
    }

    if (!req.file.mimetype?.startsWith('image/')) {
      return res.status(400).json({
        success: false,
        message: 'Only image files are allowed.',
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      source: 'admin',
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return res.status(503).json({
        success: false,
        message: 'Image storage is not configured.',
      });
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });

    const uploadedImage = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'apna-mens-wear/products',
          resource_type: 'image',
          format: 'webp',
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );

      stream.end(req.file.buffer);
    });

    const imageData = {
      url: uploadedImage.secure_url,
      alt: product.name,
      isPrimary: parseBoolean(req.body.isPrimary),
      sortOrder: numberValue(
        req.body.sortOrder,
        product.images.length
      ),
    };

    product.images.push(imageData);

    if (
      imageData.isPrimary ||
      !product.primaryImage
    ) {
      product.images.forEach((image) => {
        image.isPrimary = image.url === imageData.url;
      });

      product.primaryImage = uploadedImage.secure_url;
    }

    const colorSlug = slugify(req.body.colorSlug || '');
    const view = String(
      req.body.view || ''
    ).toLowerCase();

    if (colorSlug && ['front', 'back', 'side'].includes(view)) {
      const color = product.colors.find(
        (item) => item.slug === colorSlug
      );

      if (color) {
        color.images = color.images || {};
        color.images[view] = uploadedImage.secure_url;
      }
    }

    if (view === 'side') {
      product.sideImage = uploadedImage.secure_url;
    }

    await product.save();

    return res.status(201).json({
      success: true,
      message: 'Product image uploaded successfully.',
      image: imageData,
      product,
    });
  } catch (error) {
    console.error('Product Image Upload Error:', error);

    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to upload product image.',
    });
  }
};

// ADMIN: GET SINGLE PRODUCT BY ID
// GET /api/products/admin/:id

export const getAdminProductById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.',
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      source: 'admin',
    })
      .populate('categoryId', 'name slug')
      .populate('subcategoryId', 'name slug')
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    console.error('Get Admin Product Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch product.',
    });
  }
};

// ---------------------------------------------
// PUBLIC: RELATED PRODUCTS
// GET /api/products/:slug/related
// ---------------------------------------------

export const getRelatedProducts = async (req, res) => {
  try {
    const currentProduct = await Product.findOne({
      slug: slugify(req.params.slug),
      source: 'admin',
      isActive: true,
      status: 'published',
    })
      .populate('categoryId', 'name slug')
      .populate('subcategoryId', 'name slug')
      .lean();

    if (!currentProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const currentId = currentProduct._id;

    const currentCategoryId =
      currentProduct.categoryId?._id ||
      currentProduct.categoryId;

    const currentSubcategoryId =
      currentProduct.subcategoryId?._id ||
      currentProduct.subcategoryId;

    const currentPrice = Number(
      currentProduct.discountPrice > 0
        ? currentProduct.discountPrice
        : currentProduct.pricePerPiece ||
          currentProduct.price ||
          0
    );

    const currentFabric = String(
      currentProduct.fabric || ''
    ).trim().toLowerCase();

    const categoryName = String(
      currentProduct.categoryId?.name ||
      currentProduct.category ||
      ''
    ).toLowerCase();

    // Fetch active categories for complementary products.
    const categories = await Category.find({
      isActive: true,
    }).select('_id name slug').lean();

    const getCategoryGroup = (value = '') => {
      const text = String(value).toLowerCase();

      if (/t.?shirts?|tshirt/.test(text)) return 'upper';
      if (/shirts?/.test(text)) return 'shirt';
      if (/bottom|pants|trouser|jeans|jogger|track/.test(text)) {
        return 'bottom';
      }
      if (/shorts?/.test(text)) return 'shorts';
      if (/jacket|winter|hoodie|sweatshirt/.test(text)) {
        return 'outerwear';
      }
      if (/co.?ord/.test(text)) return 'coord';

      return 'other';
    };

    const currentGroup = getCategoryGroup(categoryName);

    const outfitMap = {
      upper: ['bottom', 'shorts', 'outerwear'],
      shirt: ['bottom', 'shorts', 'outerwear'],
      bottom: ['upper', 'shirt', 'outerwear'],
      shorts: ['upper', 'shirt'],
      outerwear: ['upper', 'shirt', 'bottom'],
      coord: ['outerwear'],
      other: ['upper', 'bottom'],
    };

    const complementaryGroups =
      outfitMap[currentGroup] || outfitMap.other;

    const complementaryCategoryIds = categories
      .filter((category) =>
        complementaryGroups.includes(
          getCategoryGroup(
            `${category.name} ${category.slug}`
          )
        )
      )
      .map((category) => category._id);

    const baseFilter = {
      _id: { $ne: currentId },
      source: 'admin',
      isActive: true,
      status: 'published',
    };

    const candidates = await Product.find(baseFilter)
      .populate('categoryId', 'name slug')
      .populate('subcategoryId', 'name slug')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();

    const usedIds = new Set();

    const uniqueProducts = (products, limit = 4) => {
      return products
        .filter((product) => {
          const id = String(product._id);

          if (usedIds.has(id)) return false;

          usedIds.add(id);
          return true;
        })
        .slice(0, limit);
    };

    // 1. Related products: same subcategory first,
    // then same category.
    const sameSubcategory = currentSubcategoryId
      ? candidates.filter(
          (product) =>
            String(
              product.subcategoryId?._id ||
              product.subcategoryId ||
              ''
            ) === String(currentSubcategoryId)
        )
      : [];

    const sameCategory = currentCategoryId
      ? candidates.filter(
          (product) =>
            String(
              product.categoryId?._id ||
              product.categoryId ||
              ''
            ) === String(currentCategoryId)
        )
      : [];

    const related = uniqueProducts(
      [...sameSubcategory, ...sameCategory],
      4
    );

    // 2. Complete the look: complementary categories.
    const completeLookCandidates = candidates.filter(
      (product) => {
        const categoryId =
          product.categoryId?._id ||
          product.categoryId;

        return complementaryCategoryIds.some(
          (id) => String(id) === String(categoryId)
        );
      }
    );

    const completeLook = uniqueProducts(
      completeLookCandidates,
      4
    );

    // 3. You may also like: similar fabric and price.
    const recommendations = candidates
      .filter((product) => {
        const price = Number(
          product.discountPrice > 0
            ? product.discountPrice
            : product.pricePerPiece ||
              product.price ||
              0
        );

        const fabric = String(
          product.fabric || ''
        ).trim().toLowerCase();

        const similarPrice =
          currentPrice > 0 &&
          price >= currentPrice * 0.6 &&
          price <= currentPrice * 1.4;

        const similarFabric =
          currentFabric &&
          fabric &&
          currentFabric === fabric;

        return similarPrice || similarFabric;
      })
      .sort((a, b) => {
        const getScore = (product) => {
          const price = Number(
            product.discountPrice > 0
              ? product.discountPrice
              : product.pricePerPiece ||
                product.price ||
                0
          );

          const fabric = String(
            product.fabric || ''
          ).trim().toLowerCase();

          let score = 0;

          if (
            currentFabric &&
            fabric === currentFabric
          ) {
            score += 2;
          }

          if (
            currentPrice > 0 &&
            price >= currentPrice * 0.8 &&
            price <= currentPrice * 1.2
          ) {
            score += 1;
          }

          return score;
        };

        return getScore(b) - getScore(a);
      });

    const finalRecommendations = uniqueProducts(
      recommendations,
      4
    );

    return res.status(200).json({
      success: true,
      sections: {
        related,
        completeLook,
        recommendations: finalRecommendations,
      },
    });
  } catch (error) {
    console.error('Related Products Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch related products.',
    });
  }
};