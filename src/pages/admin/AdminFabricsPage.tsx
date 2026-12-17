import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { Modal } from '../../components/common/Modal';
import { BannerBlock } from '../../components/storefront/BannerBlock';
import { FOCAL_PRESET_OPTIONS, STUDIO_ASSETS } from '../../data/assets';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type {
  Banner,
  Fabric,
  FabricCategory,
  ImageFocalPreset,
  ImagePosition,
  TextAlignment,
} from '../../types';
import { cn, formatPrice } from '../../utils/format';
import { readAndCompressImage } from '../../utils/imageUpload';

const FABRIC_CATEGORIES: FabricCategory[] = [
  'Jersey',
  'Poplin',
  'Fleece',
  'Twill',
  'Gabardine',
  'Blends',
];

type FabricDraft = Omit<Fabric, 'id'>;
type SlideDraft = Omit<Banner, 'id'>;

const EMPTY_FABRIC: FabricDraft = {
  name: '',
  slug: '',
  category: 'Jersey',
  weightGsm: '280 GSM',
  composition: '100% Combed Cotton',
  feel: 'Structured, breathable',
  season: 'All-Season',
  careSummary: 'Cold gentle wash, dry flat',
  description: '',
  price: 5500,
  salePrice: undefined,
  image: STUDIO_ASSETS.menEditorial,
  imagePreset: 'detail-chest',
  swatchHex: '#171717',
  featured: false,
  approvedForHome: false,
  visible: true,
  displayOrder: 1,
};

const EMPTY_SLIDE: SlideDraft = {
  name: '',
  desktopImage: STUDIO_ASSETS.brandBanner,
  mobileImage: STUDIO_ASSETS.hoodieOlive,
  heading: '',
  subtitle: '',
  description: '',
  buttonText: '',
  buttonLink: '/fabrics',
  textAlignment: 'left',
  imagePosition: 'center',
  overlayStrength: 0,
  textTheme: 'light',
  location: 'fabrics_page',
  displayOrder: 1,
  visible: true,
};

