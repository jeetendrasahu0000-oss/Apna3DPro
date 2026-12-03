import mongoose from 'mongoose';

function slugify(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const subcategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Subcategory name is required'],
      trim: true,
      maxlength: 80,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Parent category is required'],
      index: true,
    },

    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },

    image: {
      type: String,
      default: '',
      trim: true,
    },

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    showOnHomepage: {
      type: Boolean,
      default: false,
    },

    seo: {
      metaTitle: {
        type: String,
        default: '',
        trim: true,
        maxlength: 70,
      },

      metaDescription: {
        type: String,
        default: '',
        trim: true,
        maxlength: 160,
      },
    },
  },
  {
    timestamps: true,
  }
);

// AUTOMATIC SLUG GENERATION
subcategorySchema.pre('validate', function () {
  if (this.isModified('name') && this.name) {
    this.slug = slugify(this.name);
  } else if (this.slug) {
    this.slug = slugify(this.slug);
  }
});

// UNIQUE SLUG PER CATEGORY
subcategorySchema.index(
  { category: 1, slug: 1 },
  { unique: true }
);

// CATEGORY LISTING INDEX
subcategorySchema.index({
  category: 1,
  isActive: 1,
  sortOrder: 1,
});

// CREATE OR REUSE MODEL
const Subcategory =
  mongoose.models.Subcategory ||
  mongoose.model('Subcategory', subcategorySchema);

// ES MODULE EXPORT
export default Subcategory;