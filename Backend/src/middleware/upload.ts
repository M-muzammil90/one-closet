import multer from 'multer';
import { AppError } from '../utils/http.js';

const storage = multer.memoryStorage();

function fileFilter(_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
  if (!allowed.includes(file.mimetype)) return cb(new AppError(400, 'Only JPG, PNG, WEBP, GIF, AVIF images are allowed'));
  cb(null, true);
}

export const uploadImage = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });
