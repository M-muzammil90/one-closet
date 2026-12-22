import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ImagePlus, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { Modal } from '../../components/common/Modal';
import { BannerBlock } from '../../components/storefront/BannerBlock';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Banner, BannerLocation, ImagePosition, TextAlignment } from '../../types';
import { uploadImageFile } from '../../utils/imageUpload';
import { getErrorMessage } from '../../services/api';

/* ---------- Soft neutral design classes ---------- */
const field =
  'w-full rounded-md border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-800 outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200';
const labelCls = 'mb-1.5 block text-xs font-medium text-neutral-600';
const softBtn =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100';
const darkBtn =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-neutral-800 px-4 text-xs font-medium text-white hover:bg-neutral-700 disabled:opacity-50';

const LOCATIONS: { value: BannerLocation; label: string }[] = [
  { value: 'homepage_hero', label: 'Homepage Hero Slider' },
  { value: 'fabrics_page', label: 'Fabrics Page Slider' },
  { value: 'men_page', label: 'Men Page' },
  { value: 'women_page', label: 'Women Page' },
  { value: 'shop_page', label: 'Shop Page' },
  { value: 'category_page', label: 'Category Page' },
  { value: 'editorial_section', label: 'Editorial Section' },
  { value: 'product_campaign', label: 'Product Campaign' },
  { value: 'above_footer', label: 'Above Footer' },
];

const POSITIONS: { value: ImagePosition; label: string }[] = [
  { value: 'center', label: 'Center' },
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'center-right', label: 'Center Right' },
];

const IMAGE_FIELDS = [
  { key: 'desktopImage', title: 'Desktop Banner Image', hint: 'Recommended wide 16:9 landscape', alt: 'Desktop preview', thumb: 'w-24' },
  { key: 'mobileImage', title: 'Mobile Banner Image', hint: 'Optional separate mobile crop', alt: 'Mobile preview', thumb: 'w-14' },
] as const;

type BannerDraft = Omit<Banner, 'id'>;

const EMPTY_BANNER: BannerDraft = {
  name: '',
  desktopImage: STUDIO_ASSETS.heroCampaign,
  mobileImage: STUDIO_ASSETS.heroCampaign,
  heading: '',
  subtitle: '',
  description: '',
  buttonText: '',
  buttonLink: '/shop',
  secondaryButtonText: '',
  secondaryButtonLink: '',
  textAlignment: 'left',
  imagePosition: 'center',
  overlayStrength: 0,
  textTheme: 'light',
  location: 'homepage_hero',
  categorySlug: '',
  displayOrder: 1,
  visible: true,
};

