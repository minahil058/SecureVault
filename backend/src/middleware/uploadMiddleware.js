import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
});

export const uploadSingleFile = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        const limitMb = Math.round(env.maxFileSizeBytes / (1024 * 1024));
        return next(new AppError(413, `File exceeds the maximum allowed size of ${limitMb} MB.`));
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new AppError(400, 'Upload must contain a single file under the "file" form field.')
        );
      }
      return next(new AppError(400, `Upload error: ${err.message}`));
    }

    return next(err);
  });
};
