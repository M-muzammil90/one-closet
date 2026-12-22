import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import {
  cn,
  formatPrice,
  getOrderItemPath,
  getOrderItemVariantLabel,
} from '../../utils/format';
import { BrandImage } from '../common/BrandImage';
import { ColorSwatch } from '../common/ColorSwatch';

function getProgressWidthClass(ratio: number): string {
  if (ratio <= 0) return 'w-0';
  if (ratio < 0.15) return 'w-[12%]';
  if (ratio < 0.3) return 'w-1/4';
  if (ratio < 0.45) return 'w-2/5';
  if (ratio < 0.6) return 'w-1/2';
  if (ratio < 0.75) return 'w-2/3';
  if (ratio < 0.9) return 'w-5/6';
  return 'w-full';
}

export function CartDrawer() {
  const open = useShopStore((s) => s.cartDrawerOpen);
  const setOpen = useShopStore((s) => s.setCartDrawerOpen);
  const cart = useShopStore((s) => s.cart);
  const updateCartQuantity = useShopStore((s) => s.updateCartQuantity);
  const removeFromCart = useShopStore((s) => s.removeFromCart);
  const settings = useCmsStore((s) => s.settings);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, setOpen]);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const remaining = Math.max(0, settings.freeShippingThreshold - subtotal);
  const progressRatio =
    settings.freeShippingThreshold > 0
      ? Math.min(1, subtotal / settings.freeShippingThreshold)
      : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 mz-animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white mz-animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E8E8E5] px-5 py-4">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-lg font-medium text-[#171717]">Shopping Bag</h2>
            <span className="text-xs text-[#666663] tabular-nums">({totalCount})</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close shopping bag"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#171717] transition-colors hover:bg-[#F5F5F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {cart.length > 0 && settings.freeShippingThreshold > 0 && (
          <div className="border-b border-[#E8E8E5] bg-[#F5F5F2] px-5 py-3">
            <p className="text-xs text-[#171717]">
              {remaining > 0
                ? `Add ${formatPrice(remaining, settings)} more for complimentary standard shipping.`
                : 'Your bag qualifies for complimentary standard shipping.'}
            </p>
            <div className="mt-2 h-1 w-full bg-[#E8E8E5]">
              <div
                className={cn(
                  'h-full bg-[#343B2E] transition-all duration-300',
                  getProgressWidthClass(progressRatio)
                )}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 mz-scroll">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-8 w-8 text-[#777777]" strokeWidth={1.5} />
              <p className="mt-4 font-display text-base font-medium text-[#171717]">
                Your bag is empty
              </p>
              <p className="mt-1 max-w-[240px] text-xs text-[#666663]">
                Explore ZEVRANO essentials across jersey, shirting, trousers, and fleece.
              </p>
              <Link
                to="/shop"
                onClick={() => setOpen(false)}
                className="mt-6 inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
              >
                Shop All Products
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8E3DC]">
              {cart.map((item) => (
                <li key={item.key} className="flex gap-4 py-4 first:pt-0">
                  <Link
                    to={getOrderItemPath(item)}
                    onClick={() => setOpen(false)}
                    className="h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F6F2EB]"
                  >
                    <BrandImage
                      src={item.image}
                      alt={item.title}
                      preset={item.imagePreset ?? 'center'}
                    />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={getOrderItemPath(item)}
                          onClick={() => setOpen(false)}
                          className="line-clamp-2 text-sm font-medium text-[#171717] hover:underline underline-offset-4"
                        >
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.key)}
                          aria-label={`Remove ${item.title}`}
                          className="shrink-0 p-1 text-[#777777] transition-colors hover:text-[#171717]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#1F1F1F]">
                        <ColorSwatch hex={item.colorHex} name={item.color} size="sm" interactive={false} />
                        <span>{item.color}</span>
                        <span aria-hidden="true">/</span>
                        <span>{getOrderItemVariantLabel(item)}</span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center overflow-hidden rounded-full border border-[#E8E3DC]">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-8 w-8 items-center justify-center text-[#171717] hover:bg-[#F6F2EB]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium text-[#171717] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                          aria-label="Increase quantity"
                          disabled={item.quantity >= item.maxStock}
                          className="flex h-8 w-8 items-center justify-center text-[#171717] hover:bg-[#F6F2EB] disabled:opacity-35"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-sm font-medium text-[#171717] tabular-nums">
                        {formatPrice(item.price * item.quantity, settings)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E8E8E5] bg-white px-5 py-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#666663]">Subtotal</span>
              <span className="font-medium text-[#171717] tabular-nums">
                {formatPrice(subtotal, settings)}
              </span>
            </div>
            <p className="text-[11px] text-[#666663]">
              Shipping calculated at checkout. Cash on Delivery available nationwide.
            </p>
            <div className="grid grid-cols-1 gap-2 pt-1">
              <Link
                to="/checkout"
                onClick={() => setOpen(false)}
                className="flex h-11 items-center justify-center rounded-full bg-[#171717] text-xs font-medium tracking-wide text-white transition-colors hover:bg-[#343B2E]"
              >
                Proceed to Checkout
              </Link>
              <Link
                to="/cart"
                onClick={() => setOpen(false)}
                className="flex h-10 items-center justify-center rounded-full border border-[#E8E8E5] text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
              >
                View Full Bag
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
