import mongoose from 'mongoose';

// ---------------------------------------------
// CONSTANTS
// ---------------------------------------------

export const UPPER_BODY_SIZES = [
  'S',
  'M',
  'L',
  'XL',
  'XXL',
];

export const BOTTOM_BODY_SIZES = [
  '28',
  '30',
  '32',
  '34',
  '36',
];

export const ALL_SIZES = [
  ...UPPER_BODY_SIZES,
  ...BOTTOM_BODY_SIZES,
];

export const CATEGORIES = [
  'tshirt',
  'lower-trackpants',
  'shorts',
  'hoodie',
  'sweatshirt',
  'cord-set',
];

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

export function slugify(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------------------------------------
// PRODUCT IMAGE SCHEMA
// ---------------------------------------------

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },

    alt: {
      type: String,
      default: '',
      trim: true,
    },

    isPrimary: {
      type: Boolean,
      default: false,
    },

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    _id: true,
  }
);

// ---------------------------------------------
// COLOR SCHEMA
// ---------------------------------------------

const colorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      trim: true,
      lowercase: true,
    },

    hex: {
      type: String,
      default: '#000000',
      trim: true,
    },

    images: {
      front: {
        type: String,
        default: '',
      },

      back: {
        type: String,
        default: '',
      },

      side: {
        type: String,
        default: '',
      },
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: true,
  }
);

// ---------------------------------------------
// VARIANT SCHEMA
// ---------------------------------------------

const variantSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      trim: true,
      default: '',
    },

    size: {
      type: String,
      trim: true,
      default: '',
    },

    bottomSize: {
      type: String,
      trim: true,
      default: '',
    },

    color: {
      type: String,
      trim: true,
      default: '',
    },

    colorSlug: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },

    stock: {
      type: Number,
      min: 0,
      default: 0,
    },

    lowStockThreshold: {
      type: Number,
      min: 0,
      default: 5,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// ---------------------------------------------
// SEO SCHEMA
// ---------------------------------------------

const seoSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },

    metaTitle: {
      type: String,
      trim: true,
      maxlength: 70,
      default: '',
    },

    metaDescription: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
  },
  {
    _id: false,
  }
);

