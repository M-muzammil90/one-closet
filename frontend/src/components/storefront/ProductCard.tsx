import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, X } from 'lucide-react';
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

export function ProductCard({ product, previewMode = false }: ProductCardProps) {
  const settings = useCmsStore((s) => s.settings);
  const wishlist = useShopStore((s) => s.wishlist);
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);
  const pushToast = useShopStore((s) => s.pushToast);

  const [quickOpen, setQuickOpen] = useState(false);
  const [addingSize, setAddingSize] = useState<SizeCode | null>(null);

  const activeColor = product.colors[0];
  const primaryImageIndex = activeColor?.imageIndex ?? 0;
  const primaryMedia = product.images[primaryImageIndex] ?? product.images[0];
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
      : typeof product.salePrice === 'number' &&
        product.salePrice < product.price;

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

  const activeColorStock = product.variants
    .filter((variant) => variant.color === activeColor?.name)
    .reduce((sum, variant) => sum + variant.stock, 0);

  const isSoldOut = totalStock <= 0;
  const canQuickAdd = activeColorStock > 0 && !previewMode;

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
    pushToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.', 'olive');
  };

  const targetHref = previewMode ? '#' : `/product/${product.slug}`;
  const badge = isSoldOut ? 'Sold out' : hasSale ? `-${discountPct}%` : product.newArrival ? 'New' : null;

  return (
    <article
      className="group relative flex min-w-0 flex-col"
      onMouseLeave={() => setQuickOpen(false)}
    >
      {/* Image */}
      <div className="relative isolate aspect-[3/4] overflow-hidden rounded-lg bg-[#F5F5F5]">
        <Link
          to={targetHref}
          aria-label={`View ${product.title}`}
          className="absolute inset-0 block"
        >
          <BrandImage
            src={primaryMedia?.url}
            fallbackSrc={STUDIO_ASSETS.shirtTrousers}
            alt={primaryMedia?.alt ?? product.title}
            preset={primaryMedia?.preset === 'center' ? 'top' : primaryMedia?.preset ?? 'top'}
            tone={activeColor?.tone ?? primaryMedia?.tone ?? 'natural'}
            className="transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />

          {secondaryMedia && (
            <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
              <BrandImage
                src={secondaryMedia.url}
                alt={secondaryMedia.alt}
                preset={secondaryMedia.preset === 'center' ? 'top' : secondaryMedia.preset ?? 'top'}
                tone={secondaryMedia.tone ?? 'natural'}
              />
            </div>
          )}
        </Link>

        {badge && (
          <span
            className={cn(
              'absolute left-2.5 top-2.5 z-[2] rounded px-2 py-1 text-[11px] font-medium',
              hasSale && !isSoldOut ? 'bg-[#B3261E] text-white' : 'bg-white text-[#171717]'
            )}
          >
            {badge}
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlist}
          disabled={previewMode}
          aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={isWishlisted}
          className="absolute right-2.5 top-2.5 z-[3] flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#171717] transition-transform duration-200 hover:scale-110 disabled:cursor-default"
        >
          <Heart size={17} strokeWidth={1.5} className={cn(isWishlisted && 'fill-[#171717]')} />
        </button>

        {canQuickAdd && !quickOpen && (
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            aria-label={`Select size and add ${product.title} to bag`}
            className="absolute inset-x-2.5 bottom-2.5 z-[3] h-10 rounded-md bg-white text-[13px] font-medium text-[#171717] transition-all duration-300 hover:bg-[#171717] hover:text-white sm:translate-y-2 sm:opacity-0 sm:focus-visible:translate-y-0 sm:focus-visible:opacity-100 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
          >
            Quick add
          </button>
        )}

        {canQuickAdd && quickOpen && (
          <div className="absolute inset-x-2.5 bottom-2.5 z-[4] rounded-md bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-[#171717]">Select size</p>
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                aria-label="Close size selector"
                className="flex h-6 w-6 items-center justify-center text-[#666666] hover:text-[#171717]"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {product.sizes.map((size) => {
                const stock = findVariant(size)?.stock ?? 0;

                return (
                  <button
                    key={size}
                    type="button"
                    disabled={stock <= 0 || addingSize !== null}
                    onClick={() => handleQuickAdd(size)}
                    className={cn(
                      'h-9 min-w-9 flex-1 rounded border px-2 text-xs font-medium transition-colors',
                      stock > 0
                        ? 'border-[#E0E0E0] text-[#171717] hover:border-[#171717] hover:bg-[#171717] hover:text-white'
                        : 'border-[#EEEEEE] text-[#BBBBBB] line-through',
                      addingSize === size && 'border-[#171717] bg-[#171717] text-white'
                    )}
                  >
                    {addingSize === size ? '...' : size}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="pt-3">
        <Link
          to={targetHref}
          className="line-clamp-1 text-sm text-[#171717] underline-offset-4 hover:underline"
        >
          {product.title}
        </Link>

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className={cn('text-sm font-semibold', hasSale ? 'text-[#B3261E]' : 'text-[#171717]')}>
            {formatPrice(activePrice, settings)}
          </span>
          {hasSale && (
            <span className="text-xs text-[#999999] line-through">
              {formatPrice(product.price, settings)}
            </span>
          )}
        </div>

        {product.colors.length > 1 && (
          <div className="mt-2.5 flex items-center gap-1.5">
            {product.colors.slice(0, 5).map((color, index) => (
              <span
                key={`${color.name}-${index}`}
                title={color.name}
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: color.hex }}
              />
            ))}
            {product.colors.length > 5 && (
              <span className="text-xs text-[#666666]">+{product.colors.length - 5}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}