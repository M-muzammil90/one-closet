import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';
import { Media } from '../models/Media.js';
import { ok, AppError, p } from '../utils/http.js';
import { findAssetReferences } from '../utils/mediaCleanup.js';
import { asObjectId } from '../utils/db.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/catalog.validators.js';
import { z } from 'zod';
const uploadSchema = z.object({ body: z.object({ folder: z.string().max(120).optional(), category: z.string().max(60).optional(), alt: z.string().max(200).optional() }).passthrough(), params: z.object({}).optional(), query: z.object({}).optional() });

const r = Router();

const ALLOWED_UPLOAD_FOLDERS = new Set([
  'zevrano/uploads', 'zevrano/products', 'zevrano/categories', 'zevrano/banners',
  'zevrano/collections', 'zevrano/fabrics', 'zevrano/logos',
  // Legacy Cloudinary folders from the previous brand name.
  'muzave/uploads', 'muzave/products', 'muzave/categories', 'muzave/banners',
  'muzave/collections', 'muzave/fabrics', 'muzave/logos',
]);

function hasValidImageSignature(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  if (buffer.subarray(0, 4).toString('ascii') === 'GIF8') return true;
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') return true;
  return false;
}

r.post('/upload', requireAuth, requireAdmin, uploadImage.single('file'), validate(uploadSchema), async (req: any, res) => {
  if (!req.file) throw new AppError(400, 'No file uploaded');
  if (!cloudinaryConfigured) throw new AppError(503, 'Media uploads are temporarily unavailable.', 'CLOUDINARY_NOT_CONFIGURED');
  const file = req.file;
  if (!file) throw new AppError(400, 'No file uploaded');
  if (!hasValidImageSignature(file.buffer)) throw new AppError(400, 'The uploaded file is not a recognized image.', 'INVALID_IMAGE');
  const requestedFolder = String(req.body.folder || 'zevrano/uploads');
  const folder = ALLOWED_UPLOAD_FOLDERS.has(requestedFolder) ? requestedFolder : 'zevrano/uploads';
  let result: any;
  try {
    result = await new Promise<any>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image', overwrite: false, timeout: 30000 },
        (error, uploadResult) => (error ? reject(error) : resolve(uploadResult))
      );
      stream.end(file.buffer);
    });
  } catch (err: any) {
    console.error('[cloudinary] upload failed', err?.message || err);
    const status = err?.http_code === 401 || err?.http_code === 403 ? 502 : 400;
    throw new AppError(status, 'Image upload failed. Please try again.', 'CLOUDINARY_UPLOAD_FAILED');
  }
  let media;
  try {
    media = await Media.create({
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
  } catch (err) {
    // Prevent orphaned Cloudinary asset when DB record creation fails.
    try { if (result.public_id) await cloudinary.uploader.destroy(result.public_id); } catch (cleanupErr) { console.error('[cloudinary] orphan cleanup failed', (cleanupErr as Error).message); }
    throw err;
  }
  return ok(res, { item: media }, 201);
});

r.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const items = await Media.find().sort({ createdAt: -1 }).limit(500);
  return ok(res, { items });
});

r.delete('/:id', requireAuth, requireAdmin, validate(idParamSchema), async (req, res) => {
  const media = await Media.findById(asObjectId(p(req.params.id as any)));
  if (!media) throw new AppError(404, 'Media not found');

  // Safety: refuse deletion when the asset is still referenced by content records.
  const refs = await findAssetReferences(
    { url: media.url, publicId: media.publicId },
    { mediaId: String(media._id) }
  );
  if (refs.length > 0) throw new AppError(409, `Media is still referenced (${refs.join(', ')}). Remove references before deleting.`, 'MEDIA_IN_USE');

  if (media.publicId && cloudinaryConfigured) {
    try { await cloudinary.uploader.destroy(media.publicId); } catch (e) { console.error('[cloudinary] delete failed', (e as Error).message); throw new AppError(502, 'Failed to delete media from storage. Please retry.'); }
  }
  await media.deleteOne();
  return ok(res, { deleted: true });
});

export default r;


