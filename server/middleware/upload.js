
import multer from 'multer';
import HttpError from '../utils/httpError.js';

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },

  fileFilter: (_req, file, cb) => {
    const allowedTypes = [
      'image/png',
      'image/jpeg',
      'image/webp',
    ];

    if (allowedTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    cb(
      new HttpError(
        400,
        'Only PNG, JPG or WebP images are allowed'
      )
    );
  },
});

export default upload;
