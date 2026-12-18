import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Product, SizeCode } from '../../types';
import { cn, formatPrice } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';

interface ProductCardProps {
  product: Product;
  previewMode?: boolean;
}

export function ProductCard({ product, previewMode = false }: ProductCardProps) {
  const settings = useCmsStore((s) => s.settings);
  const reviews = useCatalogStore((s) => s.reviews);
  const wishlist = useShopStore((s) => s.wishlist);
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);
  const pushToast = useShopStore((s) => s.pushToast);

  const [quickOpen, setQuickOpen] = useState(false);

  const activeColor = product.colors[0];
  const primaryImageIndex = activeColor?.imageIndex ?? 0;
  const primaryMedia = product.images[primaryImageIndex] ?? product.images[0];
  const secondaryMedia =
    product.images.find((_, idx) => idx !== primaryImageIndex) ?? product.images[1];

  const isWishlisted = wishlist.includes(product.id);
  const activePrice = product.salePrice ?? product.price;
  const hasSale = typeof product.salePrice === 'number' && product.salePrice < product.price;
  const discountPct =
    hasSale && product.price > 0
      ? Math.round(((product.price - activePrice) / product.price) * 100)
      : 0;

  const productReviewStats = useMemo(() => {
    const approved = reviews.filter((r) => r.productId === product.id && r.status === 'approved');
    if (approved.length === 0) return null;
    const avg = approved.reduce((sum, r) => sum + r.rating, 0) / approved.length;
    return { avg: avg.toFixed(1), count: approved.length };
  }, [reviews, product.id]);

  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);

  const getStockForSize = (size: SizeCode) => {
    const match = product.variants.find(
      (v) => v.color === activeColor?.name && v.size === size
    );
    return match?.stock ?? 0;
  };

  const handleQuickAdd = async (size: SizeCode) => {
    if (previewMode) return;
    const variant = product.variants.find(
      (v) => v.color === activeColor?.name && v.size === size
    );
    if (!variant || variant.stock <= 0) return;
    const ok = await addToCart({
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      slug: product.slug,
      image: primaryMedia?.url ?? '',
      imagePreset: primaryMedia?.preset ?? 'center',
      color: activeColor.name,
      colorHex: activeColor.hex,
      size,
      sku: variant.sku,
      price: activePrice,
      quantity: 1,
      maxStock: variant.stock,
    });
    setQuickOpen(false);
    if (ok) pushToast(`Added ${product.title} (${size}) to bag.`);
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode) return;
    if (!useShopStore.getState().user) {
      pushToast('Please sign in to save items to your wishlist.', 'error');
      return;
    }
    const added = await toggleWishlist(product.id);
    pushToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.', 'olive');
  };

  const targetHref = previewMode ? '#' : `/product/${product.slug}`;

  // Display-only: colour dots under the title
  const visibleColors = product.colors.slice(0, 4);
  const extraColors = product.colors.length - visibleColors.length;

  return (
    <article
      className="group flex flex-col"
      onMouseLeave={() => setQuickOpen(false)}
    >
      {/* Image */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-[#F1F1EC] ring-1 ring-black/[0.04] transition-shadow duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[0_20px_36px_-22px_rgba(23,23,23,0.35)]">
        <Link
          to={targetHref}
          aria-label={product.title}
          className="block h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#343B2E]"
        >
          <BrandImage
            src={primaryMedia?.url}
            fallbackSrc={STUDIO_ASSETS.shirtTrousers}
            alt={primaryMedia?.alt ?? product.title}
            preset={primaryMedia?.preset === 'center' ? 'top' : (primaryMedia?.preset ?? 'top')}
            tone={activeColor?.tone ?? primaryMedia?.tone ?? 'natural'}
            className="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none group-hover:scale-[1.04]"
          />
          {secondaryMedia && (
            <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none group-hover:opacity-100">
              <BrandImage
                src={secondaryMedia.url}
                alt={secondaryMedia.alt}
                preset={secondaryMedia.preset === 'center' ? 'top' : (secondaryMedia.preset ?? 'top')}
                tone={secondaryMedia.tone ?? 'natural'}
              />
            </div>
          )}
        </Link>

        {/* Status pill */}
        {totalStock === 0 ? (
          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] leading-none font-medium text-[#666663] shadow-xs backdrop-blur-sm sm:text-[11px]">
            Out of stock
          </span>
        ) : hasSale ? (
          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#171717] px-2.5 py-1 text-[10px] leading-none font-semibold text-white shadow-xs tabular-nums sm:text-[11px]">
            {discountPct > 0 ? `-${discountPct}%` : 'Reduced'}
          </span>
        ) : product.newArrival ? (
          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#343B2E] px-2.5 py-1 text-[10px] leading-none font-semibold text-white shadow-xs sm:text-[11px]">
            New
          </span>
        ) : null}

        {/* Wishlist */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={isWishlisted}
          className={cn(
            'absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#171717] shadow-xs backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#343B2E]',
            isWishlisted ? 'opacity-100' : 'opacity-95'
          )}
        >
          <Heart
            className={cn('h-4 w-4 transition-colors', isWishlisted && 'fill-[#171717]')}
            strokeWidth={1.8}
          />
        </button>

        {/* Quick size drawer */}
        {totalStock > 0 && !previewMode && quickOpen && (
          <div className="absolute inset-x-2.5 bottom-2.5 z-10 rounded-xl bg-white/98 p-3 shadow-[0_12px_32px_-12px_rgba(23,23,23,0.35)] ring-1 ring-black/[0.05] backdrop-blur-sm mz-animate-fade-in">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#666663]">
              <span className="truncate font-medium text-[#171717]">
                Select size · {activeColor?.name}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setQuickOpen(false);
                }}
                className="rounded px-1 text-[11px] font-medium text-[#666663] transition-colors hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-[#343B2E]"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {product.sizes.map((size) => {
                const stock = getStockForSize(size);
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={stock <= 0}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleQuickAdd(size);
                    }}
                    className={cn(
                      'h-8 rounded-lg text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#343B2E]',
                      stock > 0
                        ? 'border border-[#E3E3DE] text-[#171717] hover:border-[#171717] hover:bg-[#171717] hover:text-white'
                        : 'border border-transparent bg-[#F5F5F2] text-[#B5B5AE] line-through cursor-not-allowed'
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col gap-2 px-0.5 pt-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={targetHref}
              className="line-clamp-1 text-[13.5px] leading-tight font-medium tracking-[-0.005em] text-[#171717] transition-colors hover:text-[#343B2E] sm:text-[15px]"
            >
              {product.title}
            </Link>

            {visibleColors.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5" aria-label="Available colours">
                {visibleColors.map((c) => (
                  <span
                    key={c.name}
                    title={c.name}
                    className="h-3 w-3 rounded-full ring-1 ring-black/15 ring-offset-1 ring-offset-white"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                {extraColors > 0 && (
                  <span className="text-[10px] font-medium text-[#888885] tabular-nums">
                    +{extraColors}
                  </span>
                )}
              </div>
            )}
          </div>

          {productReviewStats && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F6F3EA] px-2 py-1 text-[11px] leading-none text-[#666663] tabular-nums">
              <Star className="h-3 w-3 fill-[#D49A35] text-[#D49A35]" />
              <span className="font-medium text-[#171717]">{productReviewStats.avg}</span>
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            <span
              className={cn(
                'text-[14px] font-semibold sm:text-[15px]',
                hasSale ? 'text-[#343B2E]' : 'text-[#171717]'
              )}
            >
              {formatPrice(activePrice, settings)}
            </span>
            {hasSale && (
              <span className="text-[11.5px] text-[#9A9A96] line-through">
                {formatPrice(product.price, settings)}
              </span>
            )}
          </div>

          {totalStock > 0 && !previewMode && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setQuickOpen((v) => !v);
              }}
              aria-label={`Quick add ${product.title} to bag`}
              aria-expanded={quickOpen}
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#343B2E]',
                quickOpen
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-[#E3E3DE] bg-white text-[#171717] hover:border-[#171717] hover:bg-[#171717] hover:text-white'
              )}
            >
              <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}