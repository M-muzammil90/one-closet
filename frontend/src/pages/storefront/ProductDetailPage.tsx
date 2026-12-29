import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  CheckCircle2,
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
import { ButtonLoader, PageLoader } from '../../components/common/ZevranoLoader';
import { mapProduct, mapReview, useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ALL_SIZES, type Product, type Review, type SizeCode } from '../../types';
import { cn, formatPrice, formatShortDate } from '../../utils/format';
import { publicBrandName } from '../../utils/brand';
import { getProduct, getReviews } from '../../services/catalog.service';
import { getErrorMessage, withRetry } from '../../services/api';
import { Seo, seoSiteUrl } from '../../components/common/Seo';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const reviews = useCatalogStore((s) => s.reviews);
  const addReview = useCatalogStore((s) => s.addReview);
  const settings = useCmsStore((s) => s.settings);

  const wishlist = useShopStore((s) => s.wishlist);
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);
  const user = useShopStore((s) => s.user);
  const pushToast = useShopStore((s) => s.pushToast);

  const storeProduct = useMemo(
    () => products.find((p) => p.slug === slug && p.status !== 'archived'),
    [products, slug]
  );
  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [productReviews, setProductReviews] = useState<Review[] | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(!storeProduct);
  const [productNotFound, setProductNotFound] = useState(false);
  const [productLoadError, setProductLoadError] = useState(false);
  const product = storeProduct ?? fetchedProduct;

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setProductNotFound(false);
    setProductLoadError(false);
    if (!storeProduct) setLoadingProduct(true);
    withRetry(() => getProduct(slug), { retries: 2 })
      .then((item) => {
        if (!active) return;
        if (!item) {
          setProductNotFound(true);
          return;
        }
        const mapped = mapProduct(item);
        setFetchedProduct(mapped);
        getReviews(mapped.id).then((items) => {
          if (active && Array.isArray(items)) setProductReviews(items.map(mapReview));
        }).catch(() => {});
      })
      .catch((err: any) => {
        if (!active) return;
        const status = err?.response?.status;
        if (status === 404 || status === 400) {
          setProductNotFound(true);
        } else {
          setProductLoadError(true);
        }
      })
      .finally(() => {
        if (active) setLoadingProduct(false);
      });
    return () => { active = false; };
  }, [slug, storeProduct?.id]);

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
  const [reviewAuthPrompt, setReviewAuthPrompt] = useState(false);
  const [reviewName] = useState(user?.name ?? '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmittedNotice, setReviewSubmittedNotice] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [addingToBag, setAddingToBag] = useState(false);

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
    () => {
      const list = productReviews ?? (product ? reviews.filter((r) => r.productId === product.id && r.status === 'approved') : []);
      return list.filter((r) => r.status === 'approved');
    },
    [productReviews, reviews, product]
  );

  const averageRating = useMemo(() => {
    if (approvedReviews.length === 0) return null;
    const sum = approvedReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / approvedReviews.length).toFixed(1);
  }, [approvedReviews]);

  if (loadingProduct && !product) {
    return (
      <div className="mz-container py-12">
        {slug && (
          <Seo
            title={slug.replace(/-/g, ' ')}
            description="Explore contemporary Pakistani clothing at ZAVRENO."
            canonicalPath={`/product/${slug}`}
          />
        )}
        <PageLoader variant="panel" delayMs={80} label="Loading Garment Details" />
      </div>
    );
  }

  if (!product) {
    if (productLoadError && !productNotFound && slug) {
      return (
        <div className="mz-container py-20 text-center">
          <Seo
            title={slug.replace(/-/g, ' ')}
            description="Explore contemporary Pakistani clothing at ZAVRENO."
            canonicalPath={`/product/${slug}`}
          />
          <h1 className="font-display text-2xl font-medium text-[#171717]">Unable to load product</h1>
          <p className="mt-2 text-sm text-[#1F1F1F]">
            Please refresh the page to try loading this garment again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex h-10 items-center bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#8C7258]"
          >
            Retry
          </button>
        </div>
      );
    }

    return (
      <div className="mz-container py-20 text-center">
        <Seo title="Product Not Found" description="This garment is not currently available." noindex />
        <h1 className="font-display text-2xl font-medium text-[#171717]">Product not found</h1>
        <p className="mt-2 text-sm text-[#1F1F1F]">
          This garment is not currently available in the store.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-10 items-center bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#8C7258]"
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

  const handleAddToBag = async () => {
    if (!selectedSize) {
      setSizeError('Please select a size before adding to bag.');
      return;
    }
    if (!selectedVariant || selectedVariant.stock <= 0) {
      setSizeError('This color and size combination is currently out of stock.');
      return;
    }
    const mediaForColor = product.images[activeColorObj?.imageIndex ?? 0] ?? product.images[0];
    setAddingToBag(true);
    try {
      const ok = await addToCart({
        productId: product.id,
        variantId: selectedVariant.id,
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
    } finally {
      setAddingToBag(false);
    }
  };

  const seoImage = product.images?.[0]?.url;
  const brandName = publicBrandName(settings.brandName);
  const totalProductStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const deptLabel = product.department === 'unisex' ? 'Shop' : product.department.charAt(0).toUpperCase() + product.department.slice(1);
  const deptPath = product.department === 'unisex' ? '/shop' : `/${product.department}`;
  const productUrl = `${seoSiteUrl}/product/${product.slug}`;

  const productSchema: Record<string, unknown> = {
    '@type': 'Product',
    name: product.title,
    description: product.seo?.description || product.description || `${brandName} garment`,
    image: (product.images || []).map((i: any) => i.url).filter(Boolean),
    sku: selectedVariant?.sku || product.skuPrefix || product.id,
    brand: { '@type': 'Brand', name: brandName },
    ...(category ? { category: category.name } : {}),
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: settings.currencyCode || 'PKR',
      price: activePrice,
      availability:
        totalProductStock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  if (approvedReviews.length > 0 && averageRating) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(averageRating),
      reviewCount: approvedReviews.length,
    };
    productSchema.review = approvedReviews.slice(0, 5).map((rev) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: rev.customerName },
      datePublished: rev.createdAt,
      reviewBody: rev.comment,
      name: rev.title,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: rev.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      productSchema,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
          { '@type': 'ListItem', position: 2, name: deptLabel, item: seoSiteUrl ? `${seoSiteUrl}${deptPath}` : deptPath },
          ...(category
            ? [{ '@type': 'ListItem', position: 3, name: category.name, item: seoSiteUrl ? `${seoSiteUrl}/category/${category.slug}` : `/category/${category.slug}` }]
            : []),
          { '@type': 'ListItem', position: category ? 4 : 3, name: product.title, item: productUrl },
        ],
      },
    ],
  };

  const resolvedSeoTitle = product.seo?.title?.trim() || product.title;
  const resolvedSeoDesc = (
    product.seo?.description?.trim() ||
    product.description ||
    `Shop ${product.title} at ${brandName}.`
  ).slice(0, 160);

  return (
    <div className="bg-white pb-20 lg:pb-0">
      <Seo
        title={resolvedSeoTitle}
        description={resolvedSeoDesc}
        canonicalPath={'/product/' + product.slug}
        image={seoImage}
        type="product"
        price={{ amount: activePrice, currency: settings.currencyCode || 'PKR' }}
        jsonLd={productJsonLd}
      />
      {/* Breadcrumb */}
   {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mz-container flex items-center gap-2 overflow-x-auto whitespace-nowrap py-3 text-xs text-[#777777]">
        <Link to="/" className="hover:text-[#171717]">Home</Link>
        <span>/</span>
        <Link to={deptPath} className="hover:text-[#171717]">{deptLabel}</Link>
        {category && (
          <>
            <span>/</span>
            <Link to={`/category/${category.slug}`} className="hover:text-[#171717]">{category.name}</Link>
          </>
        )}
        <span>/</span>
        <span className="truncate text-[#171717]">{product.title}</span>
      </nav>

      {/* Main PDP */}
      <section className="mz-container grid grid-cols-1 items-start gap-6 pb-10 md:grid-cols-2 md:gap-8 lg:max-w-[1180px] lg:grid-cols-2 lg:gap-12 lg:pb-14">
        {/* Gallery */}
        <div className="flex min-w-0 flex-col-reverse gap-3 md:sticky md:top-24 lg:flex-row lg:items-start">
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] lg:max-h-[540px] lg:w-[68px] lg:shrink-0 lg:flex-col lg:overflow-y-auto">
              {product.images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={cn(
                    'relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-md border-2 lg:w-full',
                    idx === activeImageIdx ? 'border-[#171717]' : 'border-transparent opacity-70 hover:opacity-100'
                  )}
                >
                  <BrandImage src={img.url} alt={img.alt} preset={img.preset ?? 'center'} tone={img.tone} />
                </button>
              ))}
            </div>
          )}

          <div
            className="relative aspect-[4/5] w-full min-w-0 touch-pan-y overflow-hidden rounded-xl bg-[#F5F5F5] md:aspect-auto md:h-[480px] lg:h-[540px] lg:flex-1"
            onTouchStart={(e) => { e.currentTarget.dataset.x = String(e.touches[0].clientX); }}
            onTouchEnd={(e) => {
              const diff = Number(e.currentTarget.dataset.x) - e.changedTouches[0].clientX;
              const total = product.images.length;
              if (total > 1 && Math.abs(diff) > 45) {
                setActiveImageIdx((i) => (i + (diff > 0 ? 1 : total - 1)) % total);
              }
            }}
          >
            <button
              type="button"
              onClick={() => { setZoomedIn(false); setZoomOpen(true); }}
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
              />
            </button>

            {product.images.length > 1 && (
              <>
                <button type="button" aria-label="Previous product image" onClick={() => setActiveImageIdx((i) => (i - 1 + product.images.length) % product.images.length)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#171717]">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Next product image" onClick={() => setActiveImageIdx((i) => (i + 1) % product.images.length)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#171717]">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#171717]">
              <ZoomIn className="h-4 w-4" />
            </span>
          </div>
        </div>

        {/* Purchase panel */}
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-medium leading-tight tracking-[-0.025em] text-[#171717] sm:text-3xl lg:text-[32px]">
            {product.title}
          </h1>

          {averageRating && (
            <a href="#product-reviews" className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#555555]">
              <Star className="h-4 w-4 fill-[#171717] text-[#171717]" />
              {averageRating} ({approvedReviews.length} {approvedReviews.length === 1 ? 'review' : 'reviews'})
            </a>
          )}

          <div className="mt-3 flex items-baseline gap-3 tabular-nums">
            <span className={cn('text-2xl font-semibold', hasSale ? 'text-[#B3261E]' : 'text-[#171717]')}>
              {formatPrice(activePrice, settings)}
            </span>
            {hasSale && <span className="text-base text-[#999999] line-through">{formatPrice(product.price, settings)}</span>}
          </div>

          <p className="mt-2 text-sm text-[#666666]">
            {[product.fabric, product.fit && `${product.fit} fit`].filter(Boolean).join(', ')}
          </p>

          {/* Color */}
          <div className="mt-6 border-t border-[#EEEEEE] pt-5">
            <p className="text-sm font-semibold text-[#171717]">
              Color: <span className="font-normal capitalize">{selectedColor}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {product.colors.map((color) => (
                <ColorSwatch key={color.name} hex={color.hex} name={color.name} size="lg" selected={color.name === selectedColor} onClick={() => handleColorChange(color.name)} />
              ))}
            </div>
          </div>

          {/* Size */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#171717]">Size</p>
              <button type="button" onClick={() => setSizeGuideOpen(true)} className="inline-flex items-center gap-1.5 text-sm text-[#171717] underline underline-offset-4">
                <Ruler className="h-4 w-4" /> Size guide
              </button>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-4 xl:grid-cols-6">
              {ALL_SIZES.map((size) => {
                const inStock =
                  product.sizes.includes(size) &&
                  product.variants.some((v) => v.color === selectedColor && v.size === size && v.stock > 0);
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!inStock}
                    aria-pressed={selectedSize === size}
                    onClick={() => handleSizeChange(size)}
                    className={cn(
                      'h-12 rounded-md border text-sm font-medium transition-colors',
                      selectedSize === size
                        ? 'border-[#171717] bg-[#171717] text-white'
                        : inStock
                          ? 'border-[#DDDDDD] text-[#171717] hover:border-[#171717]'
                          : 'cursor-not-allowed border-[#EEEEEE] text-[#BBBBBB] line-through'
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            {sizeError && <p role="alert" className="mt-2 text-sm text-[#B3261E]">{sizeError}</p>}
            {selectedVariant && selectedVariant.stock > 0 && selectedVariant.stock <= 4 && (
              <p className="mt-2 text-sm font-medium text-[#B3261E]">Only {selectedVariant.stock} left</p>
            )}
          </div>

          {/* Actions */}
          <div className="mt-6 flex gap-2">
            <div className="flex h-14 shrink-0 items-center rounded-full border border-[#DDDDDD]">
              <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="flex h-full w-10 items-center justify-center">
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-6 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <button type="button" aria-label="Increase quantity" disabled={maxStock <= quantity} onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))} className="flex h-full w-10 items-center justify-center disabled:opacity-30">
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToBag}
              disabled={addingToBag || Boolean(selectedSize && maxStock === 0)}
              className="h-14 min-w-0 flex-1 rounded-full bg-[#171717] text-sm font-semibold text-white transition-colors hover:bg-[#3A3A3A] disabled:cursor-not-allowed disabled:bg-[#AAAAAA]"
            >
              <ButtonLoader loading={addingToBag} loadingText="Adding to Bag…">
                {selectedSize && maxStock === 0 ? 'Out of Stock' : 'Add to Bag'}
              </ButtonLoader>
            </button>

            <button
              type="button"
              onClick={async () => {
                if (!user) {
                  pushToast('Please sign in to save items to your wishlist.', 'error');
                  return;
                }
                const added = await toggleWishlist(product.id);
                pushToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.', 'olive');
              }}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              aria-pressed={isWishlisted}
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#DDDDDD] hover:border-[#171717]"
            >
              <Heart className={cn('h-5 w-5', isWishlisted && 'fill-[#171717]')} strokeWidth={1.5} />
            </button>
          </div>

          <ul className="mt-5 grid grid-cols-3 divide-x divide-[#E5E5E5] rounded-xl bg-[#F7F7F7] py-4 text-center">
            {[
              ['Cash on delivery', 'Pay at your door'],
              ['3-day exchange', 'Courier paid by you'],
              ['PKR 250 delivery', 'All over Pakistan'],
            ].map(([title, text]) => (
              <li key={title} className="px-2">
                <p className="text-xs font-semibold text-[#171717] sm:text-sm">{title}</p>
                <p className="mt-0.5 text-[11px] text-[#666666] sm:text-xs">{text}</p>
              </li>
            ))}
          </ul>

          {/* Accordions */}
          <div className="mt-7 divide-y divide-[#EEEEEE] border-y border-[#EEEEEE]">
            {(
              [
                { key: 'description', label: 'Description', lines: [product.description] },
                { key: 'details', label: 'Product details', lines: product.details },
                { key: 'care', label: 'Care instructions', lines: product.care },
              ] as const
            ).map((item) => {
              const isOpen = openAccordion === item.key;
              return (
                <div key={item.key}>
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpenAccordion(isOpen ? null : item.key)} className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-[#171717]">
                    {item.label}
                    <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
                  </button>
                  {isOpen && (
                    <div className="space-y-1.5 pb-5 text-sm leading-7 text-[#555555]">
                      {item.lines.map((line: string, i: number) => <p key={i}>{line}</p>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {selectedVariant && <p className="mt-3 text-xs text-[#999999]">SKU: {selectedVariant.sku}</p>}
        </div>
      </section>

      {/* Customer Reviews */}
      <section id="product-reviews" className="mz-section border-t border-[#E8E3DC] bg-[#F5F5F5]">
        <div className="mz-container">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E8E3DC] pb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#6B6B6B]">
                Customer Feedback
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <h2 className="font-display text-xl font-medium text-[#171717] md:text-2xl">
                  Product Reviews
                </h2>
                {averageRating && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-white px-3 py-1 text-xs font-medium text-[#171717] tabular-nums">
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
                if (!user) {
                  setReviewAuthPrompt((v) => !v);
                  return;
                }
                setReviewAuthPrompt(false);
                setReviewFormOpen((v) => !v);
                setReviewError('');
                setReviewSubmittedNotice(false);
              }}
              className="inline-flex h-10 items-center rounded-full border border-[#171717] bg-white px-5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white"
            >
              {reviewFormOpen ? 'Cancel' : 'Write a Review'}
            </button>
          </div>

          {!user && reviewAuthPrompt && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E3DC] bg-white p-5">
              <div>
                <p className="text-sm font-medium text-[#171717]">Sign in to leave a review</p>
                <p className="mt-1 text-xs text-[#1F1F1F]">
                  Please sign in or create a customer account to submit feedback for moderation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="inline-flex h-9 items-center rounded-full bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#8C7258]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 items-center rounded-full border border-[#E8E3DC] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
                >
                  Create Account
                </Link>
              </div>
            </div>
          )}

          {reviewSubmittedNotice && (
            <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#E8E3DC] bg-[#ffffff] px-4 py-3 text-xs text-[#111111]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Thank you — your review has been submitted and will appear after Admin approval.
              </span>
            </div>
          )}

          {reviewFormOpen && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setReviewError('');
                if (reviewTitle.trim().length < 2) {
                  setReviewError('Please add a short review headline.');
                  return;
                }
                if (reviewComment.trim().length < 8) {
                  setReviewError('Please write a brief comment (at least 8 characters).');
                  return;
                }
                setSubmittingReview(true);
                try {
                  await addReview({
                    productId: product.id,
                    rating: reviewRating,
                    title: reviewTitle.trim(),
                    comment: reviewComment.trim(),
                  });
                  setReviewTitle('');
                  setReviewComment('');
                  setReviewRating(5);
                  setReviewFormOpen(false);
                  setReviewSubmittedNotice(true);
                  pushToast('Review submitted for Admin approval.', 'olive');
                } catch (err) {
                  setReviewError(getErrorMessage(err, 'Could not submit review.'));
                } finally {
                  setSubmittingReview(false);
                }
              }}
              className="mt-6 space-y-4 rounded-xl border border-[#E8E3DC] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-medium text-[#171717]">
                  Write a Review
                </h3>
                <span className="text-[11px] text-[#1F1F1F]">
                  Reviews appear on the storefront once approved by our team
                </span>
              </div>

              {reviewError && (
                <p className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3 py-2 text-xs text-[#8B2E2E]">
                  {reviewError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="rev-name" className="mb-1.5 block text-xs font-medium text-[#171717]">
                    Posting As
                  </label>
                  <input
                    id="rev-name"
                    type="text"
                    value={user?.name || reviewName}
                    disabled
                    className="mz-input bg-[#ffffff] text-[#1F1F1F]"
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
                    <span className="ml-2 text-xs text-[#77736D] tabular-nums">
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
                disabled={submittingReview}
                className="inline-flex h-10 items-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#8C7258] disabled:opacity-60"
              >
                <ButtonLoader loading={submittingReview} loadingText="Submittingâ€¦">
                  Submit Review for Approval
                </ButtonLoader>
              </button>
            </form>
          )}

          {approvedReviews.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#D8D8D2] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#171717]">No approved reviews yet</p>
              <p className="mt-1 text-xs text-[#1F1F1F]">
                Share your experience with fit, fabric, and craftsmanship. Approved reviews also appear on our storefront.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {approvedReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E8E3DC] bg-white p-5"
                >
                  <div>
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
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] bg-[#ffffff] px-2.5 py-0.5 text-[10px] font-medium text-[#111111]">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-sm font-medium text-[#171717]">{rev.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#444441]">{rev.comment}</p>
                  </div>
                  <p className="mt-4 border-t border-[#E8E3DC] pt-3 text-[11px] text-[#1F1F1F]">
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
        <section className="mz-section border-t border-[#E8E3DC]">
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
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-[#E8E3DC] bg-white px-4 py-2.5 lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#171717]">{product.title}</p>
          <p className="text-xs text-[#77736D] tabular-nums">
            {formatPrice(activePrice, settings)}
            {selectedSize ? ` · ${selectedSize}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddToBag}
          className="h-10 shrink-0 bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#8C7258]"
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
                'overflow-hidden bg-[#ffffff] transition-transform duration-300',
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








