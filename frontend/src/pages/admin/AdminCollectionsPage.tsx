import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { Modal } from '../../components/common/Modal';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import type { Collection } from '../../types';
import { cn, slugify } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

/* Black & white toggle switch (UI only, still a real checkbox underneath) */
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <span className="relative inline-flex items-center">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="peer sr-only"
      />
      <span
        className={cn(
          'relative h-5 w-9 rounded-full bg-neutral-300 transition-colors',
          'peer-checked:bg-black peer-focus-visible:ring-2 peer-focus-visible:ring-black peer-focus-visible:ring-offset-2',
          "after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:content-['']",
          'peer-checked:after:translate-x-4'
        )}
      />
    </span>
  );
}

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

  /* UI-only: search inside the product picker */
  const [productQuery, setProductQuery] = useState('');

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.department || '').toLowerCase().includes(q)
    );
  }, [products, productQuery]);

  /* Display-only counts */
  const visibleCount = collections.filter((c) => c.visible).length;
  const featuredCount = collections.filter((c) => c.featured).length;
  const statCards = [
    { label: 'Collections', value: collections.length, dark: true },
    { label: 'Visible', value: visibleCount, dark: false },
    { label: 'Featured', value: featuredCount, dark: false },
  ];

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setSubtitle('');
    setDescription('');
    setImage(STUDIO_ASSETS.heroCampaign);
    setProductIds([]);
    setVisible(true);
    setFeatured(false);
    setProductQuery('');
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
    setProductQuery('');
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

  const labelCls = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-neutral-500';

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-black">Collections</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Curate editorial groupings displayed in navigation menus and the Collections page.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-black px-5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
        >
          <Plus className="h-3.5 w-3.5" />
          New Collection
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-3">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={cn(
              'rounded-2xl border p-4 shadow-xs',
              card.dark ? 'border-black bg-black text-white' : 'border-neutral-200 bg-white text-black'
            )}
          >
            <p
              className={cn(
                'text-[10px] font-semibold uppercase tracking-[0.14em]',
                card.dark ? 'text-white/60' : 'text-neutral-500'
              )}
            >
              {card.label}
            </p>
            <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Collection cards */}
      {collections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-14 text-center">
          <p className="text-sm text-neutral-500">No collections yet.</p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-full bg-black px-5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Create your first collection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {collections.map((col) => (
            <div
              key={col.id}
              className={cn(
                'group flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs transition-shadow hover:shadow-md',
                !col.visible && 'opacity-75'
              )}
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-neutral-100">
                <BrandImage src={col.image} alt={col.title} preset={col.imagePreset ?? 'top'} />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[10px] font-semibold',
                      col.visible
                        ? 'border-black bg-black text-white'
                        : 'border-neutral-300 bg-white text-neutral-600'
                    )}
                  >
                    {col.visible ? 'Visible' : 'Hidden'}
                  </span>
                  {col.featured && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-semibold text-black">
                      <Star className="h-2.5 w-2.5 fill-black" />
                      Featured
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                    {col.productIds.length} {col.productIds.length === 1 ? 'product' : 'products'}
                    {col.subtitle ? ` · ${col.subtitle}` : ''}
                  </p>
                  <h2 className="mt-1.5 font-display text-lg font-semibold text-black">{col.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-neutral-500">
                    {col.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2 border-t border-neutral-100 pt-4">
                  <button
                    type="button"
                    onClick={() => openEdit(col)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 text-xs font-medium text-black transition-colors hover:border-black"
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
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black bg-white px-4 text-xs font-medium text-black transition-colors hover:bg-black hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit ${editing.title}` : 'New Collection'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Title</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} className="mz-input" />
            </div>
            <div>
              <label className={labelCls}>Subtitle</label>
              <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="mz-input" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mz-input resize-none"
              />
            </div>
          </div>

          {/* Cover image */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
            <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-white">
              <BrandImage src={image} alt="Cover" preset="top" />
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="text-xs font-semibold text-black">Cover Image</p>
              <button
                type="button"
                onClick={() => setMediaOpen(true)}
                className="h-9 rounded-full border border-black bg-white px-4 text-xs font-medium text-black transition-colors hover:bg-black hover:text-white"
              >
                Select Cover Image
              </button>
            </div>
          </div>

          {/* Assigned products */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className={cn(labelCls, 'mb-0')}>Assigned Products</p>
              <span className="rounded-full bg-black px-2.5 py-0.5 text-[10px] font-semibold text-white">
                {productIds.length} selected
              </span>
            </div>
            <div className="overflow-hidden rounded-xl border border-neutral-200">
              <div className="relative border-b border-neutral-200 bg-neutral-50">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search products..."
                  className="h-10 w-full bg-transparent pr-3 pl-9 text-xs text-black outline-none placeholder:text-neutral-400"
                />
              </div>
              <div className="mz-scroll max-h-52 divide-y divide-neutral-100 overflow-y-auto">
                {filteredProducts.length === 0 ? (
                  <p className="p-5 text-center text-xs text-neutral-500">No products found.</p>
                ) : (
                  filteredProducts.map((p) => {
                    const on = productIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors',
                          on ? 'bg-neutral-50' : 'hover:bg-neutral-50'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleProduct(p.id)}
                            className="h-3.5 w-3.5 accent-black"
                          />
                          <span className={cn('truncate', on ? 'font-semibold text-black' : 'text-neutral-700')}>
                            {p.title}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium capitalize text-neutral-600">
                          {p.department}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Visibility switches */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-xs font-medium text-black">
              Visible on storefront
              <Toggle checked={visible} onChange={setVisible} label="Visible on storefront" />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-xs font-medium text-black">
              Featured
              <Toggle checked={featured} onChange={setFeatured} label="Featured" />
            </label>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 border-t border-neutral-200 pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-10 rounded-full border border-neutral-300 bg-white px-5 text-xs font-medium text-black transition-colors hover:border-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center rounded-full bg-black px-6 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
            >
              <ButtonLoader loading={saving} loadingText="Saving…">
                Save Collection
              </ButtonLoader>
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