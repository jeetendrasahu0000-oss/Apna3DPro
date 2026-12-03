import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Banner title is required'],
      trim: true,
      maxlength: 150,
    },

    subtitle: {
      type: String,
      trim: true,
      default: '',
      maxlength: 200,
    },

    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },

    // Desktop banner image
    desktopImage: {
      type: String,
      required: [true, 'Desktop banner image is required'],
      trim: true,
    },

    // Mobile banner image
    mobileImage: {
      type: String,
      trim: true,
      default: '',
    },

    // Optional banner link
    link: {
      type: String,
      trim: true,
      default: '',
    },

    buttonText: {
      type: String,
      trim: true,
      default: 'Shop Now',
      maxlength: 40,
    },

    // Banner placement on website
    placement: {
      type: String,
      enum: ['hero', 'home-promo'],
      default: 'home-promo',
      index: true,
    },

    // Banner visibility
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    sortOrder: {
      type: Number,
      default: 0,
      index: true,
    },

    // Optional scheduling
    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
    },

    // SEO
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
// BANNER DATE VALIDATION
// ---------------------------------------------

bannerSchema.pre('validate', function () {
  if (
    this.startDate &&
    this.endDate &&
    this.endDate < this.startDate
  ) {
    this.invalidate(
      'endDate',
      'Banner end date cannot be before start date'
    );
  }
});

// ---------------------------------------------
// INDEXES
// ---------------------------------------------

bannerSchema.index({
  placement: 1,
  isActive: 1,
  sortOrder: 1,
});

bannerSchema.index({
  startDate: 1,
  endDate: 1,
});

// ---------------------------------------------
// MODEL
// ---------------------------------------------

const Banner =
  mongoose.models.Banner ||
  mongoose.model('Banner', bannerSchema);

export default Banner;