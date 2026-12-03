import { v2 as cloudinary } from 'cloudinary';

// Configure Cloudinary using backend environment variables
function configureCloudinary() {
  const {
    CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET,
  } = process.env;

  if (
    !CLOUDINARY_CLOUD_NAME ||
    !CLOUDINARY_API_KEY ||
    !CLOUDINARY_API_SECRET
  ) {
    throw new Error(
      'Cloudinary configuration missing. Check server .env file.'
    );
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Upload one image buffer to Cloudinary
function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'apna-mens-wear/products',
        resource_type: 'image',
        format: 'webp',
        transformation: [
          {
            quality: 'auto',
            fetch_format: 'auto',
          },
        ],
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

// POST /api/products/upload-images
// Upload multiple product images before creating a product
export const uploadProductImages = async (req, res) => {
  try {
    if (!Array.isArray(req.files) || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one image.',
      });
    }

    if (req.files.length > 10) {
      return res.status(400).json({
        success: false,
        message: 'Maximum 10 images can be uploaded at a time.',
      });
    }

    configureCloudinary();

    const uploadedImages = await Promise.all(
      req.files.map(async (file, index) => {
        if (!file.buffer) {
          throw new Error(
            `Image ${index + 1} could not be read.`
          );
        }

        const result = await uploadToCloudinary(file.buffer);

        return {
          url: result.secure_url,
          publicId: result.public_id,
          alt: file.originalname || 'APNA MENS WEAR product',
          isPrimary: index === 0,
          sortOrder: index,
        };
      })
    );

    return res.status(201).json({
      success: true,
      message: 'Product images uploaded to Cloudinary successfully.',
      images: uploadedImages,
    });
  } catch (error) {
    console.error('Cloudinary Product Upload Error:', error);

    return res.status(500).json({
      success: false,
      message:
        error.message || 'Unable to upload product images.',
    });
  }
};