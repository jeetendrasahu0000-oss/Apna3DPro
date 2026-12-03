
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Upload an in-memory buffer from multer and return Cloudinary result.
export function uploadBuffer(
  buffer,
  folder = 'apna-mens-wear/products'
) {
  return new Promise((resolve, reject) => {
    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return reject(
        new Error('Cloudinary credentials are missing in server/.env')
      );
    }

    if (!buffer || !Buffer.isBuffer(buffer)) {
      return reject(new Error('A valid image buffer is required'));
    }

    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        format: 'webp',
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        if (!result?.secure_url) {
          return reject(new Error('Cloudinary image upload failed'));
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export default cloudinary;