// ---------------------------------------------
// PRODUCT SCHEMA
// ---------------------------------------------

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: 180,
    },

    title: {
      type: String,
      trim: true,
      default: '',
      maxlength: 180,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    // DYNAMIC CATEGORY
    category: {
      type: String,
      required: [true, 'Product category is required'],
      trim: true,
      lowercase: true,
      index: true,
    },

    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },

    subcategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subcategory',
      default: null,
      index: true,
    },

    // BRAND
    brand: {
      type: String,
      trim: true,
      default: 'APNA MENS WEAR',
    },

    // PRODUCT TYPE
    type: {
      type: String,
      enum: [
        // Admin form product types
        'upper',
        'bottom',
        'cord-set',

        // Legacy product types
        'tshirt',
        'hoodie',
        'sweatshirt',
        'pants',
        'shorts',
        'other',
      ],
      default: 'other',
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    fabric: {
      type: String,
      trim: true,
      default: '',
    },

    // PRICING
    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: 0,
    },

    pricePerPiece: {
      type: Number,
      min: 0,
      default: 0,
    },

    discountPrice: {
      type: Number,
      min: 0,
      default: undefined,
    },

    // RETAIL SALE
    moq: {
      type: Number,
      default: 1,
      min: 1,
      max: 1,
    },

    // SIZES
    sizes: {
      type: [String],
      default: [],
    },

    bottomSizes: {
      type: [String],
      default: [],
    },

    // COLORS
    colors: {
      type: [colorSchema],
      default: [],
    },

    // VARIANTS
    variants: {
      type: [variantSchema],
      default: [],
    },

    // STOCK
    stock: {
      type: Number,
      min: 0,
      default: 0,
    },

    lowStockThreshold: {
      type: Number,
      min: 0,
      default: 5,
    },

    // IMAGES
    images: {
      type: [productImageSchema],
      default: [],
    },

    primaryImage: {
      type: String,
      trim: true,
      default: '',
    },

    sideImage: {
      type: String,
      trim: true,
      default: '',
    },

    // PRODUCT SETTINGS
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },

    isBestSeller: {
      type: Boolean,
      default: false,
      index: true,
    },

    isNewArrival: {
      type: Boolean,
      default: false,
      index: true,
    },

    // VISIBILITY
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
      index: true,
    },

    isActive: {
      type: Boolean,
      default: false,
      index: true,
    },

    publishedAt: {
      type: Date,
      default: null,
    },

    // SEO
    seo: {
      type: seoSchema,
      default: () => ({}),
    },

    // LEGACY SEO
    metaTitle: {
      type: String,
      trim: true,
      default: '',
    },

    metaDescription: {
      type: String,
      trim: true,
      default: '',
    },

    // SOURCE
    source: {
      type: String,
      enum: ['admin', 'system'],
      default: 'admin',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// ---------------------------------------------
// PRE-VALIDATION
// ---------------------------------------------

productSchema.pre('validate', function () {
  if (!this.name && this.title) {
    this.name = this.title;
  }

  if (!this.title && this.name) {
    this.title = this.name;
  }

  if (
    this.pricePerPiece === undefined ||
    this.pricePerPiece === null ||
    this.pricePerPiece === 0
  ) {
    this.pricePerPiece = this.price;
  }

  if (
    this.price === undefined ||
    this.price === null
  ) {
    this.price = this.pricePerPiece;
  }

  if (!this.slug && this.name) {
    this.slug = slugify(this.name);
  } else if (this.slug) {
    this.slug = slugify(this.slug);
  }

  // MOQ always one
  this.moq = 1;

  // CATEGORY
  if (this.category) {
    this.category = slugify(this.category);
  }

  // COLOR SLUGS
  if (this.colors?.length) {
    this.colors.forEach((color) => {
      if (!color.slug && color.name) {
        color.slug = slugify(color.name);
      } else if (color.slug) {
        color.slug = slugify(color.slug);
      }
    });
  }

  // VARIANT COLOR SLUGS
  if (this.variants?.length) {
    this.variants.forEach((variant) => {
      if (!variant.colorSlug && variant.color) {
        variant.colorSlug = slugify(variant.color);
      }
    });
  }

  // SEO SLUG
  if (this.seo) {
    if (!this.seo.slug) {
      this.seo.slug = this.slug;
    } else {
      this.seo.slug = slugify(this.seo.slug);
    }
  }

  // VISIBILITY
  if (this.status === 'draft') {
    this.isActive = false;
    this.publishedAt = null;
  }

  if (this.status === 'published') {
    this.isActive = true;

    if (!this.publishedAt) {
      this.publishedAt = new Date();
    }
  }
});

// ---------------------------------------------
// PRE-SAVE IMAGE HANDLING
// ---------------------------------------------

productSchema.pre('save', function () {
  if (!this.images || this.images.length === 0) {
    return;
  }

  let primaryImage = this.images.find(
    (image) => image.isPrimary
  );

  if (!primaryImage) {
    primaryImage = this.images[0];
    primaryImage.isPrimary = true;
  }

  this.images.forEach((image) => {
    if (image._id.toString() !== primaryImage._id.toString()) {
      image.isPrimary = false;
    }
  });

  this.primaryImage = primaryImage.url;
});

// ---------------------------------------------
// INDEXES
// ---------------------------------------------

productSchema.index({
  status: 1,
  isActive: 1,
  createdAt: -1,
});

productSchema.index({
  categoryId: 1,
  subcategoryId: 1,
  isActive: 1,
});

productSchema.index({
  isFeatured: 1,
  isActive: 1,
});

productSchema.index({
  isBestSeller: 1,
  isActive: 1,
});

productSchema.index({
  isNewArrival: 1,
  isActive: 1,
});

// ---------------------------------------------
// MODEL EXPORT
// ---------------------------------------------

const Product =
  mongoose.models.Product ||
  mongoose.model('Product', productSchema);

export default Product;