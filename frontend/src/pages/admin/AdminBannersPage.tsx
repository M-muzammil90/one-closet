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

  const heroSlideCount = banners.filter(
    (b) => b.location === 'homepage_hero' && b.visible
  ).length;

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

  const handleDirectUpload = async (
    field: 'desktopImage' | 'mobileImage',
    files: FileList | null
  ) => {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Banner Manager</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Upload images directly to add or update slides in the Homepage Hero Slider ({heroSlideCount}{' '}
            active slides) and campaign placements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-1.5 border border-[#E8E8E5] px-3.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            View Live Slider
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => openNew('homepage_hero')}
            className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Custom Banner
          </button>
        </div>
      </div>

      {/* Quick 1-click upload box directly to Hero Slider */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#CBD3C2] bg-[#F1F4EE]/75 px-5 py-4">
        <div>
          <p className="font-display text-sm font-medium text-[#171717]">
            Quick Upload Image to Homepage Banner Slider
          </p>
          <p className="mt-0.5 text-xs text-[#444441]">
            Choose any banner image from your device — it automatically sets as Slide #1 on the
            homepage slider with zero obstructing text overlay.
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
          <button
            type="button"
            disabled={quickUploading}
            onClick={() => quickHeroUploadRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#343B2E] px-4 text-xs font-medium text-white transition-colors hover:bg-[#171717]"
          >
            <ImagePlus className="h-4 w-4" />
            {quickUploading ? 'Uploading Banner...' : 'Upload & Set on Homepage Banner'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="mz-input w-60"
          aria-label="Filter banners by location"
        >
          <option value="all">All locations ({banners.length})</option>
          {LOCATIONS.map((loc) => (
            <option key={loc.value} value={loc.value}>
              {loc.label}
            </option>
          ))}
        </select>
        <p className="text-xs text-[#666663]">
          Tip: Leave heading &amp; button blank with 0% overlay if your uploaded banner image already
          contains artwork/text.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((banner) => (
          <div key={banner.id} className="flex flex-col border border-[#E8E8E5] bg-white">
            <div className="relative aspect-[16/8] overflow-hidden bg-[#ECECE7]">
              <BrandImage src={banner.desktopImage} alt={banner.name} preset="center" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <p className="text-[11px] text-white/80">
                  {LOCATIONS.find((l) => l.value === banner.location)?.label}
                  {banner.categorySlug ? ` · /${banner.categorySlug}` : ''}
                </p>
                <p className="font-display text-base font-medium">
                  {banner.heading || banner.name}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
              <div>
                <p className="font-medium text-[#171717]">{banner.name}</p>
                <p className="text-[11px] text-[#666663]">
                  Order {banner.displayOrder} · {banner.visible ? 'Visible' : 'Hidden'} · Overlay{' '}
                  {banner.overlayStrength}%
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await updateBanner(banner.id, { visible: !banner.visible });
                    } catch (err) {
                      pushToast(getErrorMessage(err, 'Could not update banner.'), 'error');
                    }
                  }}
                  className="h-8 border border-[#E8E8E5] px-2.5 text-[11px] hover:border-[#171717]"
                >
                  {banner.visible ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(banner)}
                  aria-label={`Edit ${banner.name}`}
                  className="flex h-8 w-8 items-center justify-center border border-[#E8E8E5] hover:border-[#171717]"
                >
                  <Pencil className="h-3.5 w-3.5" />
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
                  className="flex h-8 w-8 items-center justify-center border border-[#E8E8E5] text-[#8B2E2E] hover:border-[#8B2E2E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit Banner: ${editing.name}` : 'Add Banner / Hero Slide'}
        subtitle="Upload your own image directly or pick from studio assets. Changes appear immediately on the storefront."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {/* Live mini preview */}
          <div className="overflow-hidden rounded-lg border border-[#E8E8E5]">
            <BannerBlock
              banner={{ ...draft, id: 'preview' }}
              variant={draft.location === 'above_footer' ? 'brand_footer' : 'editorial'}
              previewMode
            />
          </div>

          {/* Direct Upload & Media Picker */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="border border-[#E8E8E5] bg-[#F5F5F2]/50 p-3.5 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="h-14 w-24 shrink-0 overflow-hidden bg-[#ECECE7]">
                  <BrandImage src={draft.desktopImage} alt="Desktop preview" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#171717]">Desktop Banner Image</p>
                  <p className="text-[11px] text-[#666663]">Recommended wide 16:9 landscape</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={desktopUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleDirectUpload('desktopImage', e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploadingField === 'desktopImage'}
                  onClick={() => desktopUploadRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#343B2E]"
                >
                  <Upload className="h-3 w-3" />
                  {uploadingField === 'desktopImage' ? 'Uploading...' : 'Upload Image'}
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTarget('desktopImage')}
                  className="h-8 border border-[#E8E8E5] bg-white px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
                >
                  Media Library
                </button>
              </div>
            </div>

            <div className="border border-[#E8E8E5] bg-[#F5F5F2]/50 p-3.5 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden bg-[#ECECE7]">
                  <BrandImage src={draft.mobileImage} alt="Mobile preview" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#171717]">Mobile Banner Image</p>
                  <p className="text-[11px] text-[#666663]">Optional separate mobile crop</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={mobileUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleDirectUpload('mobileImage', e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploadingField === 'mobileImage'}
                  onClick={() => mobileUploadRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#343B2E]"
                >
                  <Upload className="h-3 w-3" />
                  {uploadingField === 'mobileImage' ? 'Uploading...' : 'Upload Image'}
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTarget('mobileImage')}
                  className="h-8 border border-[#E8E8E5] bg-white px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
                >
                  Media Library
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Banner Name</label>
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Placement Location</label>
              <select
                value={draft.location}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, location: e.target.value as BannerLocation }))
                }
                className="mz-input"
              >
                {LOCATIONS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            {draft.location === 'category_page' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Target Category</label>
                <select
                  value={draft.categorySlug ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, categorySlug: e.target.value }))}
                  className="mz-input"
                >
                  <option value="">Select a category</option>
                  {categories
                    .filter((c) => !c.archived)
                    .map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name} (/{c.slug})
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium">Subtitle (optional)</label>
              <input
                value={draft.subtitle}
                onChange={(e) => setDraft((d) => ({ ...d, subtitle: e.target.value }))}
                placeholder="Leave blank for pure image banner"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Heading (optional)</label>
              <input
                value={draft.heading}
                onChange={(e) => setDraft((d) => ({ ...d, heading: e.target.value }))}
                placeholder="Leave blank for pure image banner"
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Description (optional)</label>
              <textarea
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                className="mz-input resize-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Primary Button Text (optional)</label>
              <input
                value={draft.buttonText}
                onChange={(e) => setDraft((d) => ({ ...d, buttonText: e.target.value }))}
                placeholder="e.g. Shop Now"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Primary Button Link</label>
              <input
                value={draft.buttonLink}
                onChange={(e) => setDraft((d) => ({ ...d, buttonLink: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Text Alignment</label>
              <select
                value={draft.textAlignment}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, textAlignment: e.target.value as TextAlignment }))
                }
                className="mz-input"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Image Position</label>
              <select
                value={draft.imagePosition}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, imagePosition: e.target.value as ImagePosition }))
                }
                className="mz-input"
              >
                {POSITIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Overlay Strength ({draft.overlayStrength}%)
              </label>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={draft.overlayStrength}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, overlayStrength: Number(e.target.value) }))
                }
                className="w-full accent-[#171717]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Text Contrast Theme</label>
              <select
                value={draft.textTheme ?? 'light'}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, textTheme: e.target.value as 'light' | 'dark' }))
                }
                className="mz-input"
              >
                <option value="light">Light text (dark overlay)</option>
                <option value="dark">Dark text (light overlay)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Slide / Display Order</label>
              <input
                type="number"
                min={1}
                value={draft.displayOrder}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, displayOrder: Number(e.target.value) || 1 }))
                }
                className="mz-input tabular-nums"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={draft.visible}
                  onChange={(e) => setDraft((d) => ({ ...d, visible: e.target.checked }))}
                  className="accent-[#171717]"
                />
                Visible on storefront
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E8E8E5] pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-10 border border-[#E8E8E5] px-4 text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="h-10 bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]">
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
