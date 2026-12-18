import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { Modal } from '../../components/common/Modal';
import { HomepageRenderer } from '../../components/storefront/HomepageRenderer';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { HomepageSection, HomepageSectionType, TextAlignment } from '../../types';
import { cn } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

const SECTION_TEMPLATES: {
  type: HomepageSectionType;
  label: string;
  description: string;
  defaults: Partial<HomepageSection>;
}[] = [
  {
    type: 'hero_banner',
    label: 'Hero Banner',
    description: 'Large full-width editorial hero with desktop/mobile imagery and CTAs.',
    defaults: {
      eyebrow: 'New Season',
      heading: 'Designed for everyday clarity',
      subheading: 'Contemporary streetwear silhouettes in crisp neutral tones.',
      buttonText: 'Shop Collection',
      buttonLink: '/shop',
      image: STUDIO_ASSETS.heroCampaign,
      textAlignment: 'left',
      textTheme: 'dark',
      overlayStrength: 30,
    },
  },
  {
    type: 'men_women_split',
    label: 'Collections Slider',
    description: 'Interactive horizontal slider showcasing live visible Collections.',
    defaults: {
      eyebrow: 'Curated Edits',
      heading: 'Explore Collections',
      buttonText: 'All collections',
      buttonLink: '/collections',
    },
  },
  {
    type: 'new_arrivals',
    label: 'New Arrivals',
    description: 'Product grid highlighting newly added garments or hand-picked items.',
    defaults: {
      eyebrow: 'Latest Drop',
      heading: 'New Arrivals',
      buttonText: 'View all',
      buttonLink: '/collections/new-season',
      maxItems: 4,
    },
  },
  {
    type: 'featured_products',
    label: 'Featured Products',
    description: 'Curated product grid with custom product selection.',
    defaults: {
      eyebrow: 'Selection',
      heading: 'Featured Pieces',
      buttonText: 'Shop all',
      buttonLink: '/shop?sort=featured',
      maxItems: 4,
    },
  },
  {
    type: 'shop_by_category',
    label: 'Shop by Category',
    description: 'Dynamic category cards driven by the centralized Category store.',
    defaults: {
      eyebrow: 'Departments',
      heading: 'Shop by Category',
      buttonText: 'Browse all',
      buttonLink: '/shop',
    },
  },
  {
    type: 'editorial_banner',
    label: 'Editorial Banner',
    description: 'Full-width fashion campaign showcase linked to a banner or custom image.',
    defaults: {
      eyebrow: 'Campaign',
      heading: 'The Olive Study',
      subheading: 'Muted moss, brushed twill, and heavyweight fleece.',
      buttonText: 'View the Edit',
      buttonLink: '/collections/olive-study',
      image: STUDIO_ASSETS.brandBanner,
      textAlignment: 'left',
      textTheme: 'light',
      overlayStrength: 45,
    },
  },
  {
    type: 'brand_story',
    label: 'Brand Story',
    description: 'Two-column editorial narrative paired with dual portrait photography.',
    defaults: {
      eyebrow: 'Brand Identity',
      heading: 'Restraint, weight, and proportion',
      body: 'ZEVRANO builds everyday clothing around clean garment geometry, durable cotton fabrics, and a cohesive neutral palette.',
      buttonText: 'Read about ZEVRANO',
      buttonLink: '/about',
      image: STUDIO_ASSETS.womenEditorial,
      secondaryImage: STUDIO_ASSETS.shirtTrousers,
    },
  },
  {
    type: 'promotional_campaign',
    label: 'Promotional Campaign',
    description: 'Split framed feature highlighting a focused product edit.',
    defaults: {
      eyebrow: 'Core Uniform',
      heading: 'Heavyweight Fleece & Twill',
      body: 'Interchangeable silhouettes crafted for effortless layering.',
      buttonText: 'Shop Core Essentials',
      buttonLink: '/collections/core-essentials',
      image: STUDIO_ASSETS.hoodieOlive,
    },
  },
  {
    type: 'customer_reviews',
    label: 'Customer Reviews Showcase',
    description: 'Displays Admin-approved customer reviews with star ratings and linked garments.',
    defaults: {
      eyebrow: 'Client Voices',
      heading: 'Verified Customer Reviews',
      subheading: 'Honest feedback on fit, fabric density, and everyday craftsmanship.',
      buttonText: 'Shop All Pieces',
      buttonLink: '/shop',
      maxItems: 6,
    },
  },
  {
    type: 'full_width_brand_banner',
    label: 'Full-Width Brand Banner',
    description: 'Tall visual branding statement above footer (no newsletter form).',
    defaults: {
      eyebrow: 'Restrained. Architectural. Unhurried.',
      heading: 'ZEVRANO',
      buttonText: 'Explore Collections',
      buttonLink: '/collections',
      image: STUDIO_ASSETS.brandBanner,
      textAlignment: 'center',
      textTheme: 'light',
      overlayStrength: 50,
    },
  },
];

