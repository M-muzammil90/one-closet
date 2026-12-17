/**
 * Reads an uploaded image File and compresses large images via canvas
 * so temporary local browser previews can persist across reloads in localStorage.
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

      // If already compact (< 420 KB), keep original data URL as-is
      if (rawUrl.length < 420_000) {
        resolve({
          dataUrl: rawUrl,
          sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB · Local browser upload`,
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
          resolve({
            dataUrl: rawUrl,
            sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB · Local browser upload`,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve({
          dataUrl: compressed,
          sizeLabel: `${Math.max(1, Math.round((compressed.length * 0.75) / 1024))} KB · Local browser upload`,
        });
      };
      img.onerror = () => {
        resolve({
          dataUrl: rawUrl,
          sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB · Local browser upload`,
        });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