export function AdminFabricsPage() {
  const fabrics = useCmsStore((s) => s.fabrics);
  const fabricsBranding = useCmsStore((s) => s.fabricsBranding);
  const settings = useCmsStore((s) => s.settings);
  const addFabric = useCmsStore((s) => s.addFabric);
  const updateFabric = useCmsStore((s) => s.updateFabric);
  const deleteFabric = useCmsStore((s) => s.deleteFabric);
  const updateFabricsBranding = useCmsStore((s) => s.updateFabricsBranding);

  const banners = useCmsStore((s) => s.banners);
  const addBanner = useCmsStore((s) => s.addBanner);
  const updateBanner = useCmsStore((s) => s.updateBanner);
  const deleteBanner = useCmsStore((s) => s.deleteBanner);
  const addMediaItem = useCmsStore((s) => s.addMediaItem);
  const pushToast = useShopStore((s) => s.pushToast);

  // Fabrics CRUD state
  const [fabricModalOpen, setFabricModalOpen] = useState(false);
  const [editingFabric, setEditingFabric] = useState<Fabric | null>(null);
  const [fabricDraft, setFabricDraft] = useState<FabricDraft>(EMPTY_FABRIC);
  const [fabricMediaOpen, setFabricMediaOpen] = useState(false);
  const [uploadingFabricImg, setUploadingFabricImg] = useState(false);
  const fabricFileRef = useRef<HTMLInputElement>(null);

  // Branding section media state
  const [brandingMediaOpen, setBrandingMediaOpen] = useState(false);
  const [uploadingBrandingImg, setUploadingBrandingImg] = useState(false);
  const brandingFileRef = useRef<HTMLInputElement>(null);

  // Fabrics Slider CRUD state
  const [slideModalOpen, setSlideModalOpen] = useState(false);
  const [editingSlide, setEditingSlide] = useState<Banner | null>(null);
  const [slideDraft, setSlideDraft] = useState<SlideDraft>(EMPTY_SLIDE);
  const [slideMediaOpen, setSlideMediaOpen] = useState(false);
  const [uploadingSlideImg, setUploadingSlideImg] = useState(false);
  const [quickSlideUploading, setQuickSlideUploading] = useState(false);
  const quickSlideFileRef = useRef<HTMLInputElement>(null);
  const slideFileRef = useRef<HTMLInputElement>(null);

  const sortedFabrics = [...fabrics].sort((a, b) => a.displayOrder - b.displayOrder);
  const approvedHomeCount = fabrics.filter((f) => f.visible && f.approvedForHome).length;
  const fabricSlides = [...banners]
    .filter((b) => b.location === 'fabrics_page')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  // Quick 1-click upload directly to Fabrics Slider
  const handleQuickSlideUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setQuickSlideUploading(true);
      const { dataUrl, sizeLabel } = await readAndCompressImage(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Fabrics Slider Image';
      addMediaItem({
        name: cleanName,
        url: dataUrl,
        category: 'editorial',
        aspect: '16:9',
        source: 'local_preview',
        alt: cleanName,
        sizeLabel,
      });

      fabricSlides.forEach((s) => updateBanner(s.id, { displayOrder: s.displayOrder + 1 }));
      addBanner({
        ...EMPTY_SLIDE,
        name: cleanName,
        desktopImage: dataUrl,
        mobileImage: dataUrl,
        displayOrder: 1,
        visible: true,
      });
      pushToast(`"${cleanName}" uploaded & set as Fabrics Slider #1!`, 'olive');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to upload image.', 'error');
    } finally {
      setQuickSlideUploading(false);
      if (quickSlideFileRef.current) quickSlideFileRef.current.value = '';
    }
  };

  const handleSlideUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingSlideImg(true);
      const { dataUrl, sizeLabel } = await readAndCompressImage(file);
      addMediaItem({
        name: file.name.replace(/\.[^.]+$/, ''),
        url: dataUrl,
        category: 'editorial',
        aspect: '16:9',
        source: 'local_preview',
        alt: file.name,
        sizeLabel,
      });
      setSlideDraft((d) => ({ ...d, desktopImage: dataUrl, mobileImage: dataUrl }));
      pushToast('Slider image uploaded.', 'olive');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to upload image.', 'error');
    } finally {
      setUploadingSlideImg(false);
    }
  };

  const handleFabricImageUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingFabricImg(true);
      const { dataUrl, sizeLabel } = await readAndCompressImage(file);
      addMediaItem({
        name: file.name.replace(/\.[^.]+$/, ''),
        url: dataUrl,
        category: 'product',
        aspect: '4:3',
        source: 'local_preview',
        alt: file.name,
        sizeLabel,
      });
      setFabricDraft((d) => ({ ...d, image: dataUrl }));
      pushToast('Fabric image uploaded.', 'olive');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to upload image.', 'error');
    } finally {
      setUploadingFabricImg(false);
    }
  };

  const handleBrandingImageUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingBrandingImg(true);
      const { dataUrl, sizeLabel } = await readAndCompressImage(file);
      addMediaItem({
        name: file.name.replace(/\.[^.]+$/, '') || 'Fabrics Branding Image',
        url: dataUrl,
        category: 'editorial',
        aspect: '16:9',
        source: 'local_preview',
        alt: file.name,
        sizeLabel,
      });
      updateFabricsBranding({ image: dataUrl });
      pushToast('Fabrics Branding image updated.', 'olive');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to upload image.', 'error');
    } finally {
      setUploadingBrandingImg(false);
      if (brandingFileRef.current) brandingFileRef.current.value = '';
    }
  };

  const openNewFabric = () => {
    setEditingFabric(null);
    setFabricDraft({
      ...EMPTY_FABRIC,
      displayOrder: fabrics.length + 1,
    });
    setFabricModalOpen(true);
  };

  const openEditFabric = (f: Fabric) => {
    setEditingFabric(f);
    setFabricDraft({
      name: f.name,
      slug: f.slug,
      category: f.category,
      weightGsm: f.weightGsm,
      composition: f.composition,
      feel: f.feel,
      season: f.season,
      careSummary: f.careSummary,
      description: f.description,
      price: f.price,
      salePrice: f.salePrice,
      image: f.image,
      imagePreset: f.imagePreset ?? 'center',
      swatchHex: f.swatchHex,
      featured: f.featured,
      approvedForHome: f.approvedForHome,
      visible: f.visible,
      displayOrder: f.displayOrder,
    });
    setFabricModalOpen(true);
  };

  const handleSaveFabric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fabricDraft.name.trim()) return;
    if (editingFabric) {
      updateFabric(editingFabric.id, fabricDraft);
      pushToast(`Updated fabric "${fabricDraft.name}".`, 'olive');
    } else {
      addFabric(fabricDraft);
      pushToast(`Added fabric "${fabricDraft.name}" to /fabrics.`, 'olive');
    }
    setFabricModalOpen(false);
  };

  const openNewSlide = () => {
    setEditingSlide(null);
    setSlideDraft({
      ...EMPTY_SLIDE,
      name: `Fabrics Slide ${fabricSlides.length + 1}`,
      displayOrder: fabricSlides.length + 1,
    });
    setSlideModalOpen(true);
  };

  const openEditSlide = (b: Banner) => {
    setEditingSlide(b);
    setSlideDraft({
      name: b.name,
      desktopImage: b.desktopImage,
      mobileImage: b.mobileImage,
      heading: b.heading,
      subtitle: b.subtitle,
      description: b.description,
      buttonText: b.buttonText,
      buttonLink: b.buttonLink,
      textAlignment: b.textAlignment,
      imagePosition: b.imagePosition,
      overlayStrength: b.overlayStrength,
      textTheme: b.textTheme ?? 'light',
      location: 'fabrics_page',
      displayOrder: b.displayOrder,
      visible: b.visible,
    });
    setSlideModalOpen(true);
  };

  const handleSaveSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideDraft.name.trim()) return;
    if (editingSlide) {
      updateBanner(editingSlide.id, slideDraft);
      pushToast(`Updated Fabrics slide "${slideDraft.name}".`, 'olive');
    } else {
      addBanner(slideDraft);
      pushToast(`Added slide "${slideDraft.name}" to Fabrics page slider.`, 'olive');
    }
    setSlideModalOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">
            Fabrics &amp; Page Slider
          </h1>
          <p className="mt-1 text-sm text-[#666663]">
            Manage the Fabrics storefront slider ({fabricSlides.filter((s) => s.visible).length}{' '}
            active slides) and textile library ({fabrics.filter((f) => f.visible).length} visible
            fabrics).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/fabrics"
            className="inline-flex h-10 items-center gap-1.5 border border-[#E8E8E5] px-3.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            View Live /fabrics
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={openNewFabric}
            className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Fabric
          </button>
        </div>
      </div>

      {/* Section 1: Fabrics Slider Control */}
      <section className="space-y-4 rounded-xl border border-[#E8E8E5] bg-[#FAFAFA]/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium text-[#171717]">
              Fabrics Page Slider
            </h2>
            <p className="text-xs text-[#666663]">
              Upload a banner image to set it immediately as Slide #1 on the Fabrics page slider.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={quickSlideFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleQuickSlideUpload(e.target.files)}
            />
            <button
              type="button"
              disabled={quickSlideUploading}
              onClick={() => quickSlideFileRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#343B2E] px-3.5 text-xs font-medium text-white hover:bg-[#171717]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {quickSlideUploading ? 'Uploading...' : 'Quick Upload Slide'}
            </button>
            <button
              type="button"
              onClick={openNewSlide}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E8E8E5] bg-white px-3.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Custom Slide
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {fabricSlides.map((slide) => (
            <div
              key={slide.id}
              className="flex flex-col overflow-hidden rounded-lg border border-[#E8E8E5] bg-white"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-[#ECECE7]">
                <BrandImage src={slide.desktopImage} alt={slide.name} preset="center" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <p className="text-[10px] uppercase tracking-[0.1em] text-white/80">
                    Slide #{slide.displayOrder} · {slide.visible ? 'Visible' : 'Hidden'}
                  </p>
                  <p className="truncate font-display text-sm font-medium">
                    {slide.heading || slide.name}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                <span className="truncate font-medium text-[#171717]">{slide.name}</span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateBanner(slide.id, { visible: !slide.visible })}
                    aria-label={slide.visible ? 'Hide slide' : 'Show slide'}
                    className="flex h-7 w-7 items-center justify-center border border-[#E8E8E5] hover:border-[#171717]"
                  >
                    {slide.visible ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-[#777777]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditSlide(slide)}
                    aria-label={`Edit ${slide.name}`}
                    className="flex h-7 w-7 items-center justify-center border border-[#E8E8E5] hover:border-[#171717]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteBanner(slide.id);
                      pushToast(`Removed slide "${slide.name}".`);
                    }}
                    aria-label={`Delete ${slide.name}`}
                    className="flex h-7 w-7 items-center justify-center border border-[#E8E8E5] text-[#8B2E2E] hover:border-[#8B2E2E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Fabrics Page Branding Control */}
      <section className="space-y-4 rounded-xl border border-[#E8E8E5] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E5] pb-4">
          <div>
            <h2 className="font-display text-lg font-medium text-[#171717]">
              Fabrics Branding &amp; Homepage Spotlight
            </h2>
            <p className="text-xs text-[#666663]">
              Customize the Branding section on /fabrics. Fabrics marked &ldquo;Approve for Home&rdquo; below automatically appear inside the Homepage Branding section ({approvedHomeCount} approved).
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#171717]">
            <input
              type="checkbox"
              checked={fabricsBranding.visible}
              onChange={(e) => updateFabricsBranding({ visible: e.target.checked })}
              className="accent-[#171717]"
            />
            Show Branding on /fabrics
          </label>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="aspect-[16/9] overflow-hidden rounded-lg border border-[#E8E8E5] bg-[#ECECE7]">
              <BrandImage
                src={fabricsBranding.image}
                alt={fabricsBranding.heading}
                preset="center"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={brandingFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleBrandingImageUpload(e.target.files)}
              />
              <button
                type="button"
                disabled={uploadingBrandingImg}
                onClick={() => brandingFileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#343B2E]"
              >
                <Upload className="h-3 w-3" />
                {uploadingBrandingImg ? 'Uploading...' : 'Upload Branding Image'}
              </button>
              <button
                type="button"
                onClick={() => setBrandingMediaOpen(true)}
                className="h-8 border border-[#E8E8E5] bg-white px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
              >
                Media Library
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            <div>
              <label className="mb-1 block text-xs font-medium">Eyebrow</label>
              <input
                value={fabricsBranding.eyebrow}
                onChange={(e) => updateFabricsBranding({ eyebrow: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Heading</label>
              <input
                value={fabricsBranding.heading}
                onChange={(e) => updateFabricsBranding({ heading: e.target.value })}
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Branding Copy</label>
              <textarea
                rows={2}
                value={fabricsBranding.body}
                onChange={(e) => updateFabricsBranding({ body: e.target.value })}
                className="mz-input resize-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Button Text</label>
              <input
                value={fabricsBranding.ctaText}
                onChange={(e) => updateFabricsBranding({ ctaText: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Button Link</label>
              <input
                value={fabricsBranding.ctaLink}
                onChange={(e) => updateFabricsBranding({ ctaLink: e.target.value })}
                className="mz-input"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Fabrics Library Management */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium text-[#171717]">
              Fabric Library ({sortedFabrics.length})
            </h2>
            <p className="text-xs text-[#666663]">
              Add pricing, upload cloth imagery, and approve fabrics so their image appears in the Homepage Branding section.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sortedFabrics.map((fabric) => {
            const hasSale =
              typeof fabric.salePrice === 'number' &&
              fabric.salePrice > 0 &&
              fabric.salePrice < fabric.price;
            return (
              <div
                key={fabric.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E8E8E5] bg-white"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#ECECE7]">
                  <BrandImage
                    src={fabric.image}
                    alt={fabric.name}
                    preset={fabric.imagePreset ?? 'center'}
                  />
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-white/95 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#171717]">
                      {fabric.weightGsm}
                    </span>
                    {hasSale && fabric.salePrice && (
                      <span className="rounded-full bg-[#166534] px-2.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                        {Math.round(((fabric.price - fabric.salePrice) / fabric.price) * 100)}% OFF
                      </span>
                    )}
                    {!fabric.visible && (
                      <span className="rounded-full bg-[#171717]/85 px-2.5 py-0.5 text-[10px] font-medium text-white">
                        Hidden
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#626B55]">
                        {fabric.category} · Order {fabric.displayOrder}
                      </p>
                      <h3 className="truncate font-display text-base font-medium text-[#171717]">
                        {fabric.name}
                      </h3>
                    </div>
                    <svg viewBox="0 0 16 16" className="mt-1 h-4 w-4 shrink-0 rounded-full border border-[#D4D6CE]">
                      <circle cx="8" cy="8" r="8" fill={fabric.swatchHex} />
                    </svg>
                  </div>

                  <p className="mt-1 font-mono text-xs font-medium text-[#171717] tabular-nums">
                    {hasSale && fabric.salePrice ? (
                      <>
                        <span>{formatPrice(fabric.salePrice, settings)}</span>{' '}
                        <span className="text-[#888885] line-through">
                          {formatPrice(fabric.price, settings)}
                        </span>
                      </>
                    ) : (
                      <span>{formatPrice(fabric.price, settings)}</span>
                    )}
                  </p>

                  <p className="mt-1 text-xs text-[#666663]">{fabric.composition}</p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E8E5] pt-3 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !fabric.approvedForHome;
                        updateFabric(fabric.id, { approvedForHome: next });
                        pushToast(
                          next
                            ? `"${fabric.name}" approved for Homepage Branding section!`
                            : `"${fabric.name}" removed from Homepage Branding.`,
                          next ? 'olive' : 'default'
                        );
                      }}
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 border px-2.5 text-[11px] font-medium transition-colors',
                        fabric.approvedForHome
                          ? 'border-[#166534] bg-[#166534] text-white'
                          : 'border-[#E8E8E5] bg-white text-[#171717] hover:border-[#171717]'
                      )}
                    >
                      {fabric.approvedForHome ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approved on Home
                        </>
                      ) : (
                        <>
                          <Home className="h-3.5 w-3.5" />
                          Approve for Home
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateFabric(fabric.id, { visible: !fabric.visible })}
                        aria-label={fabric.visible ? 'Hide fabric' : 'Show fabric'}
                        className="flex h-8 w-8 items-center justify-center border border-[#E8E8E5] hover:border-[#171717]"
                      >
                        {fabric.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-[#777777]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditFabric(fabric)}
                        aria-label={`Edit ${fabric.name}`}
                        className="flex h-8 w-8 items-center justify-center border border-[#E8E8E5] hover:border-[#171717]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteFabric(fabric.id);
                          pushToast(`Deleted fabric "${fabric.name}".`);
                        }}
                        aria-label={`Delete ${fabric.name}`}
                        className="flex h-8 w-8 items-center justify-center border border-[#E8E8E5] text-[#8B2E2E] hover:border-[#8B2E2E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Fabric Modal */}
      <Modal
        open={fabricModalOpen}
        onClose={() => setFabricModalOpen(false)}
        title={editingFabric ? `Edit Fabric: ${editingFabric.name}` : 'Add New Fabric'}
        subtitle="Changes publish immediately to /fabrics."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveFabric} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-[#E8E8E5] bg-[#F5F5F2]/60 p-3.5">
            <div className="h-20 w-28 shrink-0 overflow-hidden rounded bg-[#ECECE7]">
              <BrandImage
                src={fabricDraft.image}
                alt={fabricDraft.name || 'Fabric preview'}
                preset={fabricDraft.imagePreset ?? 'center'}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#171717]">Fabric Texture / Garment Image</p>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fabricFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFabricImageUpload(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploadingFabricImg}
                  onClick={() => fabricFileRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#343B2E]"
                >
                  <Upload className="h-3 w-3" />
                  {uploadingFabricImg ? 'Uploading...' : 'Upload Image'}
                </button>
                <button
                  type="button"
                  onClick={() => setFabricMediaOpen(true)}
                  className="h-8 border border-[#E8E8E5] bg-white px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
                >
                  Media Library
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Fabric Name</label>
              <input
                required
                value={fabricDraft.name}
                onChange={(e) => setFabricDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="e.g. Heavyweight Combed Jersey"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <select
                value={fabricDraft.category}
                onChange={(e) =>
                  setFabricDraft((d) => ({ ...d, category: e.target.value as FabricCategory }))
                }
                className="mz-input"
              >
                {FABRIC_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Weight (GSM)</label>
              <input
                required
                value={fabricDraft.weightGsm}
                onChange={(e) => setFabricDraft((d) => ({ ...d, weightGsm: e.target.value }))}
                placeholder="e.g. 280 GSM"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Composition</label>
              <input
                required
                value={fabricDraft.composition}
                onChange={(e) => setFabricDraft((d) => ({ ...d, composition: e.target.value }))}
                placeholder="e.g. 100% Combed Cotton"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Handfeel / Texture</label>
              <input
                value={fabricDraft.feel}
                onChange={(e) => setFabricDraft((d) => ({ ...d, feel: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Season</label>
              <input
                value={fabricDraft.season}
                onChange={(e) => setFabricDraft((d) => ({ ...d, season: e.target.value }))}
                placeholder="e.g. All-Season"
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Care Summary</label>
              <input
                value={fabricDraft.careSummary}
                onChange={(e) => setFabricDraft((d) => ({ ...d, careSummary: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Description</label>
              <textarea
                rows={3}
                value={fabricDraft.description}
                onChange={(e) => setFabricDraft((d) => ({ ...d, description: e.target.value }))}
                className="mz-input resize-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Image Focal Preset</label>
              <select
                value={fabricDraft.imagePreset ?? 'center'}
                onChange={(e) =>
                  setFabricDraft((d) => ({
                    ...d,
                    imagePreset: e.target.value as ImageFocalPreset,
                  }))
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
            <div>
              <label className="mb-1 block text-xs font-medium">Swatch Color Hex</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={fabricDraft.swatchHex}
                  onChange={(e) => setFabricDraft((d) => ({ ...d, swatchHex: e.target.value }))}
                  className="h-10 w-12 cursor-pointer border border-[#E8E8E5] bg-white p-1"
                />
                <input
                  value={fabricDraft.swatchHex}
                  onChange={(e) => setFabricDraft((d) => ({ ...d, swatchHex: e.target.value }))}
                  className="mz-input font-mono"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Price ({settings.currencyCode})</label>
              <input
                type="number"
                min={100}
                required
                value={fabricDraft.price}
                onChange={(e) =>
                  setFabricDraft((d) => ({ ...d, price: Number(e.target.value) || 0 }))
                }
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Sale Price (optional)</label>
              <input
                type="number"
                min={0}
                value={fabricDraft.salePrice ?? ''}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setFabricDraft((d) => ({
                    ...d,
                    salePrice: val > 0 ? val : undefined,
                  }));
                }}
                placeholder="Leave blank if not on sale"
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Display Order</label>
              <input
                type="number"
                min={1}
                value={fabricDraft.displayOrder}
                onChange={(e) =>
                  setFabricDraft((d) => ({
                    ...d,
                    displayOrder: Number(e.target.value) || 1,
                  }))
                }
                className="mz-input tabular-nums"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#166534]">
                <input
                  type="checkbox"
                  checked={fabricDraft.approvedForHome}
                  onChange={(e) =>
                    setFabricDraft((d) => ({ ...d, approvedForHome: e.target.checked }))
                  }
                  className="accent-[#166534]"
                />
                Approve for Home Branding
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={fabricDraft.featured}
                  onChange={(e) =>
                    setFabricDraft((d) => ({ ...d, featured: e.target.checked }))
                  }
                  className="accent-[#171717]"
                />
                Signature Fabric
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={fabricDraft.visible}
                  onChange={(e) =>
                    setFabricDraft((d) => ({ ...d, visible: e.target.checked }))
                  }
                  className="accent-[#171717]"
                />
                Visible on /fabrics
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E8E8E5] pt-4">
            <button
              type="button"
              onClick={() => setFabricModalOpen(false)}
              className="h-10 border border-[#E8E8E5] px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
            >
              {editingFabric ? 'Save Fabric' : 'Create Fabric'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Fabrics Slider Slide Modal */}
      <Modal
        open={slideModalOpen}
        onClose={() => setSlideModalOpen(false)}
        title={editingSlide ? `Edit Slide: ${editingSlide.name}` : 'Add Fabrics Slider Slide'}
        subtitle="Upload an image or adjust text/overlay for the /fabrics slider."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveSlide} className="space-y-4">
          <div className="overflow-hidden rounded-lg border border-[#E8E8E5]">
            <BannerBlock banner={{ ...slideDraft, id: 'preview' }} variant="editorial" previewMode />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E8E8E5] bg-[#F5F5F2]/60 p-3.5">
            <div>
              <p className="text-xs font-medium text-[#171717]">Slider Banner Image</p>
              <p className="text-[11px] text-[#666663]">
                Leave text blank with 0% overlay for a pure artwork image slide.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={slideFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleSlideUpload(e.target.files)}
              />
              <button
                type="button"
                disabled={uploadingSlideImg}
                onClick={() => slideFileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#343B2E]"
              >
                <Upload className="h-3 w-3" />
                {uploadingSlideImg ? 'Uploading...' : 'Upload Image'}
              </button>
              <button
                type="button"
                onClick={() => setSlideMediaOpen(true)}
                className="h-8 border border-[#E8E8E5] bg-white px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
              >
                Media Library
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Slide Name</label>
              <input
                required
                value={slideDraft.name}
                onChange={(e) => setSlideDraft((d) => ({ ...d, name: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Slide Order</label>
              <input
                type="number"
                min={1}
                value={slideDraft.displayOrder}
                onChange={(e) =>
                  setSlideDraft((d) => ({
                    ...d,
                    displayOrder: Number(e.target.value) || 1,
                  }))
                }
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Subtitle (optional)</label>
              <input
                value={slideDraft.subtitle}
                onChange={(e) => setSlideDraft((d) => ({ ...d, subtitle: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Heading (optional)</label>
              <input
                value={slideDraft.heading}
                onChange={(e) => setSlideDraft((d) => ({ ...d, heading: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Description (optional)</label>
              <textarea
                rows={2}
                value={slideDraft.description}
                onChange={(e) => setSlideDraft((d) => ({ ...d, description: e.target.value }))}
                className="mz-input resize-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Button Text (optional)</label>
              <input
                value={slideDraft.buttonText}
                onChange={(e) => setSlideDraft((d) => ({ ...d, buttonText: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Button / Slide Link</label>
              <input
                value={slideDraft.buttonLink}
                onChange={(e) => setSlideDraft((d) => ({ ...d, buttonLink: e.target.value }))}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Text Alignment</label>
              <select
                value={slideDraft.textAlignment}
                onChange={(e) =>
                  setSlideDraft((d) => ({ ...d, textAlignment: e.target.value as TextAlignment }))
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
                value={slideDraft.imagePosition}
                onChange={(e) =>
                  setSlideDraft((d) => ({ ...d, imagePosition: e.target.value as ImagePosition }))
                }
                className="mz-input"
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Overlay Strength ({slideDraft.overlayStrength}%)
              </label>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={slideDraft.overlayStrength}
                onChange={(e) =>
                  setSlideDraft((d) => ({ ...d, overlayStrength: Number(e.target.value) }))
                }
                className="w-full accent-[#171717]"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={slideDraft.visible}
                  onChange={(e) => setSlideDraft((d) => ({ ...d, visible: e.target.checked }))}
                  className="accent-[#171717]"
                />
                Visible on Fabrics Slider
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E8E8E5] pt-4">
            <button
              type="button"
              onClick={() => setSlideModalOpen(false)}
              className="h-10 border border-[#E8E8E5] px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
            >
              {editingSlide ? 'Save Slide' : 'Publish Slide'}
            </button>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={fabricMediaOpen}
        onClose={() => setFabricMediaOpen(false)}
        onSelect={(url) => setFabricDraft((d) => ({ ...d, image: url }))}
      />

      <MediaPickerModal
        open={brandingMediaOpen}
        onClose={() => setBrandingMediaOpen(false)}
        onSelect={(url) => updateFabricsBranding({ image: url })}
      />

      <MediaPickerModal
        open={slideMediaOpen}
        onClose={() => setSlideMediaOpen(false)}
        onSelect={(url) =>
          setSlideDraft((d) => ({ ...d, desktopImage: url, mobileImage: url }))
        }
      />
    </div>
  );
}
