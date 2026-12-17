import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus } from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Product, SizeCode } from '../../types';
import { cn, formatPrice } from '../../utils/format';
import { BrandImage } from '../common/BrandImage';
import { ColorSwatch } from '../common/ColorSwatch';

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

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);

  const activeColor = product.colors[selectedColorIdx] ?? product.colors[0];
  const primaryImageIndex = activeColor?.imageIndex ?? 0;
  const primaryMedia = product.images[primaryImageIndex] ?? product.images[0];
  const secondaryMedia =
    product.images.find((_, idx) => idx !== primaryImageIndex) ?? product.images[1];

  const isWishlisted = wishlist.includes(product.id);
  const activePrice = product.salePrice ?? product.price;
  const hasSale = typeof product.salePrice === 'number' && product.salePrice < product.price;

  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);

  const getStockForSize = (size: SizeCode) => {
    const match = product.variants.find(
      (v) => v.color === activeColor?.name && v.size === size
    );
    return match?.stock ?? 0;
  };

  const handleQuickAdd = (size: SizeCode) => {
    if (previewMode) return;
    const variant = product.variants.find(
      (v) => v.color === activeColor?.name && v.size === size
    );
    if (!variant || variant.stock <= 0) return;
    addToCart({
      productId: product.id,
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
    pushToast(`Added ${product.title} (${size}) to bag.`);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode) return;
    const added = toggleWishlist(product.id);
    pushToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.');
  };

  const targetHref = previewMode ? '#' : `/product/${product.slug}`;

  return (
    <article
      className="group flex flex-col"
      onMouseLeave={() => setQuickOpen(false)}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-[#F5F5F2]">
        <Link to={targetHref} className="block h-full w-full">
          <BrandImage
            src={primaryMedia?.url}
            alt={primaryMedia?.alt ?? product.title}
            preset={primaryMedia?.preset ?? 'center'}
            tone={activeColor?.tone ?? primaryMedia?.tone ?? 'natural'}
            className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
          {secondaryMedia && (
            <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:opacity-100">
              <BrandImage
                src={secondaryMedia.url}
                alt={secondaryMedia.alt}
                preset={secondaryMedia.preset ?? 'center'}
                tone={secondaryMedia.tone ?? 'natural'}
              />
            </div>
          )}
        </Link>

        {/* Quiet minimal top-left status text only when out of stock or marked down */}
        {totalStock === 0 ? (
          <span className="pointer-events-none absolute top-2 left-2 bg-white/95 px-1.5 py-0.5 text-[10px] font-medium text-[#666663] sm:top-3 sm:left-3 sm:px-2 sm:text-[11px]">
            Out of stock
          </span>
        ) : hasSale ? (
          <span className="pointer-events-none absolute top-2 left-2 bg-[#343B2E] px-1.5 py-0.5 text-[10px] font-medium text-white sm:top-3 sm:left-3 sm:px-2 sm:text-[11px]">
            Reduced
          </span>
        ) : null}

        {/* Wishlist button */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={isWishlisted}
          className={cn(
            'absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#171717] transition-all duration-150 hover:bg-white sm:top-2.5 sm:right-2.5 sm:rounded-none',
            isWishlisted ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
          )}
        >
          <Heart
            className={cn('h-4 w-4', isWishlisted && 'fill-[#171717]')}
            strokeWidth={1.75}
          />
        </button>

        {/* Quick add bar */}
        {totalStock > 0 && !previewMode && (
          <div className="absolute inset-x-0 bottom-0 translate-y-2 opacity-0 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100 hidden sm:block">
            {!quickOpen ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setQuickOpen(true);
                }}
                className="flex h-10 w-full items-center justify-center gap-1.5 bg-white/96 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Quick Add
              </button>
            ) : (
              <div className="bg-white/98 px-2.5 py-2.5 border-t border-[#E8E8E5]">
                <p className="mb-1.5 text-center text-[11px] text-[#666663]">
                  Select size · {activeColor?.name}
                </p>
                <div className="grid grid-cols-6 gap-1">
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
                          'h-7 text-[11px] font-medium transition-colors',
                          stock > 0
                            ? 'border border-[#E8E8E5] text-[#171717] hover:border-[#171717] hover:bg-[#171717] hover:text-white'
                            : 'border border-transparent text-[#B5B5AE] line-through cursor-not-allowed'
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
        )}
      </div>

      {/* Product metadata */}
      <div className="flex flex-1 flex-col pt-2.5 sm:pt-3">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={targetHref}
            className="line-clamp-2 text-[13px] leading-snug font-medium text-[#171717] transition-colors hover:text-[#343B2E] sm:text-sm"
          >
            {product.title}
          </Link>
        </div>

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px] tabular-nums sm:text-sm">
          <span className="font-medium text-[#171717]">
            {formatPrice(activePrice, settings)}
          </span>
          {hasSale && (
            <span className="text-xs text-[#777777] line-through">
              {formatPrice(product.price, settings)}
            </span>
          )}
        </div>

        {product.colors.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            {product.colors.map((color, idx) => (
              <ColorSwatch
                key={color.name}
                hex={color.hex}
                name={color.name}
                size="sm"
                selected={idx === selectedColorIdx}
                onClick={() => setSelectedColorIdx(idx)}
              />
            ))}
            <span className="ml-1 truncate text-[11px] text-[#666663]">
              {activeColor?.name}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