export function AdminBannersPage() {
  const banners = useCmsStore((s) => s.banners);
  const addBanner = useCmsStore((s) => s.addBanner);
  const updateBanner = useCmsStore((s) => s.updateBanner);
  const deleteBanner = useCmsStore((s) => s.deleteBanner);
  const loadMedia = useCmsStore((s) => s.loadMedia);
  const homepageSections = useCmsStore((s) => s.homepageSections);
  const updateSection = useCmsStore((s) => s.updateSection);
  const categories = useCatalogStore((s) => s.categories);
  const pushToast = useShopStore((s) => s.pushToast);

  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [draft, setDraft] = useState<BannerDraft>(EMPTY_BANNER);
  const [mediaTarget, setMediaTarget] = useState<'desktopImage' | 'mobileImage' | null>(null);
  const [uploadingField, setUploadingField] = useState<'desktopImage' | 'mobileImage' | null>(null);
  const [quickUploading, setQuickUploading] = useState(false);

  const desktopUploadRef = useRef<HTMLInputElement>(null);
  const mobileUploadRef = useRef<HTMLInputElement>(null);
  const quickHeroUploadRef = useRef<HTMLInputElement>(null);

  const filtered = banners
    .filter((b) => (locationFilter === 'all' ? true : b.location === locationFilter))
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const heroSlideCount = banners.filter((b) => b.location === 'homepage_hero' && b.visible).length;

  const openNew = (defaultLocation: BannerLocation = 'homepage_hero') => {
    setEditing(null);
    const heroCount = banners.filter((b) => b.location === defaultLocation).length;
    setDraft({
      ...EMPTY_BANNER,
      location: defaultLocation,
      displayOrder: heroCount + 1,
      name:
        defaultLocation === 'homepage_hero'
          ? `Hero Slide ${heroCount + 1}`
          : `Banner ${banners.length + 1}`,
    });
    setOpen(true);
  };

  const openEdit = (b: Banner) => {
    setEditing(b);
    setDraft({
      name: b.name,
      desktopImage: b.desktopImage,
      mobileImage: b.mobileImage,
      heading: b.heading,
      subtitle: b.subtitle,
      description: b.description,
      buttonText: b.buttonText,
      buttonLink: b.buttonLink,
      secondaryButtonText: b.secondaryButtonText ?? '',
      secondaryButtonLink: b.secondaryButtonLink ?? '',
      textAlignment: b.textAlignment,
      imagePosition: b.imagePosition,
      overlayStrength: b.overlayStrength,
      textTheme: b.textTheme ?? 'light',
      location: b.location,
      categorySlug: b.categorySlug ?? '',
      displayOrder: b.displayOrder,
      visible: b.visible,
    });
    setOpen(true);
  };

  const handleQuickSliderUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setQuickUploading(true);
      const uploaded = await uploadImageFile(file, {
        category: 'campaign',
        folder: 'zevrano/banners',
        alt: file.name,
      });
      await loadMedia().catch(() => {});
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Uploaded Hero Banner';

      await Promise.all(
        banners
          .filter((b) => b.location === 'homepage_hero')
          .map((b) => updateBanner(b.id, { displayOrder: b.displayOrder + 1 }))
      );

      const created = await addBanner({
        name: cleanName,
        desktopImage: uploaded.url,
        mobileImage: uploaded.url,
        desktopImagePublicId: uploaded.publicId || '',
        mobileImagePublicId: uploaded.publicId || '',
        heading: '',
        subtitle: '',
        description: '',
        buttonText: '',
        buttonLink: '/shop',
        textAlignment: 'left',
        imagePosition: 'center',
        overlayStrength: 0,
        textTheme: 'light',
        location: 'homepage_hero',
        displayOrder: 1,
        visible: true,
      });

      const heroSection = homepageSections.find((s) => s.type === 'hero_banner');
      if (heroSection) {
        await updateSection(heroSection.id, { bannerId: created.id, visible: true });
      }
      pushToast(`"${cleanName}" uploaded to Cloudinary and set as Hero Slide #1!`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to upload image.'), 'error');
    } finally {
      setQuickUploading(false);
      if (quickHeroUploadRef.current) quickHeroUploadRef.current.value = '';
    }
  };

  const handleDirectUpload = async (field: 'desktopImage' | 'mobileImage', files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingField(field);
      const uploaded = await uploadImageFile(file, {
        category: 'campaign',
        folder: 'zevrano/banners',
        alt: file.name,
      });
      await loadMedia().catch(() => {});
      setDraft((d) => ({
        ...d,
        [field]: uploaded.url,
        ...(field === 'desktopImage' && !editing ? { mobileImage: uploaded.url } : {}),
      }));
      pushToast('Image uploaded to Cloudinary and applied to banner preview.', 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to upload image.'), 'error');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    try {
      if (editing) {
        await updateBanner(editing.id, draft);
        pushToast(`Updated "${draft.name}" — live on storefront.`, 'olive');
      } else {
        const created = await addBanner(draft);
        if (draft.location === 'homepage_hero' && draft.displayOrder === 1) {
          const heroSection = homepageSections.find((s) => s.type === 'hero_banner');
          if (heroSection) {
            await updateSection(heroSection.id, { bannerId: created.id, visible: true });
          }
        }
        pushToast(
          draft.location === 'homepage_hero'
            ? `Added "${draft.name}" to Homepage Hero Slider.`
            : `Created banner "${draft.name}".`,
          'olive'
        );
      }
      setOpen(false);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not save banner.'), 'error');
    }
  };

  /* Text input helper (sirf UI) */
  const textInput = (
    title: string,
    key: 'subtitle' | 'heading' | 'buttonText' | 'buttonLink',
    placeholder?: string
  ) => (
    <div>
      <label className={labelCls}>{title}</label>
      <input
        value={draft[key]}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        placeholder={placeholder}
        className={field}
      />
    </div>
  );

  return (
    <div className="space-y-6 text-neutral-800">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Banner Manager</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Upload images directly to add or update slides in the Homepage Hero Slider ({heroSlideCount}{' '}
            active slides) and campaign placements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/" className={softBtn}>
            View Live Slider
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button type="button" onClick={() => openNew('homepage_hero')} className={darkBtn}>
            <Plus className="h-3.5 w-3.5" />
            Add Custom Banner
          </button>
        </div>
      </div>

      {/* Quick upload */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-5 py-4">
        <div>
          <p className="font-display text-sm font-medium">Quick Upload Image to Homepage Banner Slider</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            Choose any banner image from your device — it automatically sets as Slide #1 on the homepage
            slider with zero obstructing text overlay.
          </p>
        </div>
        <div>
          <input
            ref={quickHeroUploadRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleQuickSliderUpload(e.target.files)}
          />
          <button type="button" disabled={quickUploading} onClick={() => quickHeroUploadRef.current?.click()} className={darkBtn}>
            <ImagePlus className="h-4 w-4" />
            {quickUploading ? 'Uploading Banner...' : 'Upload & Set on Homepage Banner'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className={`${field} max-w-60`}
          aria-label="Filter banners by location"
        >
          <option value="all">All locations ({banners.length})</option>
          {LOCATIONS.map((loc) => (
            <option key={loc.value} value={loc.value}>{loc.label}</option>
          ))}
        </select>
        <p className="text-xs text-neutral-500">
          Tip: Leave heading &amp; button blank with 0% overlay if your uploaded banner image already contains
          artwork/text.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((banner) => (
          <div key={banner.id} className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
            <div className="relative aspect-[16/8] overflow-hidden bg-neutral-100">
              <BrandImage src={banner.desktopImage} alt={banner.name} preset="center" />
              <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-neutral-700">
                {banner.visible ? 'Visible' : 'Hidden'}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="flex-1">
                <p className="text-xs text-neutral-500">
                  {LOCATIONS.find((l) => l.value === banner.location)?.label}
                  {banner.categorySlug ? ` · /${banner.categorySlug}` : ''}
                </p>
                <p className="font-display text-base font-medium">{banner.heading || banner.name}</p>
                <p className="mt-1 text-xs text-neutral-500">
                  {banner.name} · Order {banner.displayOrder} · Overlay {banner.overlayStrength}%
                </p>
              </div>
              <div className="flex items-center gap-2 border-t border-neutral-100 pt-3">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await updateBanner(banner.id, { visible: !banner.visible });
                    } catch (err) {
                      pushToast(getErrorMessage(err, 'Could not update banner.'), 'error');
                    }
                  }}
                  className={softBtn}
                >
                  {banner.visible ? 'Hide' : 'Show'}
                </button>
                <button type="button" onClick={() => openEdit(banner)} aria-label={`Edit ${banner.name}`} className={softBtn}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteBanner(banner.id);
                      pushToast(`Deleted banner "${banner.name}".`);
                    } catch (err) {
                      pushToast(getErrorMessage(err, 'Could not delete banner.'), 'error');
                    }
                  }}
                  aria-label={`Delete ${banner.name}`}
                  className={`${softBtn} ml-auto`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
            No banners here yet. Add one to get started.
          </p>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit Banner: ${editing.name}` : 'Add Banner / Hero Slide'}
        subtitle="Upload your own image directly or pick from studio assets. Changes appear immediately on the storefront."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="overflow-hidden rounded-xl border border-neutral-200">
            <BannerBlock
              banner={{ ...draft, id: 'preview' }}
              variant={draft.location === 'above_footer' ? 'brand_footer' : 'editorial'}
              previewMode
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {IMAGE_FIELDS.map((img) => {
              const inputRef = img.key === 'desktopImage' ? desktopUploadRef : mobileUploadRef;
              return (
                <div key={img.key} className="space-y-3 rounded-xl bg-neutral-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-14 shrink-0 overflow-hidden rounded-md bg-neutral-100 ${img.thumb}`}>
                      <BrandImage src={draft[img.key]} alt={img.alt} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium">{img.title}</p>
                      <p className="text-[11px] text-neutral-500">{img.hint}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={inputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleDirectUpload(img.key, e.target.files)}
                    />
                    <button type="button" disabled={uploadingField === img.key} onClick={() => inputRef.current?.click()} className={darkBtn}>
                      <Upload className="h-3 w-3" />
                      {uploadingField === img.key ? 'Uploading...' : 'Upload Image'}
                    </button>
                    <button type="button" onClick={() => setMediaTarget(img.key)} className={softBtn}>
                      Media Library
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Banner Name</label>
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className={field}
              />
            </div>
            <div>
              <label className={labelCls}>Placement Location</label>
              <select
                value={draft.location}
                onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value as BannerLocation }))}
                className={field}
              >
                {LOCATIONS.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </div>
            {draft.location === 'category_page' && (
              <div className="sm:col-span-2">
                <label className={labelCls}>Target Category</label>
                <select
                  value={draft.categorySlug ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, categorySlug: e.target.value }))}
                  className={field}
                >
                  <option value="">Select a category</option>
                  {categories
                    .filter((c) => !c.archived)
                    .map((c) => (
                      <option key={c.id} value={c.slug}>{c.name} (/{c.slug})</option>
                    ))}
                </select>
              </div>
            )}
            {textInput('Subtitle (optional)', 'subtitle', 'Leave blank for pure image banner')}
            {textInput('Heading (optional)', 'heading', 'Leave blank for pure image banner')}
            <div className="sm:col-span-2">
              <label className={labelCls}>Description (optional)</label>
              <textarea
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                className={`${field} resize-none`}
              />
            </div>
            {textInput('Primary Button Text (optional)', 'buttonText', 'e.g. Shop Now')}
            {textInput('Primary Button Link', 'buttonLink')}
            <div>
              <label className={labelCls}>Text Alignment</label>
              <select
                value={draft.textAlignment}
                onChange={(e) => setDraft((d) => ({ ...d, textAlignment: e.target.value as TextAlignment }))}
                className={field}
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Image Position</label>
              <select
                value={draft.imagePosition}
                onChange={(e) => setDraft((d) => ({ ...d, imagePosition: e.target.value as ImagePosition }))}
                className={field}
              >
                {POSITIONS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Overlay Strength ({draft.overlayStrength}%)</label>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={draft.overlayStrength}
                onChange={(e) => setDraft((d) => ({ ...d, overlayStrength: Number(e.target.value) }))}
                className="w-full accent-neutral-700"
              />
            </div>
            <div>
              <label className={labelCls}>Text Contrast Theme</label>
              <select
                value={draft.textTheme ?? 'light'}
                onChange={(e) => setDraft((d) => ({ ...d, textTheme: e.target.value as 'light' | 'dark' }))}
                className={field}
              >
                <option value="light">Light text (dark overlay)</option>
                <option value="dark">Dark text (light overlay)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Slide / Display Order</label>
              <input
                type="number"
                min={1}
                value={draft.displayOrder}
                onChange={(e) => setDraft((d) => ({ ...d, displayOrder: Number(e.target.value) || 1 }))}
                className={`${field} tabular-nums`}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={draft.visible}
                  onChange={(e) => setDraft((d) => ({ ...d, visible: e.target.checked }))}
                  className="h-4 w-4 accent-neutral-700"
                />
                Visible on storefront
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
            <button type="button" onClick={() => setOpen(false)} className={softBtn}>
              Cancel
            </button>
            <button type="submit" className={darkBtn}>
              {editing ? 'Save Banner' : 'Publish to Banner Slider'}
            </button>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={mediaTarget !== null}
        onClose={() => setMediaTarget(null)}
        onSelect={(url) => {
          if (mediaTarget) setDraft((d) => ({ ...d, [mediaTarget]: url }));
        }}
      />
    </div>
  );
}