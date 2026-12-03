import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },

    image: {
      type: String,
      default: '',
      trim: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    sortOrder: {
      type: Number,
      default: 0,
    },

    seo: {
      metaTitle: {
        type: String,
        trim: true,
        default: '',
        maxlength: 70,
      },

      metaDescription: {
        type: String,
        trim: true,
        default: '',
        maxlength: 160,
      },
    },
  },
  {
    timestamps: true,
  }
);

// ---------------------------------------------
// SLUG GENERATOR
// ---------------------------------------------

function slugify(value = '') {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------------------------------------
// AUTO GENERATE SLUG
// ---------------------------------------------

categorySchema.pre('validate', function () {
  if (this.name && !this.slug) {
    this.slug = slugify(this.name);
  }

  if (this.slug) {
    this.slug = slugify(this.slug);
  }
});

// ---------------------------------------------
// INDEXES
// ---------------------------------------------

categorySchema.index({
  isActive: 1,
  sortOrder: 1,
});

// ---------------------------------------------
// MODEL
// ---------------------------------------------

const Category =
  mongoose.models.Category ||
  mongoose.model('Category', categorySchema);

export default Category;