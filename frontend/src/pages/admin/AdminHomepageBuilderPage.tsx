import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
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

/* ---------- Soft neutral design classes ---------- */
const field =
  'w-full rounded-md border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-800 outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200';
const labelCls = 'mb-1.5 block text-xs font-medium text-neutral-600';
const card = 'overflow-hidden rounded-xl border border-neutral-200 bg-white';
const softBtn =
  'inline-flex h-9 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100';
const darkBtn =
  'inline-flex h-9 items-center gap-1.5 rounded-md bg-neutral-800 px-4 text-xs font-medium text-white hover:bg-neutral-700';
const iconBtn =
  'flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200 hover:text-neutral-800 disabled:opacity-30';
const note = 'flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-50 p-3.5 text-xs text-neutral-600';
const block = 'border-t border-neutral-100 pt-5';
const checkList = 'mz-scroll max-h-44 divide-y divide-neutral-100 overflow-y-auto rounded-md border border-neutral-200';
const checkRow = 'flex cursor-pointer items-center gap-2 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50';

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
    defaults: { eyebrow: 'New Season', heading: 'Designed for everyday clarity', subheading: 'Contemporary streetwear silhouettes in crisp neutral tones.', buttonText: 'Shop Collection', buttonLink: '/shop', image: STUDIO_ASSETS.heroCampaign, textAlignment: 'left', textTheme: 'dark', overlayStrength: 30 },
  },
  {
    type: 'brand_marquee',
    label: 'Brand Marquee',
    description: 'Scrolling brand highlights strip displayed right below the Hero Banner.',
    defaults: {},
  },
  {
    type: 'trust_benefits',
    label: 'Trust Benefits',
    description: 'Dark assurance strip highlighting Cash on Delivery, 3-Day Size Exchange, and Fixed PKR 250 Delivery.',
    defaults: {},
  },
  {
    type: 'men_women_split',
    label: 'Collections Slider',
    description: 'Interactive horizontal slider showcasing live visible Collections.',
    defaults: { eyebrow: 'Curated Edits', heading: 'Explore Collections', buttonText: 'All collections', buttonLink: '/collections' },
  },
  {
    type: 'new_arrivals',
    label: 'New Arrivals',
    description: 'Product grid highlighting newly added garments or hand-picked items.',
    defaults: { eyebrow: 'Latest Drop', heading: 'New Arrivals', buttonText: 'View all', buttonLink: '/collections/new-season', maxItems: 4 },
  },
  {
    type: 'featured_products',
    label: 'Featured Products',
    description: 'Curated product grid with custom product selection.',
    defaults: { eyebrow: 'Selection', heading: 'Featured Pieces', buttonText: 'Shop all', buttonLink: '/shop?sort=featured', maxItems: 4 },
  },
  {
    type: 'shop_by_category',
    label: 'Shop by Category',
    description: 'Dynamic category cards driven by the centralized Category store.',
    defaults: { eyebrow: 'Departments', heading: 'Shop by Category', buttonText: 'Browse all', buttonLink: '/shop' },
  },
  {
    type: 'editorial_banner',
    label: 'Editorial Banner',
    description: 'Full-width fashion campaign showcase linked to a banner or custom image.',
    defaults: { eyebrow: 'Campaign', heading: 'The Olive Study', subheading: 'Muted moss, brushed twill, and heavyweight fleece.', buttonText: 'View the Edit', buttonLink: '/collections/olive-study', image: STUDIO_ASSETS.brandBanner, textAlignment: 'left', textTheme: 'light', overlayStrength: 45 },
  },
  {
    type: 'brand_story',
    label: 'Brand Story',
    description: 'Two-column editorial narrative paired with dual portrait photography.',
    defaults: { eyebrow: 'Brand Identity', heading: 'Restraint, weight, and proportion', body: 'ZAVRENO builds everyday clothing around clean garment geometry, durable cotton fabrics, and a cohesive neutral palette.', buttonText: 'Read about ZAVRENO', buttonLink: '/about', image: STUDIO_ASSETS.womenEditorial, secondaryImage: STUDIO_ASSETS.shirtTrousers },
  },
  {
    type: 'promotional_campaign',
    label: 'Promotional Campaign',
    description: 'Split framed feature highlighting a focused product edit.',
    defaults: { eyebrow: 'Core Uniform', heading: 'Heavyweight Fleece & Twill', body: 'Interchangeable silhouettes crafted for effortless layering.', buttonText: 'Shop Core Essentials', buttonLink: '/collections/core-essentials', image: STUDIO_ASSETS.hoodieOlive },
  },
  {
    type: 'customer_reviews',
    label: 'Customer Reviews Showcase',
    description: 'Displays Admin-approved customer reviews with star ratings and linked garments.',
    defaults: { eyebrow: 'Client Voices', heading: 'Verified Customer Reviews', subheading: 'Honest feedback on fit, fabric density, and everyday craftsmanship.', buttonText: 'Shop All Pieces', buttonLink: '/shop', maxItems: 6 },
  },
  {
    type: 'full_width_brand_banner',
    label: 'Full-Width Brand Banner',
    description: 'Tall visual branding statement above footer (no newsletter form).',
    defaults: { eyebrow: 'Restrained. Architectural. Unhurried.', heading: 'ZAVRENO', buttonText: 'Explore Collections', buttonLink: '/collections', image: STUDIO_ASSETS.brandBanner, textAlignment: 'center', textTheme: 'light', overlayStrength: 50 },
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

  const ordered = useMemo(() => [...sections].sort((a, b) => a.order - b.order), [sections]);

  const [selectedId, setSelectedId] = useState<string>(ordered[0]?.id ?? '');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [query, setQuery] = useState('');
  const [mediaField, setMediaField] = useState<
    'image' | 'secondaryImage' | 'leftImage' | 'rightImage' | null
  >(null);

  const selected = ordered.find((s) => s.id === selectedId) ?? ordered[0] ?? null;
  const visibleCount = ordered.filter((section) => section.visible).length;
  const filteredSections = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return ordered;
    return ordered.filter((section) => `${section.label} ${section.type}`.toLowerCase().includes(value));
  }, [ordered, query]);

  const handleAdd = async (tpl: (typeof SECTION_TEMPLATES)[number]) => {
    try {
      const created = await addSection({ type: tpl.type, label: tpl.label, visible: true, ...tpl.defaults });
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
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    updateSection(selected.id, { [field]: next });
  };

  const duplicateSection = async (section: HomepageSection) => {
    try {
      const { id: _id, order: _order, ...content } = section;
      const created = await addSection({ ...content, label: `${section.label} (copy)`, visible: false });
      setSelectedId(created.id);
      pushToast(`Created a hidden copy of "${section.label}".`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not duplicate homepage section.'), 'error');
    }
  };

  const handleDelete = async (section: HomepageSection) => {
    if (!window.confirm(`Delete "${section.label}" from the homepage? This cannot be undone.`)) return;
    try {
      await deleteSection(section.id);
      if (selectedId === section.id) {
        const replacement = ordered.find((item) => item.id !== section.id);
        setSelectedId(replacement?.id ?? '');
      }
      pushToast(`Removed "${section.label}".`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not delete homepage section.'), 'error');
    }
  };

  const handleMove = async (id: string, direction: 'up' | 'down') => {
    try {
      await moveSection(id, direction);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not reorder homepage section.'), 'error');
    }
  };

  const handleVisibility = async (id: string) => {
    try {
      await toggleSectionVisibility(id);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not change section visibility.'), 'error');
    }
  };

  const isBannerType =
    selected &&
    (selected.type === 'hero_banner' ||
      selected.type === 'editorial_banner' ||
      selected.type === 'full_width_brand_banner');

  const isProductGridType =
    selected && (selected.type === 'new_arrivals' || selected.type === 'featured_products');

  /* Text input helper (sirf UI, same updateSection call) */
  const textInput = (
    title: string,
    key: 'label' | 'eyebrow' | 'heading' | 'subheading' | 'buttonText' | 'buttonLink',
    wrap?: string
  ) =>
    selected && (
      <div className={wrap}>
        <label className={labelCls}>{title}</label>
        <input
          value={selected[key] ?? ''}
          onChange={(e) => updateSection(selected.id, { [key]: e.target.value })}
          className={field}
        />
      </div>
    );

  return (
    <div className="space-y-6 text-neutral-800">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Homepage Builder</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Manage the content and order customers see on your storefront homepage. Changes save automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowPreview((p) => !p)} className={cn(softBtn, showPreview && 'bg-neutral-100')}>
            <Eye className="h-3.5 w-3.5" />
            {showPreview ? 'Hide Preview' : 'Preview Homepage'}
          </button>
          <Link to="/" className={softBtn}>
            Open Live
            <ExternalLink className="h-3 w-3" />
          </Link>
          <button type="button" onClick={() => setAddModalOpen(true)} className={darkBtn}>
            <Plus className="h-3.5 w-3.5" />
            Add Section
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <p className="text-xs text-neutral-500">Total sections</p><p className="mt-1 text-xl font-semibold tabular-nums">{ordered.length}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <p className="text-xs text-neutral-500">Visible on homepage</p><p className="mt-1 text-xl font-semibold tabular-nums">{visibleCount}</p>
        </div>
        <div className="col-span-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 sm:col-span-1">
          <p className="text-xs text-neutral-500">Hidden drafts</p><p className="mt-1 text-xl font-semibold tabular-nums">{ordered.length - visibleCount}</p>
        </div>
      </div>

      {showPreview ? (
        <div className={card}>
          <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-600">
            <span>Live Storefront Preview (links disabled inside preview)</span>
            <button type="button" onClick={() => setShowPreview(false)} className="font-medium underline underline-offset-4">
              Return to Editor
            </button>
          </div>
          <div className="mz-scroll max-h-[75vh] overflow-y-auto">
            <HomepageRenderer sections={ordered} previewMode />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Section list */}
          <div className={cn(card, 'lg:col-span-5')}>
            <div className="border-b border-neutral-200 bg-neutral-50 p-3">
              <div className="mb-3 flex items-center justify-between text-sm font-medium">
                <span>Page structure</span><span className="text-xs font-normal text-neutral-500">{ordered.length} sections</span>
              </div>
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a section…" aria-label="Find a homepage section" className={cn(field, 'pl-9')} />
              </label>
            </div>
            <ul className="space-y-1 p-2">
              {filteredSections.map((sec) => {
                const idx = ordered.findIndex((item) => item.id === sec.id);
                const active = selected?.id === sec.id;
                return (
                  <li
                    key={sec.id}
                    className={cn('flex items-center justify-between gap-2 rounded-lg px-3 py-2.5', active ? 'bg-neutral-100' : 'hover:bg-neutral-50')}
                  >
                    <button type="button" onClick={() => setSelectedId(sec.id)} className="min-w-0 flex-1 text-left">
                      <p className={cn('truncate text-sm font-medium', !sec.visible && 'text-neutral-400')}>
                        <span className="mr-2 text-xs tabular-nums text-neutral-400">{String(idx + 1).padStart(2, '0')}</span>{sec.label}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs capitalize text-neutral-500"><span>{(sec.type || 'section').replace(/_/g, ' ')}</span><span aria-hidden="true">·</span><span>{sec.visible ? 'Published' : 'Hidden'}</span></p>
                    </button>
                    <div className="flex shrink-0 items-center">
                      <button type="button" disabled={idx === 0} onClick={() => void handleMove(sec.id, 'up')} aria-label={`Move ${sec.label} up`} title="Move up" className={iconBtn}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" disabled={idx === ordered.length - 1} onClick={() => void handleMove(sec.id, 'down')} aria-label={`Move ${sec.label} down`} title="Move down" className={iconBtn}>
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => void handleVisibility(sec.id)} aria-label={sec.visible ? `Hide ${sec.label}` : `Show ${sec.label}`} title={sec.visible ? 'Hide section' : 'Show section'} className={iconBtn}>
                        {sec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button type="button" onClick={() => void duplicateSection(sec)} aria-label={`Duplicate ${sec.label}`} title="Duplicate as hidden draft" className={iconBtn}>
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(sec)}
                        aria-label={`Delete ${sec.label}`}
                        title="Delete section"
                        className={iconBtn}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
              {filteredSections.length === 0 && <li className="px-3 py-8 text-center text-xs text-neutral-500">{ordered.length ? 'No sections match your search.' : 'Your homepage has no sections yet. Add one to get started.'}</li>}
            </ul>
          </div>

          {/* Inspector */}
          <div className={cn(card, 'p-5 lg:col-span-7')}>
            {!selected ? (
              <p className="text-sm text-neutral-500">Select a section to configure it.</p>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold">{selected.label}</h2>
                    <p className="text-xs capitalize text-neutral-500">
                      Type: {(selected.type || 'section').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={selected.visible}
                      onChange={(e) => updateSection(selected.id, { visible: e.target.checked })}
                      className="h-4 w-4 accent-neutral-700"
                    />
                    Visible
                  </label>
                </div>

                {textInput('Section Label (Admin only)', 'label')}

                {selected.type === 'brand_marquee' && (
                  <div className={note}>
                    <p>
                      Displays the scrolling brand highlights strip below the Hero Banner.
                      Use the section list to reorder or toggle its visibility.
                    </p>
                  </div>
                )}

                {selected.type === 'trust_benefits' && (
                  <div className={note}>
                    <p>
                      Displays the fixed trust benefits strip (Cash on Delivery, 3-Day Size Exchange, Fixed PKR 250 Delivery).
                      Use the section list to reorder or toggle its visibility.
                    </p>
                  </div>
                )}

                {isBannerType && (
                  <div className={cn(block, 'space-y-4')}>
                    {selected.type === 'hero_banner' && (
                      <div className={note}>
                        <div>
                          <p className="font-medium text-neutral-800">Hero Slider Images</p>
                          <p>Upload a new banner image to add &amp; display it first on the homepage slider.</p>
                        </div>
                        <Link to="/admin/banners" className={softBtn}>Upload / Manage Slider</Link>
                      </div>
                    )}
                    <div>
                      <label className={labelCls}>Linked Banner (from Banner Manager)</label>
                      <select
                        value={selected.bannerId ?? ''}
                        onChange={(e) => updateSection(selected.id, { bannerId: e.target.value || undefined })}
                        className={field}
                      >
                        <option value="">Use inline custom content below</option>
                        {banners.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.location.replace(/_/g, ' ')})
                          </option>
                        ))}
                      </select>
                      {selected.bannerId && (
                        <p className="mt-1.5 text-xs text-neutral-500">
                          Edit this banner&apos;s photography and copy inside{' '}
                          <Link to="/admin/banners" className="underline">Banner Manager</Link>, or switch to inline custom content.
                        </p>
                      )}
                    </div>

                    {!selected.bannerId && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {textInput('Subtitle', 'eyebrow')}
                        {textInput('Heading', 'heading')}
                        <div className="sm:col-span-2">
                          <label className={labelCls}>Description</label>
                          <textarea
                            rows={2}
                            value={selected.subheading ?? ''}
                            onChange={(e) => updateSection(selected.id, { subheading: e.target.value })}
                            className={cn(field, 'resize-none')}
                          />
                        </div>
                        {textInput('Button Text', 'buttonText')}
                        {textInput('Button Link', 'buttonLink')}
                        <div>
                          <label className={labelCls}>Alignment</label>
                          <select
                            value={selected.textAlignment ?? 'left'}
                            onChange={(e) => updateSection(selected.id, { textAlignment: e.target.value as TextAlignment })}
                            className={field}
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>Text Contrast</label>
                          <select
                            value={selected.textTheme ?? 'light'}
                            onChange={(e) => updateSection(selected.id, { textTheme: e.target.value as 'light' | 'dark' })}
                            className={field}
                          >
                            <option value="light">Light text on dark overlay</option>
                            <option value="dark">Dark text on light overlay</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-3 sm:col-span-2">
                          <div className="h-16 w-28 overflow-hidden rounded-md bg-neutral-100">
                            <BrandImage src={selected.image} alt="Banner" preset="center" />
                          </div>
                          <button type="button" onClick={() => setMediaField('image')} className={softBtn}>
                            Choose Image
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selected.type === 'men_women_split' && (
                  <div className={note}>
                    <p>Displays visible collections in a touch/arrow slider. Add or reorder collections under Collections Manager.</p>
                    <Link to="/admin/collections" className={softBtn}>
                      Manage Collections
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                )}

                {!isBannerType && selected.type !== 'trust_benefits' && selected.type !== 'brand_marquee' && (
                  <div className={cn(block, 'grid grid-cols-1 gap-3 sm:grid-cols-2')}>
                    {textInput('Eyebrow', 'eyebrow')}
                    {textInput('Heading', 'heading')}
                    {selected.type === 'brand_story' || selected.type === 'promotional_campaign' ? (
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Body Copy</label>
                        <textarea
                          rows={3}
                          value={selected.body ?? ''}
                          onChange={(e) => updateSection(selected.id, { body: e.target.value })}
                          className={cn(field, 'resize-y')}
                        />
                      </div>
                    ) : (
                      textInput('Subheading', 'subheading', 'sm:col-span-2')
                    )}
                    {textInput('Button Text', 'buttonText')}
                    {textInput('Button Link', 'buttonLink')}
                  </div>
                )}

                {isProductGridType && (
                  <div className={cn(block, 'space-y-3')}>
                    <div>
                      <label className={labelCls}>Max Products Displayed</label>
                      <input
                        type="number"
                        min={2}
                        max={8}
                        value={selected.maxItems ?? 4}
                        onChange={(e) => updateSection(selected.id, { maxItems: Number(e.target.value) || 4 })}
                        className={cn(field, 'w-28 tabular-nums')}
                      />
                    </div>
                    <div>
                      <p className={labelCls}>Custom Product Selection (leave unchecked to auto-fill)</p>
                      <div className={checkList}>
                        {products
                          .filter((p) => p.status === 'active')
                          .map((p) => (
                            <label key={p.id} className={checkRow}>
                              <input
                                type="checkbox"
                                checked={(selected.productIds ?? []).includes(p.id)}
                                onChange={() => toggleArrayItem('productIds', p.id)}
                                className="accent-neutral-700"
                              />
                              <span>{p.title}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  </div>
                )}

                {selected.type === 'customer_reviews' && (
                  <div className={cn(block, 'space-y-3')}>
                    <div>
                      <label className={labelCls}>Max Reviews Displayed</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={selected.maxItems ?? 6}
                        onChange={(e) => updateSection(selected.id, { maxItems: Number(e.target.value) || 6 })}
                        className={cn(field, 'w-28 tabular-nums')}
                      />
                    </div>
                    <p className="text-xs text-neutral-500">
                      Only reviews marked <strong>Approved</strong> in Admin → Reviews appear here.
                    </p>
                  </div>
                )}

                {selected.type === 'shop_by_category' && (
                  <div className={block}>
                    <p className={labelCls}>Custom Category Override (leave empty to show all homepage-enabled categories)</p>
                    <div className={checkList}>
                      {categories
                        .filter((c) => !c.archived)
                        .map((c) => (
                          <label key={c.id} className={checkRow}>
                            <input
                              type="checkbox"
                              checked={(selected.categoryIds ?? []).includes(c.id)}
                              onChange={() => toggleArrayItem('categoryIds', c.id)}
                              className="accent-neutral-700"
                            />
                            <span>{c.name}</span>
                          </label>
                        ))}
                    </div>
                  </div>
                )}

                {(selected.type === 'brand_story' || selected.type === 'promotional_campaign') && (
                  <div className={cn(block, 'flex flex-wrap gap-3')}>
                    <button type="button" onClick={() => setMediaField('image')} className={softBtn}>
                      Change Primary Image
                    </button>
                    {selected.type === 'brand_story' && (
                      <button type="button" onClick={() => setMediaField('secondaryImage')} className={softBtn}>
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
              className="rounded-lg border border-neutral-200 p-4 text-left hover:border-neutral-400 hover:bg-neutral-50"
            >
              <p className="font-display text-sm font-medium text-neutral-800">{tpl.label}</p>
              <p className="mt-1 text-xs text-neutral-500">{tpl.description}</p>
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
