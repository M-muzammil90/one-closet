import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { Modal } from '../../components/common/Modal';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import type { Collection } from '../../types';
import { slugify } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

export function AdminCollectionsPage() {
  const collections = useCatalogStore((s) => s.collections);
  const products = useCatalogStore((s) => s.products);
  const addCollection = useCatalogStore((s) => s.addCollection);
  const updateCollection = useCatalogStore((s) => s.updateCollection);
  const deleteCollection = useCatalogStore((s) => s.deleteCollection);
  const pushToast = useShopStore((s) => s.pushToast);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string>(STUDIO_ASSETS.heroCampaign);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [visible, setVisible] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setSubtitle('');
    setDescription('');
    setImage(STUDIO_ASSETS.heroCampaign);
    setProductIds([]);
    setVisible(true);
    setFeatured(false);
    setOpen(true);
  };

  const openEdit = (col: Collection) => {
    setEditing(col);
    setTitle(col.title);
    setSubtitle(col.subtitle);
    setDescription(col.description);
    setImage(col.image);
    setProductIds(col.productIds);
    setVisible(col.visible);
    setFeatured(col.featured);
    setOpen(true);
  };

  const toggleProduct = (pid: string) => {
    setProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      slug: editing ? editing.slug : slugify(title),
      subtitle: subtitle.trim() || 'Curated edit',
      description: description.trim(),
      image,
      productIds,
      featured,
      visible,
      displayOrder: editing?.displayOrder ?? collections.length + 1,
    };
    try {
      setSaving(true);
      if (editing) {
        await updateCollection(editing.id, payload);
        pushToast(`Updated collection "${payload.title}".`);
      } else {
        await addCollection(payload);
        pushToast(`Created collection "${payload.title}".`, 'olive');
      }
      setOpen(false);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not save collection.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Collections</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Curate editorial groupings displayed in navigation menus and the Collections page.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          <Plus className="h-3.5 w-3.5" />
          New Collection
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {collections.map((col) => (
          <div key={col.id} className="flex flex-col border border-[#E8E8E5] bg-white">
            <div className="aspect-[16/10] overflow-hidden bg-[#F5F5F2]">
              <BrandImage src={col.image} alt={col.title} preset={col.imagePreset ?? 'top'} />
            </div>
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <p className="text-[11px] text-[#666663]">
                  {col.visible ? 'Visible' : 'Hidden'} · {col.productIds.length} products
                </p>
                <h2 className="mt-0.5 font-display text-base font-medium text-[#171717]">
                  {col.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-[#666663]">{col.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E8E8E5] pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(col)}
                  className="inline-flex h-8 items-center gap-1 border border-[#E8E8E5] px-2.5 text-xs hover:border-[#171717]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteCollection(col.id);
                      pushToast(`Deleted collection "${col.title}".`);
                    } catch (err) {
                      pushToast(getErrorMessage(err, 'Could not delete collection.'), 'error');
                    }
                  }}
                  className="inline-flex h-8 items-center gap-1 border border-[#E8E8E5] px-2.5 text-xs text-[#8B2E2E] hover:border-[#8B2E2E]"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit ${editing.title}` : 'New Collection'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium">Title</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} className="mz-input" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Subtitle</label>
              <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="mz-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium">Description</label>
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="mz-input resize-none" />
            </div>
          </div>

          <div className="flex items-center gap-4 border border-[#E8E8E5] p-3">
            <div className="h-16 w-24 shrink-0 overflow-hidden bg-[#F5F5F2]">
              <BrandImage src={image} alt="Cover" preset="top" />
            </div>
            <button
              type="button"
              onClick={() => setMediaOpen(true)}
              className="h-9 border border-[#171717] px-3 text-xs font-medium"
            >
              Select Cover Image
            </button>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium">Assigned Products ({productIds.length})</p>
            <div className="max-h-48 overflow-y-auto border border-[#E8E8E5] divide-y divide-[#E8E8E5] mz-scroll">
              {products.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs hover:bg-[#F5F5F2]/50"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={productIds.includes(p.id)}
                      onChange={() => toggleProduct(p.id)}
                      className="accent-[#171717]"
                    />
                    <span className="text-[#171717]">{p.title}</span>
                  </span>
                  <span className="capitalize text-[#666663]">{p.department}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-5 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="accent-[#171717]" />
              Visible on storefront
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-[#171717]" />
              Featured
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E8E8E5] pt-4">
            <button type="button" onClick={() => setOpen(false)} className="h-10 border border-[#E8E8E5] px-4 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center bg-[#171717] px-5 text-xs font-medium text-white disabled:opacity-60">
              <ButtonLoader loading={saving} loadingText="Saving…">Save Collection</ButtonLoader>
            </button>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        selectedUrl={image}
        onSelect={(url) => setImage(url)}
      />
    </div>
  );
}
