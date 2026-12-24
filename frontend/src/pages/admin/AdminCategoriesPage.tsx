import { useRef, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { Modal } from '../../components/common/Modal';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { FOCAL_PRESET_OPTIONS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Category, Department, ImageFocalPreset } from '../../types';
import { cn, slugify } from '../../utils/format';
import { uploadImageFile } from '../../utils/imageUpload';
import { getErrorMessage } from '../../services/api';

interface CategoryDraft {
  name: string;
  slug: string;
  description: string;
  image: string;
  imagePreset: ImageFocalPreset;
  parentId: string;
  department: Department;
  enabled: boolean;
  showInNav: boolean;
  showOnHomepage: boolean;
  displayOrder: number;
}

const EMPTY_DRAFT: CategoryDraft = {
  name: '',
  slug: '',
  description: '',
  image: '',
  imagePreset: 'upper-body',
  parentId: '',
  department: 'unisex',
  enabled: true,
  showInNav: true,
  showOnHomepage: true,
  displayOrder: 7,
};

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
    <label className="relative inline-flex cursor-pointer items-center">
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
    </label>
  );
}

export function AdminCategoriesPage() {
  const categories = useCatalogStore((s) => s.categories);
  const products = useCatalogStore((s) => s.products);
  const addCategory = useCatalogStore((s) => s.addCategory);
  const updateCategory = useCatalogStore((s) => s.updateCategory);
  const deleteCategory = useCatalogStore((s) => s.deleteCategory);
  const loadMedia = useCmsStore((s) => s.loadMedia);
  const pushToast = useShopStore((s) => s.pushToast);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [draft, setDraft] = useState<CategoryDraft>(EMPTY_DRAFT);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const catFileRef = useRef<HTMLInputElement>(null);

  const sorted = [...categories]
    .filter((c) => (showArchived ? true : !c.archived))
    .sort((a, b) => a.displayOrder - b.displayOrder);

  /* Display-only counts */
  const archivedCount = categories.filter((c) => c.archived).length;
  const activeCount = categories.filter((c) => !c.archived && c.enabled).length;
  const statCards = [
    { label: 'Total Categories', value: categories.length, dark: true },
    { label: 'Active', value: activeCount, dark: false },
    { label: 'Archived', value: archivedCount, dark: false },
  ];

  const openCreate = () => {
    setEditing(null);
    setDraft({ ...EMPTY_DRAFT, displayOrder: categories.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setDraft({
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      image: cat.image,
      imagePreset: cat.imagePreset ?? 'center',
      parentId: cat.parentId ?? '',
      department: cat.department,
      enabled: cat.enabled,
      showInNav: cat.showInNav,
      showOnHomepage: cat.showOnHomepage,
      displayOrder: cat.displayOrder,
    });
    setModalOpen(true);
  };

  const handleCatImageUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingImg(true);
      const uploaded = await uploadImageFile(file, {
        category: 'category',
        folder: 'zevrano/categories',
        alt: file.name,
      });
      await loadMedia().catch(() => {});
      setDraft((d) => ({ ...d, image: uploaded.url }));
      pushToast('Uploaded category image to Cloudinary.', 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to upload category image.'), 'error');
    } finally {
      setUploadingImg(false);
      if (catFileRef.current) catFileRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const payload = {
      name: draft.name.trim(),
      slug: draft.slug.trim() ? slugify(draft.slug) : slugify(draft.name),
      description: draft.description.trim(),
      image: draft.image,
      imagePreset: draft.imagePreset,
      parentId: draft.parentId || null,
      department: draft.department,
      enabled: draft.enabled,
      archived: editing?.archived ?? false,
      showInNav: draft.showInNav,
      showOnHomepage: draft.showOnHomepage,
      displayOrder: Number(draft.displayOrder) || 1,
    };
    try {
      setSaving(true);
      if (editing) {
        await updateCategory(editing.id, payload);
        pushToast(`Updated category "${payload.name}".`);
      } else {
        await addCategory(payload);
        pushToast(`Added category "${payload.name}" — saved to MongoDB.`, 'olive');
      }
      setModalOpen(false);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not save category.'), 'error');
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
          <h1 className="font-display text-2xl font-semibold tracking-tight text-black">Categories</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Adding or toggling a category updates storefront navigation, mega menus, homepage
            grids, filters, and product forms automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-black">
            <Toggle checked={showArchived} onChange={setShowArchived} label="Show archived" />
            Show archived
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-black px-5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>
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

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold">Department</th>
                <th className="px-5 py-3.5 text-right font-semibold">Order</th>
                <th className="px-5 py-3.5 text-right font-semibold">Products</th>
                <th className="px-5 py-3.5 font-semibold">Enabled</th>
                <th className="px-5 py-3.5 font-semibold">Nav</th>
                <th className="px-5 py-3.5 font-semibold">Homepage</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center text-sm text-neutral-500">
                    No categories found.
                  </td>
                </tr>
              )}
              {sorted.map((cat) => {
                const count = products.filter((p) => p.categoryId === cat.id).length;
                const parentName = cat.parentId
                  ? categories.find((p) => p.id === cat.parentId)?.name
                  : null;
                return (
                  <tr
                    key={cat.id}
                    className={cn(
                      'transition-colors',
                      cat.archived ? 'bg-neutral-50 opacity-60' : 'hover:bg-neutral-50'
                    )}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
                          <BrandImage src={cat.image} alt={cat.name} preset={cat.imagePreset ?? 'center'} />
                        </div>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-black">
                            {cat.name}
                            {cat.archived && (
                              <span className="rounded-full border border-neutral-300 bg-white px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-neutral-500">
                                Archived
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-neutral-500">
                            /{cat.slug}
                            {parentName ? ` · Parent: ${parentName}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-semibold capitalize text-black">
                        {cat.department}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-mono tabular-nums text-neutral-700">
                      {cat.displayOrder}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold tabular-nums text-black">{count}</td>
                    <td className="px-5 py-4">
                      <Toggle
                        checked={cat.enabled}
                        onChange={(v) => updateCategory(cat.id, { enabled: v })}
                        label={`Enable ${cat.name}`}
                      />
                    </td>
                    <td className="px-5 py-4">
                      <Toggle
                        checked={cat.showInNav}
                        onChange={(v) => updateCategory(cat.id, { showInNav: v })}
                        label={`Show ${cat.name} in navigation`}
                      />
                    </td>
                    <td className="px-5 py-4">
                      <Toggle
                        checked={cat.showOnHomepage}
                        onChange={(v) => updateCategory(cat.id, { showOnHomepage: v })}
                        label={`Show ${cat.name} on homepage`}
                      />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          aria-label={`Edit ${cat.name}`}
                          title="Edit"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateCategory(cat.id, { archived: !cat.archived });
                              pushToast(cat.archived ? `Restored ${cat.name}.` : `Archived ${cat.name}.`);
                            } catch (err) {
                              pushToast(getErrorMessage(err, 'Could not update category.'), 'error');
                            }
                          }}
                          aria-label={cat.archived ? `Restore ${cat.name}` : `Archive ${cat.name}`}
                          title={cat.archived ? 'Restore' : 'Archive'}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black hover:text-white"
                        >
                          {cat.archived ? (
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const result = await deleteCategory(cat.id);
                              pushToast(result.archived
                                ? `Archived category "${cat.name}" because products or subcategories still use it.`
                                : `Deleted category "${cat.name}".`);
                            } catch (err) {
                              pushToast(getErrorMessage(err, 'Could not delete category.'), 'error');
                            }
                          }}
                          aria-label={`Delete ${cat.name}`}
                          title="Delete"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-black hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Category: ${editing.name}` : 'Add Category'}
        subtitle="Future examples: Jackets, Shoes, Accessories, Bags, Perfumes."
      >
        <form id="category-form" onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Category Name</label>
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="e.g. Jackets"
                className="mz-input"
              />
            </div>
            <div>
              <label className={labelCls}>Slug (optional)</label>
              <input
                value={draft.slug}
                onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
                placeholder="auto-generated"
                className="mz-input font-mono text-xs"
              />
            </div>
            <div>
              <label className={labelCls}>Department</label>
              <select
                value={draft.department}
                onChange={(e) => setDraft((d) => ({ ...d, department: e.target.value as Department }))}
                className="mz-input"
              >
                <option value="unisex">Unisex (Men &amp; Women)</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Parent Category</label>
              <select
                value={draft.parentId}
                onChange={(e) => setDraft((d) => ({ ...d, parentId: e.target.value }))}
                className="mz-input"
              >
                <option value="">None (Top level)</option>
                {categories
                  .filter((c) => c.id !== editing?.id && !c.archived)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Description</label>
              <textarea
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                className="mz-input resize-none"
              />
            </div>
            <div>
              <label className={labelCls}>Display Order</label>
              <input
                type="number"
                min={1}
                value={draft.displayOrder}
                onChange={(e) => setDraft((d) => ({ ...d, displayOrder: Number(e.target.value) || 1 }))}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className={labelCls}>Image Framing</label>
              <select
                value={draft.imagePreset}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, imagePreset: e.target.value as ImageFocalPreset }))
                }
                className="mz-input"
              >
                {FOCAL_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Image */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
            <div className="h-24 w-[76px] shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-white">
              <BrandImage src={draft.image} alt={draft.name || 'Category'} preset={draft.imagePreset} />
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="text-xs font-semibold text-black">Category Image</p>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={catFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleCatImageUpload(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploadingImg}
                  onClick={() => catFileRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-black px-4 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
                >
                  <ButtonLoader loading={uploadingImg} loadingText="Uploading…">
                    <span className="inline-flex items-center gap-1.5">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload to Cloudinary</span>
                    </span>
                  </ButtonLoader>
                </button>
                <button
                  type="button"
                  onClick={() => setMediaOpen(true)}
                  className="h-9 rounded-full border border-black bg-white px-4 text-xs font-medium text-black transition-colors hover:bg-black hover:text-white"
                >
                  Media Library
                </button>
              </div>
            </div>
          </div>

          {/* Visibility switches */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { key: 'enabled', label: 'Enabled' },
              { key: 'showInNav', label: 'Show in navigation' },
              { key: 'showOnHomepage', label: 'Show on homepage' },
            ].map((opt) => (
              <label
                key={opt.key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-xs font-medium text-black"
              >
                {opt.label}
                <Toggle
                  checked={draft[opt.key as 'enabled' | 'showInNav' | 'showOnHomepage']}
                  onChange={(v) => setDraft((d) => ({ ...d, [opt.key]: v }))}
                  label={opt.label}
                />
              </label>
            ))}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 border-t border-neutral-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
                {editing ? 'Save Category' : 'Create Category'}
              </ButtonLoader>
            </button>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        selectedUrl={draft.image}
        onSelect={(url) => setDraft((d) => ({ ...d, image: url }))}
      />
    </div>
  );
}
