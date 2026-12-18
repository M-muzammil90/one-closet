/**
 * Reads an uploaded image File and returns a temporary local preview data URL.
 * Use for instant UI preview only. For permanent storage, upload via uploadImageFile().
 */
export function readAndCompressImage(
  file: File,
  maxWidth = 1920,
  quality = 0.84
): Promise<{ dataUrl: string; sizeLabel: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Empty image data.'));
        return;
      }
      if (rawUrl.length < 420_000) {
        resolve({
          dataUrl: rawUrl,
          sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        });
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.round(img.width * scale);
        const targetH = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawUrl, sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB` });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve({
          dataUrl: compressed,
          sizeLabel: `${Math.max(1, Math.round((compressed.length * 0.75) / 1024))} KB`,
        });
      };
      img.onerror = () => resolve({ dataUrl: rawUrl, sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB` });
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an image to the backend (Cloudinary). Returns the permanent URL and publicId.
 * Requires backend Cloudinary env vars and an authenticated admin session.
 */
export async function uploadImageFile(file: File, opts?: { category?: string; folder?: string; alt?: string }): Promise<{ url: string; publicId?: string; name: string; sizeLabel: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, WebP, GIF, AVIF).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be 5 MB or smaller.');
  }
  const { uploadMedia } = await import('../services/media.service');
  const item = await uploadMedia(file, opts);
  return { url: item.url, publicId: item.publicId, name: item.name, sizeLabel: item.sizeLabel || '' };
}
