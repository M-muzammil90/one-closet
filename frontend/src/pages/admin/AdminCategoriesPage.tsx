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
import { slugify } from '../../utils/format';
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Categories</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Adding or toggling a category updates storefront navigation, mega menus, homepage
            grids, filters, and product forms automatically.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#444441]">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-[#171717]"
            />
            Show archived
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border border-[#E8E8E5]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]">
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Department</th>
              <th className="px-4 py-3 font-medium text-right">Order</th>
              <th className="px-4 py-3 font-medium text-right">Products</th>
              <th className="px-4 py-3 font-medium">Enabled</th>
              <th className="px-4 py-3 font-medium">Nav</th>
              <th className="px-4 py-3 font-medium">Homepage</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {sorted.map((cat) => {
              const count = products.filter((p) => p.categoryId === cat.id).length;
              const parentName = cat.parentId
                ? categories.find((p) => p.id === cat.parentId)?.name
                : null;
              return (
                <tr key={cat.id} className={cat.archived ? 'bg-[#F5F5F2]/60 opacity-70' : 'hover:bg-[#F5F5F2]/40'}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-9 shrink-0 overflow-hidden bg-[#ECECE7]">
                        <BrandImage src={cat.image} alt={cat.name} preset={cat.imagePreset ?? 'center'} />
                      </div>
                      <div>
                        <p className="font-medium text-[#171717]">
                          {cat.name}
                          {cat.archived && <span className="ml-1.5 text-[10px] text-[#666663]">(Archived)</span>}
                        </p>
                        <p className="font-mono text-[11px] text-[#666663]">
                          /{cat.slug}
                          {parentName ? ` · Parent: ${parentName}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize text-[#444441]">{cat.department}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{cat.displayOrder}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{count}</td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={cat.enabled}
                      onChange={(e) => updateCategory(cat.id, { enabled: e.target.checked })}
                      aria-label={`Enable ${cat.name}`}
                      className="accent-[#171717]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={cat.showInNav}
                      onChange={(e) => updateCategory(cat.id, { showInNav: e.target.checked })}
                      aria-label={`Show ${cat.name} in navigation`}
                      className="accent-[#171717]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={cat.showOnHomepage}
                      onChange={(e) => updateCategory(cat.id, { showOnHomepage: e.target.checked })}
                      aria-label={`Show ${cat.name} on homepage`}
                      className="accent-[#171717]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center hover:bg-[#ECECE7]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateCategory(cat.id, { archived: !cat.archived });
                          pushToast(cat.archived ? `Restored ${cat.name}.` : `Archived ${cat.name}.`);
                        }}
                        aria-label={cat.archived ? `Restore ${cat.name}` : `Archive ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center hover:bg-[#ECECE7]"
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
                            await deleteCategory(cat.id);
                            pushToast(`Deleted category "${cat.name}".`);
                          } catch (err) {
                            pushToast(getErrorMessage(err, 'Could not delete category.'), 'error');
                          }
                        }}
                        aria-label={`Delete ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center text-[#666663] hover:bg-[#FDF5F5] hover:text-[#8B2E2E]"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Category: ${editing.name}` : 'Add Category'}
        subtitle="Future examples: Jackets, Shoes, Accessories, Bags, Perfumes."
      >
        <form id="category-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium">Category Name</label>
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="e.g. Jackets"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Slug (optional)</label>
              <input
                value={draft.slug}
                onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
                placeholder="auto-generated"
                className="mz-input font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Department</label>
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
              <label className="mb-1.5 block text-xs font-medium">Parent Category</label>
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
              <label className="mb-1.5 block text-xs font-medium">Description</label>
              <textarea
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                className="mz-input resize-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Display Order</label>
              <input
                type="number"
                min={1}
                value={draft.displayOrder}
                onChange={(e) => setDraft((d) => ({ ...d, displayOrder: Number(e.target.value) || 1 }))}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Image Framing</label>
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

          <div className="flex flex-wrap items-center gap-3 border border-[#E8E8E5] p-3">
            <div className="h-20 w-16 shrink-0 overflow-hidden bg-[#F5F5F2]">
              <BrandImage src={draft.image} alt={draft.name || 'Category'} preset={draft.imagePreset} />
            </div>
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
              className="inline-flex h-9 items-center gap-1.5 bg-[#171717] px-3.5 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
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
              className="h-9 border border-[#171717] px-3.5 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white"
            >
              Media Library
            </button>
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft((d) => ({ ...d, enabled: e.target.checked }))}
                className="accent-[#171717]"
              />
              Enabled
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.showInNav}
                onChange={(e) => setDraft((d) => ({ ...d, showInNav: e.target.checked }))}
                className="accent-[#171717]"
              />
              Show in navigation
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.showOnHomepage}
                onChange={(e) => setDraft((d) => ({ ...d, showOnHomepage: e.target.checked }))}
                className="accent-[#171717]"
              />
              Show on homepage
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E8E8E5] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 border border-[#E8E8E5] px-4 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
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
