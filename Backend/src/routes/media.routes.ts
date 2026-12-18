import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';
import { Media } from '../models/Media.js';
import { ok, AppError, p } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';

const r = Router();

r.post('/upload', requireAuth, requireAdmin, uploadImage.single('file'), async (req: any, res) => {
  if (!cloudinaryConfigured) throw new AppError(503, 'Cloudinary is not configured. Add CLOUDINARY_* values to backend .env.', 'CLOUDINARY_NOT_CONFIGURED');
  const file = req.file;
  if (!file) throw new AppError(400, 'No file uploaded');
  const folder = String(req.body.folder || 'muzave/uploads');
  let result: any;
  try {
    result = await new Promise<any>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image', overwrite: false },
        (error, uploadResult) => (error ? reject(error) : resolve(uploadResult))
      );
      stream.end(file.buffer);
    });
  } catch (err: any) {
    const status = err?.http_code === 401 || err?.http_code === 403 ? 502 : 400;
    throw new AppError(
      status,
      `Cloudinary error: ${err?.message || 'Upload failed. Check CLOUDINARY_* credentials in Backend/.env.'}`,
      'CLOUDINARY_UPLOAD_FAILED'
    );
  }
  const media = await Media.create({
    name: file.originalname,
    url: result.secure_url,
    publicId: result.public_id,
    category: String(req.body.category || 'upload'),
    alt: String(req.body.alt || ''),
    sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
    mimeType: file.mimetype,
    width: result.width || 0,
    height: result.height || 0,
    createdBy: req.user?.id || null,
  });
  return ok(res, { item: media }, 201);
});

r.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const items = await Media.find().sort({ createdAt: -1 }).limit(500);
  return ok(res, { items });
});

r.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const media = await Media.findById(asObjectId(p(req.params.id as any)));
  if (!media) throw new AppError(404, 'Media not found');
  if (media.publicId && cloudinaryConfigured) {
    try { await cloudinary.uploader.destroy(media.publicId); } catch (e) { console.error('[cloudinary] delete failed', (e as Error).message); }
  }
  await media.deleteOne();
  return ok(res, { deleted: true });
});

export default r;