export function AdminHomepageBuilderPage() {
  const sections = useCmsStore((s) => s.homepageSections);
  const banners = useCmsStore((s) => s.banners);
  const addSection = useCmsStore((s) => s.addSection);
  const updateSection = useCmsStore((s) => s.updateSection);
  const deleteSection = useCmsStore((s) => s.deleteSection);
  const moveSection = useCmsStore((s) => s.moveSection);
  const toggleSectionVisibility = useCmsStore((s) => s.toggleSectionVisibility);

  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const pushToast = useShopStore((s) => s.pushToast);

  const ordered = useMemo(
    () => [...sections].sort((a, b) => a.order - b.order),
    [sections]
  );

  const [selectedId, setSelectedId] = useState<string>(ordered[0]?.id ?? '');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [mediaField, setMediaField] = useState<
    'image' | 'secondaryImage' | 'leftImage' | 'rightImage' | null
  >(null);

  const selected = ordered.find((s) => s.id === selectedId) ?? ordered[0] ?? null;

  const handleAdd = async (tpl: (typeof SECTION_TEMPLATES)[number]) => {
    try {
      const created = await addSection({
        type: tpl.type,
        label: tpl.label,
        visible: true,
        ...tpl.defaults,
      });
      setSelectedId(created.id);
      setAddModalOpen(false);
      pushToast(`Added "${tpl.label}" section to homepage.`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not add homepage section.'), 'error');
    }
  };

  const toggleArrayItem = (field: 'productIds' | 'categoryIds', id: string) => {
    if (!selected) return;
    const current = selected[field] ?? [];
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    updateSection(selected.id, { [field]: next });
  };

  const isBannerType =
    selected &&
    (selected.type === 'hero_banner' ||
      selected.type === 'editorial_banner' ||
      selected.type === 'full_width_brand_banner');

  const isProductGridType =
    selected && (selected.type === 'new_arrivals' || selected.type === 'featured_products');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Homepage Builder</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Reorder, add, hide, or edit storefront homepage sections. Saved directly to MongoDB Atlas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 border px-3.5 text-xs font-medium transition-colors',
              showPreview
                ? 'border-[#343B2E] bg-[#343B2E] text-white'
                : 'border-[#E8E8E5] text-[#171717] hover:border-[#171717]'
            )}
          >
            <Eye className="h-3.5 w-3.5" />
            {showPreview ? 'Hide Preview' : 'Preview Homepage'}
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Section
          </button>
          <Link
            to="/"
            className="inline-flex h-9 items-center gap-1.5 border border-[#E8E8E5] px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Open Live
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {showPreview ? (
        <div className="border border-[#171717] bg-white">
          <div className="flex items-center justify-between border-b border-[#E8E8E5] bg-[#F5F5F2] px-4 py-2 text-xs text-[#444441]">
            <span>Live Storefront Preview (links disabled inside preview)</span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="font-medium text-[#171717] underline underline-offset-4"
            >
              Return to Editor
            </button>
          </div>
          <div className="max-h-[75vh] overflow-y-auto mz-scroll">
            <HomepageRenderer sections={ordered} previewMode />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Section list */}
          <div className="border border-[#E8E8E5] lg:col-span-5">
            <div className="border-b border-[#E8E8E5] bg-[#F5F5F2] px-4 py-3 text-xs font-medium text-[#444441]">
              Sections ({ordered.length})
            </div>
            <ul className="divide-y divide-[#E8E8E5]">
              {ordered.map((sec, idx) => {
                const active = selected?.id === sec.id;
                return (
                  <li
                    key={sec.id}
                    className={cn(
                      'flex items-center justify-between gap-2 px-3 py-2.5 transition-colors',
                      active ? 'bg-[#F5F5F2]' : 'hover:bg-[#F5F5F2]/40'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(sec.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p
                        className={cn(
                          'truncate text-xs font-medium',
                          sec.visible ? 'text-[#171717]' : 'text-[#777777] line-through'
                        )}
                      >
                        {idx + 1}. {sec.label}
                      </p>
                      <p className="text-[11px] capitalize text-[#666663]">
                        {(sec.type || 'section').replace(/_/g, ' ')}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(sec.id, 'up')}
                        aria-label="Move up"
                        className="flex h-7 w-7 items-center justify-center text-[#444441] hover:bg-[#ECECE7] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === ordered.length - 1}
                        onClick={() => moveSection(sec.id, 'down')}
                        aria-label="Move down"
                        className="flex h-7 w-7 items-center justify-center text-[#444441] hover:bg-[#ECECE7] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSectionVisibility(sec.id)}
                        aria-label={sec.visible ? 'Hide section' : 'Show section'}
                        className="flex h-7 w-7 items-center justify-center text-[#444441] hover:bg-[#ECECE7]"
                      >
                        {sec.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-[#777777]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteSection(sec.id);
                          pushToast(`Removed "${sec.label}".`);
                        }}
                        aria-label="Delete section"
                        className="flex h-7 w-7 items-center justify-center text-[#666663] hover:bg-[#FDF5F5] hover:text-[#8B2E2E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Inspector */}
          <div className="border border-[#E8E8E5] p-5 lg:col-span-7">
            {!selected ? (
              <p className="text-sm text-[#666663]">Select a section to configure it.</p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                  <div>
                    <h2 className="font-display text-base font-medium text-[#171717]">
                      {selected.label}
                    </h2>
                    <p className="text-xs capitalize text-[#666663]">
                      Type: {(selected.type || 'section').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={selected.visible}
                      onChange={(e) => updateSection(selected.id, { visible: e.target.checked })}
                      className="accent-[#171717]"
                    />
                    Visible
                  </label>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Section Label (Admin only)</label>
                  <input
                    value={selected.label}
                    onChange={(e) => updateSection(selected.id, { label: e.target.value })}
                    className="mz-input"
                  />
                </div>

                {isBannerType && (
                  <div className="space-y-4 border-t border-[#E8E8E5] pt-4">
                    {selected.type === 'hero_banner' && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#CBD3C2] bg-[#F1F4EE]/75 px-3.5 py-3">
                        <div className="text-xs">
                          <p className="font-medium text-[#171717]">Hero Slider Images</p>
                          <p className="text-[11px] text-[#444441]">
                            Upload a new banner image to add &amp; display it first on the homepage
                            slider.
                          </p>
                        </div>
                        <Link
                          to="/admin/banners"
                          className="inline-flex h-8 items-center gap-1.5 rounded bg-[#343B2E] px-3 text-[11px] font-medium text-white hover:bg-[#171717]"
                        >
                          Upload / Manage Slider
                        </Link>
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        Linked Banner (from Banner Manager)
                      </label>
                      <select
                        value={selected.bannerId ?? ''}
                        onChange={(e) =>
                          updateSection(selected.id, { bannerId: e.target.value || undefined })
                        }
                        className="mz-input"
                      >
                        <option value="">Use inline custom content below</option>
                        {banners.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.location.replace(/_/g, ' ')})
                          </option>
                        ))}
                      </select>
                      {selected.bannerId && (
                        <p className="mt-1 text-[11px] text-[#666663]">
                          Edit this banner&apos;s photography and copy inside{' '}
                          <Link to="/admin/banners" className="text-[#343B2E] underline">
                            Banner Manager
                          </Link>
                          , or switch to inline custom content.
                        </p>
                      )}
                    </div>

                    {!selected.bannerId && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium">Subtitle</label>
                          <input
                            value={selected.eyebrow ?? ''}
                            onChange={(e) => updateSection(selected.id, { eyebrow: e.target.value })}
                            className="mz-input"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium">Heading</label>
                          <input
                            value={selected.heading ?? ''}
                            onChange={(e) => updateSection(selected.id, { heading: e.target.value })}
                            className="mz-input"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs font-medium">Description</label>
                          <textarea
                            rows={2}
                            value={selected.subheading ?? ''}
                            onChange={(e) =>
                              updateSection(selected.id, { subheading: e.target.value })
                            }
                            className="mz-input resize-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium">Button Text</label>
                          <input
                            value={selected.buttonText ?? ''}
                            onChange={(e) =>
                              updateSection(selected.id, { buttonText: e.target.value })
                            }
                            className="mz-input"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium">Button Link</label>
                          <input
                            value={selected.buttonLink ?? ''}
                            onChange={(e) =>
                              updateSection(selected.id, { buttonLink: e.target.value })
                            }
                            className="mz-input"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium">Alignment</label>
                          <select
                            value={selected.textAlignment ?? 'left'}
                            onChange={(e) =>
                              updateSection(selected.id, {
                                textAlignment: e.target.value as TextAlignment,
                              })
                            }
                            className="mz-input"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium">Text Contrast</label>
                          <select
                            value={selected.textTheme ?? 'light'}
                            onChange={(e) =>
                              updateSection(selected.id, {
                                textTheme: e.target.value as 'light' | 'dark',
                              })
                            }
                            className="mz-input"
                          >
                            <option value="light">Light text on dark overlay</option>
                            <option value="dark">Dark text on light overlay</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-3">
                          <div className="h-14 w-24 overflow-hidden bg-[#F5F5F2]">
                            <BrandImage src={selected.image} alt="Banner" preset="center" />
                          </div>
                          <button
                            type="button"
                            onClick={() => setMediaField('image')}
                            className="h-9 border border-[#171717] px-3 text-xs font-medium"
                          >
                            Choose Image
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selected.type === 'men_women_split' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E8E8E5] bg-[#F5F5F2]/60 p-3.5 text-xs">
                    <p className="text-[#444441]">
                      Displays visible collections in a touch/arrow slider. Add or reorder collections under Collections Manager.
                    </p>
                    <Link
                      to="/admin/collections"
                      className="inline-flex h-8 items-center gap-1.5 border border-[#171717] bg-white px-3 font-medium text-[#171717] hover:bg-[#171717] hover:text-white"
                    >
                      Manage Collections
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                )}

                {!isBannerType && (
                  <div className="grid grid-cols-1 gap-3 border-t border-[#E8E8E5] pt-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Eyebrow</label>
                      <input
                        value={selected.eyebrow ?? ''}
                        onChange={(e) => updateSection(selected.id, { eyebrow: e.target.value })}
                        className="mz-input"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Heading</label>
                      <input
                        value={selected.heading ?? ''}
                        onChange={(e) => updateSection(selected.id, { heading: e.target.value })}
                        className="mz-input"
                      />
                    </div>
                    {(selected.type === 'brand_story' ||
                      selected.type === 'promotional_campaign') ? (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium">Body Copy</label>
                        <textarea
                          rows={3}
                          value={selected.body ?? ''}
                          onChange={(e) => updateSection(selected.id, { body: e.target.value })}
                          className="mz-input resize-y"
                        />
                      </div>
                    ) : (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium">Subheading</label>
                        <input
                          value={selected.subheading ?? ''}
                          onChange={(e) =>
                            updateSection(selected.id, { subheading: e.target.value })
                          }
                          className="mz-input"
                        />
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs font-medium">Button Text</label>
                      <input
                        value={selected.buttonText ?? ''}
                        onChange={(e) =>
                          updateSection(selected.id, { buttonText: e.target.value })
                        }
                        className="mz-input"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Button Link</label>
                      <input
                        value={selected.buttonLink ?? ''}
                        onChange={(e) =>
                          updateSection(selected.id, { buttonLink: e.target.value })
                        }
                        className="mz-input"
                      />
                    </div>
                  </div>
                )}

                {isProductGridType && (
                  <div className="space-y-3 border-t border-[#E8E8E5] pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Max Products Displayed</label>
                      <input
                        type="number"
                        min={2}
                        max={8}
                        value={selected.maxItems ?? 4}
                        onChange={(e) =>
                          updateSection(selected.id, { maxItems: Number(e.target.value) || 4 })
                        }
                        className="mz-input w-28 tabular-nums"
                      />
                    </div>
                    <div>
                      <p className="mb-1.5 text-xs font-medium">
                        Custom Product Selection (leave unchecked to auto-fill)
                      </p>
                      <div className="max-h-44 overflow-y-auto border border-[#E8E8E5] divide-y divide-[#E8E8E5] mz-scroll">
                        {products
                          .filter((p) => p.status === 'active')
                          .map((p) => (
                            <label
                              key={p.id}
                              className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs hover:bg-[#F5F5F2]/50"
                            >
                              <input
                                type="checkbox"
                                checked={(selected.productIds ?? []).includes(p.id)}
                                onChange={() => toggleArrayItem('productIds', p.id)}
                                className="accent-[#171717]"
                              />
                              <span>{p.title}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  </div>
                )}

                {selected.type === 'customer_reviews' && (
                  <div className="space-y-3 border-t border-[#E8E8E5] pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Max Reviews Displayed</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={selected.maxItems ?? 6}
                        onChange={(e) =>
                          updateSection(selected.id, { maxItems: Number(e.target.value) || 6 })
                        }
                        className="mz-input w-28 tabular-nums"
                      />
                    </div>
                    <p className="text-[11px] text-[#666663]">
                      Only reviews marked <strong>Approved</strong> in Admin → Reviews appear here.
                    </p>
                  </div>
                )}

                {selected.type === 'shop_by_category' && (
                  <div className="border-t border-[#E8E8E5] pt-4">
                    <p className="mb-1.5 text-xs font-medium">
                      Custom Category Override (leave empty to show all homepage-enabled categories)
                    </p>
                    <div className="max-h-44 overflow-y-auto border border-[#E8E8E5] divide-y divide-[#E8E8E5] mz-scroll">
                      {categories
                        .filter((c) => !c.archived)
                        .map((c) => (
                          <label
                            key={c.id}
                            className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs hover:bg-[#F5F5F2]/50"
                          >
                            <input
                              type="checkbox"
                              checked={(selected.categoryIds ?? []).includes(c.id)}
                              onChange={() => toggleArrayItem('categoryIds', c.id)}
                              className="accent-[#171717]"
                            />
                            <span>{c.name}</span>
                          </label>
                        ))}
                    </div>
                  </div>
                )}

                {(selected.type === 'brand_story' ||
                  selected.type === 'promotional_campaign') && (
                  <div className="flex flex-wrap gap-3 border-t border-[#E8E8E5] pt-4">
                    <button
                      type="button"
                      onClick={() => setMediaField('image')}
                      className="h-9 border border-[#171717] px-3 text-xs font-medium"
                    >
                      Change Primary Image
                    </button>
                    {selected.type === 'brand_story' && (
                      <button
                        type="button"
                        onClick={() => setMediaField('secondaryImage')}
                        className="h-9 border border-[#171717] px-3 text-xs font-medium"
                      >
                        Change Secondary Image
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Homepage Section"
        subtitle="Choose a section blueprint to append to the storefront homepage."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SECTION_TEMPLATES.map((tpl) => (
            <button
              key={tpl.type}
              type="button"
              onClick={() => handleAdd(tpl)}
              className="border border-[#E8E8E5] p-4 text-left transition-colors hover:border-[#171717] hover:bg-[#F5F5F2]/50"
            >
              <p className="font-display text-sm font-medium text-[#171717]">{tpl.label}</p>
              <p className="mt-1 text-xs text-[#666663]">{tpl.description}</p>
            </button>
          ))}
        </div>
      </Modal>

      <MediaPickerModal
        open={mediaField !== null}
        onClose={() => setMediaField(null)}
        onSelect={(url) => {
          if (selected && mediaField) {
            updateSection(selected.id, { [mediaField]: url });
          }
        }}
      />
    </div>
  );
}
