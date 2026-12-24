import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, X } from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Product, SizeCode } from '../../types';
import { cn, formatPrice } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';

interface ProductCardProps {
  product: Product;
  previewMode?: boolean;
}

const EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

export function ProductCard({
  product,
  previewMode = false,
}: ProductCardProps) {
  const settings = useCmsStore((s) => s.settings);
  const wishlist = useShopStore((s) => s.wishlist);
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);
  const pushToast = useShopStore((s) => s.pushToast);

  const [quickOpen, setQuickOpen] = useState(false);
  const [addingSize, setAddingSize] = useState<SizeCode | null>(null);

  const activeColor = product.colors[0];
  const primaryImageIndex = activeColor?.imageIndex ?? 0;
  const primaryMedia =
    product.images[primaryImageIndex] ?? product.images[0];

  const secondaryMedia = product.images.find(
    (_, index) => index !== primaryImageIndex
  );

  const isWishlisted = wishlist.includes(product.id);
  const activePrice =
    typeof product.effectivePrice === 'number' && product.effectivePrice >= 0
      ? product.effectivePrice
      : (product.salePrice ?? product.price);
  const hasSale =
    typeof product.isOnSale === 'boolean'
      ? product.isOnSale && activePrice < product.price
      : typeof product.salePrice === 'number' && product.salePrice < product.price;

  const discountPct =
    typeof product.discountPercent === 'number' && product.discountPercent > 0
      ? Math.round(product.discountPercent)
      : hasSale && product.price > 0
        ? Math.round(((product.price - activePrice) / product.price) * 100)
        : 0;

  const totalStock = product.variants.reduce(
    (sum, variant) => sum + variant.stock,
    0
  );

  const findVariant = (size: SizeCode) =>
    product.variants.find(
      (item) => item.color === activeColor?.name && item.size === size
    );

  const handleQuickAdd = async (size: SizeCode) => {
    if (previewMode || !activeColor) return;

    const variant = findVariant(size);

    if (!variant || variant.stock <= 0) return;

    setAddingSize(size);

    try {
      const success = await addToCart({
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

      if (success) {
        pushToast(`Added ${product.title} (${size}) to bag.`);
        setQuickOpen(false);
      }
    } finally {
      setAddingSize(null);
    }
  };

  const handleWishlist = async () => {
    if (previewMode) return;

    if (!useShopStore.getState().user) {
      pushToast('Please sign in to save items to your wishlist.', 'error');
      return;
    }

    const added = await toggleWishlist(product.id);

    pushToast(
      added ? 'Saved to wishlist.' : 'Removed from wishlist.',
      'olive'
    );
  };

  const targetHref = previewMode ? '#' : `/product/${product.slug}`;

  const badge =
    totalStock <= 0
      ? 'Sold out'
      : hasSale
        ? `Save ${discountPct}%`
        : product.newArrival
          ? 'New arrival'
          : null;

  return (
    <article
      className={cn(
        'group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E8E3DC] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_16px_32px_-16px_rgba(0,0,0,0.22)]',
        EASE
      )}
      onMouseLeave={() => setQuickOpen(false)}
    >
      {/* IMAGE */}
      <div className="relative aspect-[4/5] overflow-hidden bg-[#F3EFE8]">
        <Link
          to={targetHref}
          aria-label={`View ${product.title}`}
          className="absolute inset-0 block overflow-hidden"
        >
          <BrandImage
            src={primaryMedia?.url}
            fallbackSrc={STUDIO_ASSETS.shirtTrousers}
            alt={primaryMedia?.alt ?? product.title}
            preset={
              primaryMedia?.preset === 'center'
                ? 'top'
                : primaryMedia?.preset ?? 'top'
            }
            tone={activeColor?.tone ?? primaryMedia?.tone ?? 'natural'}
            className={cn(
              'transition-transform duration-[1200ms] group-hover:scale-[1.04]',
              EASE
            )}
          />

          {secondaryMedia && (
            <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100">
              <BrandImage
                src={secondaryMedia.url}
                alt={secondaryMedia.alt}
                preset={
                  secondaryMedia.preset === 'center'
                    ? 'top'
                    : secondaryMedia.preset ?? 'top'
                }
                tone={secondaryMedia.tone ?? 'natural'}
              />
            </div>
          )}
        </Link>

        {badge && (
          <span className="pointer-events-none absolute left-2 top-2 z-[2] rounded-md bg-white/95 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#2A251F] sm:left-3 sm:top-3">
            {badge}
          </span>
        )}

        {/* SIZE PANEL */}
        {totalStock > 0 && !previewMode && (
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 z-[4] transition-all duration-500',
              EASE,
              quickOpen
                ? 'visible translate-y-0 opacity-100'
                : 'invisible translate-y-full opacity-0'
            )}
          >
            <div className="bg-[#FFFDF9]/95 p-3 backdrop-blur-sm sm:p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#77736D]">
                  Select size
                  {activeColor ? ` · ${activeColor.name}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => setQuickOpen(false)}
                  aria-label="Close size selector"
                  className="flex h-7 w-7 items-center justify-center text-[#77736D] hover:text-[#171717]"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex flex-wrap justify-center gap-1.5">
                {product.sizes.map((size) => {
                  const stock = findVariant(size)?.stock ?? 0;
                  const isAdding = addingSize === size;

                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={stock <= 0 || addingSize !== null}
                      onClick={() => handleQuickAdd(size)}
                      className={cn(
                        'flex h-9 min-w-9 items-center justify-center border px-2 text-[10px] font-medium transition-colors duration-300',
                        stock > 0
                          ? 'border-[#DAD5CC] text-[#171717] hover:border-[#171717] hover:bg-[#171717] hover:text-white'
                          : 'border-transparent bg-[#F3EFE8] text-[#B8B3AC] line-through',
                        isAdding && 'bg-[#171717] text-white'
                      )}
                    >
                      {isAdding ? '...' : size}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* INFORMATION */}
      <div className="flex items-center justify-between gap-2 p-3 sm:p-4">
        <div className="min-w-0">
          <Link
            to={targetHref}
            className="block truncate text-[13px] font-medium text-[#171717] transition-colors duration-300 hover:text-[#8C7258] sm:text-[15px]"
          >
            {product.title}
          </Link>

          <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-[13px] font-semibold tabular-nums text-[#171717] sm:text-[15px]">
              {formatPrice(activePrice, settings)}
            </span>
            {hasSale && (
              <span className="text-[11px] tabular-nums text-[#A6A098] line-through">
                {formatPrice(product.price, settings)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={
              isWishlisted
                ? `Remove ${product.title} from wishlist`
                : `Save ${product.title} to wishlist`
            }
            aria-pressed={isWishlisted}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#171717] transition-colors hover:bg-[#F3EFE8] sm:h-9 sm:w-9"
          >
            <Heart
              size={16}
              strokeWidth={1.6}
              className={cn(isWishlisted && 'fill-[#171717]')}
            />
          </button>

          <button
            type="button"
            disabled={totalStock <= 0 || previewMode}
            onClick={() => setQuickOpen((current) => !current)}
            aria-label={`Select size and add ${product.title} to bag`}
            aria-expanded={quickOpen}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#171717] text-white transition-colors hover:bg-[#51483F] disabled:pointer-events-none disabled:bg-[#D9D5CE] sm:h-9 sm:w-9"
          >
            <ShoppingBag size={15} strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </article>
  );
}