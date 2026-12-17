import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Ruler,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { ColorSwatch } from '../../components/common/ColorSwatch';
import { ProductCard } from '../../components/storefront/ProductCard';
import { SizeGuideModal } from '../../components/storefront/SizeGuideModal';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ALL_SIZES, type SizeCode } from '../../types';
import { cn, formatPrice, formatShortDate } from '../../utils/format';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const reviews = useCatalogStore((s) => s.reviews);
  const addReview = useCatalogStore((s) => s.addReview);
  const settings = useCmsStore((s) => s.settings);

  const wishlist = useShopStore((s) => s.wishlist);
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);
  const demoUser = useShopStore((s) => s.demoUser);
  const pushToast = useShopStore((s) => s.pushToast);

  const product = useMemo(
    () => products.find((p) => p.slug === slug && p.status !== 'archived'),
    [products, slug]
  );

  const category = useMemo(
    () => categories.find((c) => c.id === product?.categoryId),
    [categories, product]
  );

  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState<SizeCode | ''>('');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [sizeError, setSizeError] = useState('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<'description' | 'details' | 'care' | null>(
    'description'
  );
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewName, setReviewName] = useState(demoUser?.name ?? '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmittedNotice, setReviewSubmittedNotice] = useState(false);

  useEffect(() => {
    if (!product) return;
    const firstColor = product.colors[0]?.name ?? '';
    setSelectedColor(firstColor);
    const firstInStockSize =
      product.sizes.find((sz) =>
        product.variants.some((v) => v.color === firstColor && v.size === sz && v.stock > 0)
      ) ?? '';
    setSelectedSize(firstInStockSize);
    setActiveImageIdx(product.colors[0]?.imageIndex ?? 0);
    setQuantity(1);
    setSizeError('');
  }, [product?.id]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
      if (!product) return;
      if (e.key === 'ArrowRight') {
        setActiveImageIdx((i) => (i + 1) % product.images.length);
      }
      if (e.key === 'ArrowLeft') {
        setActiveImageIdx((i) => (i - 1 + product.images.length) % product.images.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen, product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.status === 'active')
      .sort((a, b) => {
        const scoreA =
          (a.categoryId === product.categoryId ? 2 : 0) +
          (a.department === product.department ? 1 : 0);
        const scoreB =
          (b.categoryId === product.categoryId ? 2 : 0) +
          (b.department === product.department ? 1 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 4);
  }, [products, product]);

  const approvedReviews = useMemo(
    () =>
      product
        ? reviews.filter((r) => r.productId === product.id && r.status === 'approved')
        : [],
    [reviews, product]
  );

  const averageRating = useMemo(() => {
    if (approvedReviews.length === 0) return null;
    const sum = approvedReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / approvedReviews.length).toFixed(1);
  }, [approvedReviews]);

  if (!product) {
    return (
      <div className="mz-container py-20 text-center">
        <h1 className="font-display text-2xl font-medium text-[#171717]">Product not found</h1>
        <p className="mt-2 text-sm text-[#666663]">
          This garment is not available in the current local catalog.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-10 items-center bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  const activeColorObj =
    product.colors.find((c) => c.name === selectedColor) ?? product.colors[0];
  const activeMedia = product.images[activeImageIdx] ?? product.images[0];
  const selectedVariant = selectedSize
    ? product.variants.find((v) => v.color === selectedColor && v.size === selectedSize)
    : undefined;

  const isWishlisted = wishlist.includes(product.id);
  const activePrice = product.salePrice ?? product.price;
  const hasSale = typeof product.salePrice === 'number' && product.salePrice < product.price;
  const maxStock = selectedVariant?.stock ?? 0;

  const handleColorChange = (colorName: string) => {
    setSelectedColor(colorName);
    setSizeError('');
    const colorObj = product.colors.find((c) => c.name === colorName);
    if (typeof colorObj?.imageIndex === 'number' && product.images[colorObj.imageIndex]) {
      setActiveImageIdx(colorObj.imageIndex);
    }
    const stillAvailable =
      selectedSize &&
      product.variants.some((v) => v.color === colorName && v.size === selectedSize && v.stock > 0);
    if (!stillAvailable) {
      const next =
        product.sizes.find((sz) =>
          product.variants.some((v) => v.color === colorName && v.size === sz && v.stock > 0)
        ) ?? '';
      setSelectedSize(next);
    }
    setQuantity(1);
  };

  const handleSizeChange = (size: SizeCode) => {
    setSelectedSize(size);
    setSizeError('');
    setQuantity(1);
  };

  const handleAddToBag = () => {
    if (!selectedSize) {
      setSizeError('Please select a size before adding to bag.');
      return;
    }
    if (!selectedVariant || selectedVariant.stock <= 0) {
      setSizeError('This color and size combination is currently out of stock.');
      return;
    }
    const mediaForColor = product.images[activeColorObj?.imageIndex ?? 0] ?? product.images[0];
    addToCart({
      productId: product.id,
      title: product.title,
      slug: product.slug,
      image: mediaForColor?.url ?? '',
      imagePreset: mediaForColor?.preset ?? 'center',
      color: selectedColor,
      colorHex: activeColorObj?.hex ?? '#171717',
      size: selectedSize,
      sku: selectedVariant.sku,
      price: activePrice,
      quantity: Math.min(quantity, selectedVariant.stock),
      maxStock: selectedVariant.stock,
    });
    pushToast(`Added ${product.title} (${selectedSize}) to bag.`);
  };

  return (
    <div className="bg-white pb-20 lg:pb-0">
      {/* Breadcrumb */}
      <div className="border-b border-[#E8E8E5]">
        <div className="mz-container flex h-11 items-center gap-2 overflow-x-auto text-xs text-[#666663] whitespace-nowrap">
          <Link to="/" className="hover:text-[#171717]">Home</Link>
          <span>/</span>
          <Link
            to={product.department === 'unisex' ? '/shop' : `/${product.department}`}
            className="capitalize hover:text-[#171717]"
          >
            {product.department === 'unisex' ? 'Shop' : product.department}
          </Link>
          {category && (
            <>
              <span>/</span>
              <Link to={`/category/${category.slug}`} className="hover:text-[#171717]">
                {category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="truncate text-[#171717]">{product.title}</span>
        </div>
      </div>

      {/* Main PDP */}
      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left: Gallery */}
          <div className="lg:col-span-7 lg:sticky lg:top-24">
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {/* Thumbnails */}
              {product.images.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto sm:w-20 sm:shrink-0 sm:flex-col">
                  {product.images.map((img, idx) => (
                    <button
                      key={`${img.url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`View image ${idx + 1}`}
                      className={cn(
                        'aspect-[3/4] w-16 shrink-0 overflow-hidden border bg-[#F5F5F2] transition-colors sm:w-full',
                        idx === activeImageIdx
                          ? 'border-[#171717]'
                          : 'border-[#E8E8E5] opacity-75 hover:opacity-100'
                      )}
                    >
                      <BrandImage
                        src={img.url}
                        alt={img.alt}
                        preset={img.preset ?? 'center'}
                        tone={idx === (activeColorObj?.imageIndex ?? 0) ? activeColorObj?.tone ?? img.tone : img.tone}
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Primary Image */}
              <div className="group relative aspect-[3/4] flex-1 overflow-hidden bg-[#F5F5F2]">
                <button
                  type="button"
                  onClick={() => {
                    setZoomedIn(false);
                    setZoomOpen(true);
                  }}
                  aria-label="Zoom product image"
                  className="block h-full w-full cursor-zoom-in"
                >
                  <BrandImage
                    key={`${activeMedia?.url}-${activeImageIdx}-${selectedColor}`}
                    src={activeMedia?.url}
                    alt={activeMedia?.alt ?? product.title}
                    preset={activeMedia?.preset ?? 'center'}
                    tone={
                      activeImageIdx === (activeColorObj?.imageIndex ?? 0)
                        ? activeColorObj?.tone ?? activeMedia?.tone ?? 'natural'
                        : activeMedia?.tone ?? 'natural'
                    }
                    loading="eager"
                    className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomedIn(false);
                    setZoomOpen(true);
                  }}
                  aria-label="Open full-screen zoom"
                  className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center bg-white/90 text-[#171717] transition-colors hover:bg-white"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="space-y-6">
              <div>
                <p className="text-xs text-[#666663]">
                  <span className="capitalize">{product.department}</span>
                  {category && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span>{category.name}</span>
                    </>
                  )}
                  <span className="mx-1.5">·</span>
                  <span>{product.fit}</span>
                </p>
                <h1 className="mt-1.5 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-3xl">
                  {product.title}
                </h1>
                <div className="mt-2.5 flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-lg font-medium text-[#171717]">
                    {formatPrice(activePrice, settings)}
                  </span>
                  {hasSale && (
                    <span className="text-sm text-[#777777] line-through">
                      {formatPrice(product.price, settings)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#666663]">{product.fabric}</p>
              </div>

              {/* Color Selection */}
              <div className="border-t border-[#E8E8E5] pt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#171717]">
                    Color: <span className="font-normal text-[#444441]">{selectedColor}</span>
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  {product.colors.map((color) => (
                    <ColorSwatch
                      key={color.name}
                      hex={color.hex}
                      name={color.name}
                      size="lg"
                      selected={color.name === selectedColor}
                      onClick={() => handleColorChange(color.name)}
                    />
                  ))}
                </div>
              </div>

              {/* Size Selection */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#171717]">
                    Size:{' '}
                    <span className="font-normal text-[#444441]">
                      {selectedSize || 'Select a size'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-xs text-[#343B2E] underline underline-offset-4 hover:text-[#171717]"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    Size Guide
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {ALL_SIZES.map((size) => {
                    const offered = product.sizes.includes(size);
                    const variant = product.variants.find(
                      (v) => v.color === selectedColor && v.size === size
                    );
                    const inStock = offered && (variant?.stock ?? 0) > 0;
                    const active = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!inStock}
                        onClick={() => handleSizeChange(size)}
                        className={cn(
                          'h-11 border text-xs font-medium transition-colors',
                          active
                            ? 'border-[#171717] bg-[#171717] text-white'
                            : inStock
                            ? 'border-[#E8E8E5] text-[#171717] hover:border-[#171717]'
                            : 'border-[#F0F0EC] bg-[#F9F9F7] text-[#B5B5AE] line-through cursor-not-allowed'
                        )}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
                {sizeError && (
                  <p className="mt-2 text-xs text-[#8B2E2E]">{sizeError}</p>
                )}

                {/* Availability & SKU */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#666663]">
                  <span>
                    {selectedVariant
                      ? selectedVariant.stock === 0
                        ? 'Out of stock'
                        : selectedVariant.stock <= 4
                        ? `In stock (${selectedVariant.stock} sample units left)`
                        : `In stock (${selectedVariant.stock} sample units available)`
                      : 'Choose a size to inspect sample stock'}
                  </span>
                  {selectedVariant && (
                    <span className="font-mono text-[11px] tabular-nums">
                      SKU: {selectedVariant.sku}
                    </span>
                  )}
                </div>
              </div>

              {/* Quantity & Actions */}
              <div className="space-y-3 pt-1">
                <div className="flex items-stretch gap-2 sm:gap-3">
                  <div className="inline-flex h-12 shrink-0 items-center border border-[#E8E8E5]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-full w-9 items-center justify-center text-[#171717] hover:bg-[#F5F5F2] sm:w-10"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium text-[#171717] tabular-nums sm:w-10">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))}
                      aria-label="Increase quantity"
                      disabled={maxStock <= quantity}
                      className="flex h-full w-9 items-center justify-center text-[#171717] hover:bg-[#F5F5F2] disabled:opacity-35 sm:w-10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddToBag}
                    disabled={Boolean(selectedSize && maxStock === 0)}
                    className="h-12 min-w-0 flex-1 bg-[#171717] px-3 text-xs font-medium tracking-wide text-white transition-colors hover:bg-[#343B2E] disabled:bg-[#A8A8A0] disabled:cursor-not-allowed sm:px-6"
                  >
                    {selectedSize && maxStock === 0 ? 'Out of Stock' : 'Add to Bag'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const added = toggleWishlist(product.id);
                      pushToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.');
                    }}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    aria-pressed={isWishlisted}
                    className="flex h-12 w-11 shrink-0 items-center justify-center border border-[#E8E8E5] text-[#171717] transition-colors hover:border-[#171717] sm:w-12"
                  >
                    <Heart
                      className={cn('h-4 w-4', isWishlisted && 'fill-[#171717]')}
                      strokeWidth={1.75}
                    />
                  </button>
                </div>

                <p className="text-xs text-[#666663]">
                  Complimentary shipping over {formatPrice(settings.freeShippingThreshold, settings)} ·
                  Cash on Delivery available · Sample local inventory
                </p>
              </div>

              {/* Accordions */}
              <div className="divide-y divide-[#E8E8E5] border-y border-[#E8E8E5]">
                {(
                  [
                    {
                      key: 'description',
                      label: 'Description',
                      content: (
                        <p className="text-sm leading-relaxed text-[#444441]">
                          {product.description}
                        </p>
                      ),
                    },
                    {
                      key: 'details',
                      label: 'Product Details',
                      content: (
                        <ul className="space-y-1.5 text-sm text-[#444441]">
                          {product.details.map((line, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="text-[#777777]" aria-hidden="true">–</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      ),
                    },
                    {
                      key: 'care',
                      label: 'Care Instructions',
                      content: (
                        <ul className="space-y-1.5 text-sm text-[#444441]">
                          {product.care.map((line, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="text-[#777777]" aria-hidden="true">–</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      ),
                    },
                  ] as const
                ).map((item) => {
                  const isOpen = openAccordion === item.key;
                  return (
                    <div key={item.key}>
                      <button
                        type="button"
                        onClick={() => setOpenAccordion(isOpen ? null : item.key)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-[#171717]"
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 text-[#666663] transition-transform duration-150',
                            isOpen && 'rotate-180'
                          )}
                        />
                      </button>
                      {isOpen && <div className="pb-4">{item.content}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Reviews (Approved Demo Entries + Pending Submission Queue) */}
      <section className="mz-section border-t border-[#E8E8E5]">
        <div className="mz-container">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E8E8E5] pb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#626B55]">
                Customer Feedback (Demo)
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <h2 className="font-display text-xl font-medium text-[#171717] md:text-2xl">
                  Product Reviews
                </h2>
                {averageRating && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171717] tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-[#171717] text-[#171717]" />
                    {averageRating} / 5 ({approvedReviews.length}{' '}
                    {approvedReviews.length === 1 ? 'review' : 'reviews'})
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setReviewFormOpen((v) => !v);
                setReviewError('');
                setReviewSubmittedNotice(false);
              }}
              className="inline-flex h-10 items-center border border-[#171717] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white"
            >
              {reviewFormOpen ? 'Cancel' : 'Write a Review'}
            </button>
          </div>

          {reviewSubmittedNotice && (
            <div className="mt-5 border border-[#CBD3C2] bg-[#F1F4EE] px-4 py-3 text-xs text-[#343B2E]">
              Thank you — your sample review has been added to the Admin Reviews Moderation queue as{' '}
              <strong>Pending</strong>. Approve it under Admin &rarr; Reviews to display it here.
            </div>
          )}

          {reviewFormOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setReviewError('');
                if (reviewName.trim().length < 2) {
                  setReviewError('Please enter your name.');
                  return;
                }
                if (reviewTitle.trim().length < 2) {
                  setReviewError('Please add a short review headline.');
                  return;
                }
                if (reviewComment.trim().length < 8) {
                  setReviewError('Please write a brief comment (at least 8 characters).');
                  return;
                }
                addReview({
                  productId: product.id,
                  customerName: reviewName.trim(),
                  rating: reviewRating,
                  title: reviewTitle.trim(),
                  comment: reviewComment.trim(),
                  status: 'pending',
                });
                setReviewTitle('');
                setReviewComment('');
                setReviewRating(5);
                setReviewFormOpen(false);
                setReviewSubmittedNotice(true);
                pushToast('Review submitted to moderation queue.', 'olive');
              }}
              className="mt-6 space-y-4 border border-[#E8E8E5] bg-[#F5F5F2]/50 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-medium text-[#171717]">
                  Submit a Sample Review
                </h3>
                <span className="text-[11px] text-[#666663]">
                  New submissions enter Admin Moderation as Pending
                </span>
              </div>

              {reviewError && (
                <p className="border border-[#E6C7C7] bg-[#FDF5F5] px-3 py-2 text-xs text-[#8B2E2E]">
                  {reviewError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="rev-name" className="mb-1.5 block text-xs font-medium text-[#171717]">
                    Your Name
                  </label>
                  <input
                    id="rev-name"
                    type="text"
                    value={reviewName}
                    onChange={(e) => setReviewName(e.target.value)}
                    placeholder="e.g. Saad Ahmed"
                    className="mz-input bg-white"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#171717]">Rating</span>
                  <div className="flex h-10 items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} out of 5`}
                        className="p-1 text-[#171717]"
                      >
                        <Star
                          className={cn(
                            'h-5 w-5 transition-colors',
                            star <= reviewRating
                              ? 'fill-[#171717] text-[#171717]'
                              : 'text-[#C8C8C2]'
                          )}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs text-[#666663] tabular-nums">
                      {reviewRating} / 5
                    </span>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="rev-title" className="mb-1.5 block text-xs font-medium text-[#171717]">
                    Headline
                  </label>
                  <input
                    id="rev-title"
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="e.g. Clean drape and solid weight"
                    className="mz-input bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="rev-comment" className="mb-1.5 block text-xs font-medium text-[#171717]">
                    Review
                  </label>
                  <textarea
                    id="rev-comment"
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share thoughts on fit, fabric weight, and finish..."
                    className="mz-input resize-none bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="h-10 bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
              >
                Submit Review for Moderation
              </button>
            </form>
          )}

          {approvedReviews.length === 0 ? (
            <p className="mt-6 text-sm text-[#666663]">
              No approved sample reviews for this piece yet. Submit one above to test the Admin
              moderation workflow.
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {approvedReviews.map((rev) => (
                <article key={rev.id} className="border border-[#E8E8E5] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={cn(
                            'h-3.5 w-3.5',
                            s <= rev.rating ? 'fill-[#171717] text-[#171717]' : 'text-[#D4D4CE]'
                          )}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#626B55]">Sample demo entry</span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-medium text-[#171717]">{rev.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#444441]">{rev.comment}</p>
                  <p className="mt-3 text-[11px] text-[#666663]">
                    {rev.customerName} · {formatShortDate(rev.createdAt)}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mz-section border-t border-[#E8E8E5]">
          <div className="mz-container">
            <h2 className="mb-6 font-display text-xl font-medium text-[#171717] md:text-2xl">
              Related Pieces
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Mobile sticky buy bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-[#E8E8E5] bg-white px-4 py-2.5 lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#171717]">{product.title}</p>
          <p className="text-xs text-[#666663] tabular-nums">
            {formatPrice(activePrice, settings)}
            {selectedSize ? ` · ${selectedSize}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddToBag}
          className="h-10 shrink-0 bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          Add to Bag
        </button>
      </div>

      {/* Size Guide Modal */}
      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        initialGuideId={product.sizeGuideId}
      />

      {/* Zoom Lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/92 mz-animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Image zoom viewer"
          onClick={() => setZoomOpen(false)}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="text-xs text-white/75 tabular-nums">
              {activeImageIdx + 1} / {product.images.length} · Click image to toggle magnification
            </span>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom viewer"
              className="flex h-9 w-9 items-center justify-center text-white hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div
            className="relative flex flex-1 items-center justify-center overflow-auto p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedIn((z) => !z)}
              className={cn(
                'overflow-hidden bg-[#F5F5F2] transition-transform duration-300',
                zoomedIn
                  ? 'h-[120vh] w-auto cursor-zoom-out'
                  : 'h-[78vh] w-auto max-w-full cursor-zoom-in'
              )}
            >
              <img
                src={activeMedia?.url}
                alt={activeMedia?.alt ?? product.title}
                referrerPolicy="no-referrer"
                className="h-full w-auto object-contain"
              />
            </button>
            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIdx((i) => (i - 1 + product.images.length) % product.images.length)
                  }
                  aria-label="Previous image"
                  className="absolute left-4 flex h-10 w-10 items-center justify-center bg-white/90 text-[#171717] hover:bg-white"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImageIdx((i) => (i + 1) % product.images.length)}
                  aria-label="Next image"
                  className="absolute right-4 flex h-10 w-10 items-center justify-center bg-white/90 text-[#171717] hover:bg-white"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
