import { useEffect, useRef, useState } from 'react';
import { Check, Search, Upload } from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import type { MediaItem } from '../../types';
import { cn } from '../../utils/format';
import { uploadImageFile } from '../../utils/imageUpload';
import { getErrorMessage } from '../../services/api';
import { BrandImage } from './BrandImage';
import { Modal } from './Modal';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string, item?: MediaItem) => void;
  selectedUrl?: string;
  title?: string;
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  selectedUrl,
  title = 'Select Media',
}: MediaPickerModalProps) {
  const media = useCmsStore((s) => s.media);
  const loadMedia = useCmsStore((s) => s.loadMedia);
  const addMediaItem = useCmsStore((s) => s.addMediaItem);
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && media.length === 0) {
      loadMedia().catch(() => {});
    }
  }, [open, media.length, loadMedia]);

  const filtered = media.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.alt.toLowerCase().includes(q)
    );
  });

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError('');
    const file = files[0];
    try {
      setUploading(true);
      const uploaded = await uploadImageFile(file, {
        category: 'upload',
        folder: 'zevrano/uploads',
        alt: file.name,
      });
      await loadMedia().catch(() => {});
      const created = addMediaItem({
        _id: `tmp-${Date.now()}`,
        name: uploaded.name,
        url: uploaded.url,
        category: 'upload',
        alt: file.name,
        sizeLabel: uploaded.sizeLabel,
      });
      onSelect(uploaded.url, { ...created, publicId: uploaded.publicId } as any);
      onClose();
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Failed to upload image to Cloudinary.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Select an image from your Cloudinary Media Library or upload a new image."
      maxWidthClass="max-w-4xl"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search media by name or category..."
            className="mz-input pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files)}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 bg-[#171717] px-3.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-[#343B2E] disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading…' : 'Upload to Cloudinary'}
          </button>
        </div>
      </div>

      {uploadError && (
        <p className="mb-3 border border-[#E6C7C7] bg-[#FDF5F5] px-3 py-2 text-xs text-[#8B2E2E]">
          {uploadError}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#D8D8D2] bg-[#F5F5F2]/60 py-14 text-center">
          <p className="text-sm text-[#171717]">No matching images found</p>
          <p className="mt-1 text-xs text-[#666663]">
            Upload an image above to store it in Cloudinary and MongoDB.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((item) => {
            const active = selectedUrl === item.url;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.url, item);
                  onClose();
                }}
                className={cn(
                  'group flex flex-col border text-left transition-colors',
                  active
                    ? 'border-[#171717] bg-[#F5F5F2]'
                    : 'border-[#E8E8E5] bg-white hover:border-[#171717]'
                )}
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F5F5F2]">
                  <BrandImage
                    src={item.url}
                    alt={item.alt}
                    preset="top"
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  {active && (
                    <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center bg-[#171717] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <div className="p-2.5">
                  <p className="truncate text-xs font-medium text-[#171717]">{item.name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#666663]">
                    {item.category} {item.sizeLabel ? `· ${item.sizeLabel}` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
