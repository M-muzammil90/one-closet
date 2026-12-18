import { useEffect, useRef, useState } from 'react';
import { Copy, Search, Trash2, Upload } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { Modal } from '../../components/common/Modal';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { MediaItem } from '../../types';
import { uploadImageFile } from '../../utils/imageUpload';
import { getErrorMessage } from '../../services/api';

export function AdminMediaPage() {
  const media = useCmsStore((s) => s.media);
  const loadMedia = useCmsStore((s) => s.loadMedia);
  const deleteMediaItem = useCmsStore((s) => s.deleteMediaItem);
  const pushToast = useShopStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadMedia().catch(() => {});
  }, [loadMedia]);

  const filtered = media.filter((m) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
  });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        try {
          await uploadImageFile(file, {
            category: 'upload',
            folder: 'zevrano/uploads',
            alt: file.name,
          });
          pushToast(`Uploaded "${file.name}" to Cloudinary.`, 'olive');
        } catch (err) {
          pushToast(getErrorMessage(err, `Failed to upload "${file.name}".`), 'error');
        }
      }
      await loadMedia();
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Media Library</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Permanent image assets uploaded to Cloudinary and indexed in MongoDB Atlas.
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" /> {uploading ? 'Uploading…' : 'Upload Image'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search images..."
            className="mz-input pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#D8D8D2] bg-[#F5F5F2]/60 py-14 text-center">
          <p className="text-sm text-[#171717]">No media assets yet</p>
          <p className="mt-1 text-xs text-[#666663]">
            Upload an image above to store it in Cloudinary and MongoDB.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((item) => (
            <div key={item.id} className="border border-[#E8E8E5] bg-white">
              <button
                type="button"
                onClick={() => setPreviewItem(item)}
                className="block aspect-[4/5] w-full overflow-hidden bg-[#F5F5F2]"
              >
                <BrandImage src={item.url} alt={item.alt} preset="top" />
              </button>
              <div className="p-3">
                <p className="truncate text-xs font-medium text-[#171717]">{item.name}</p>
                <p className="mt-0.5 text-[11px] text-[#666663]">
                  {item.category} {item.sizeLabel ? `· ${item.sizeLabel}` : ''}
                </p>
                <div className="mt-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(item.url);
                      pushToast('Cloudinary URL copied.');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#343B2E] hover:underline"
                  >
                    <Copy className="h-3 w-3" /> Copy URL
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteMediaItem(item.id);
                        pushToast('Deleted media from Cloudinary and database.');
                      } catch (e) {
                        pushToast(getErrorMessage(e, 'Failed to delete media.'), 'error');
                      }
                    }}
                    className="text-[#8B2E2E]"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.name ?? ''}
        subtitle={previewItem ? `Cloudinary Asset · ${previewItem.aspect}` : ''}
        maxWidthClass="max-w-3xl"
      >
        {previewItem && (
          <div className="space-y-3">
            <div className="max-h-[65vh] overflow-hidden bg-[#F5F5F2]">
              <img
                src={previewItem.url}
                alt={previewItem.alt}
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[65vh] w-auto object-contain"
              />
            </div>
            <p className="text-xs text-[#666663]">{previewItem.alt}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
