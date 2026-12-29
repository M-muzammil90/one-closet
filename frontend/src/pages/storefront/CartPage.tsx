import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { Seo } from '../../components/common/Seo';
import { formatPrice, getOrderItemPath, getOrderItemVariantLabel } from '../../utils/format';

const qtyButton =
  'flex h-10 w-10 items-center justify-center rounded-full text-[#171717] hover:bg-[#F4F4F4] disabled:pointer-events-none disabled:opacity-30';
const checkoutButton =
  'flex h-14 items-center justify-center rounded-full bg-[#171717] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#3A3A3A]';

export function CartPage() {
  const cart = useShopStore((s) => s.cart);
  const authReady = useShopStore((s) => s.authReady);
  const updateCartQuantity = useShopStore((s) => s.updateCartQuantity);
  const removeFromCart = useShopStore((s) => s.removeFromCart);
  const clearCart = useShopStore((s) => s.clearCart);
  const settings = useCmsStore((s) => s.settings);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= settings.freeShippingThreshold ? 0 : settings.flatShippingFee;
  const total = subtotal + shippingFee;

  return (
    <div className="bg-white pb-24 lg:pb-0">
      <Seo title="Your Cart" description="Review items in your ZAVRENO cart." canonicalPath="/cart" noindex />

      <div className="mz-container max-w-6xl py-8 md:py-12">
        <h1 className="text-center font-display text-3xl font-medium tracking-[-0.03em] text-[#171717] md:text-[44px]">
          Shopping Bag
        </h1>
        {itemCount > 0 && (
          <p className="mt-2 text-center text-sm text-[#777777]">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </p>
        )}

        {!authReady && cart.length === 0 ? (
          <div className="mt-8">
            <PageLoader variant="panel" delayMs={80} label="Loading Shopping Bag" />
          </div>
        ) : cart.length === 0 ? (
          <div className="py-16 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-[#171717]" strokeWidth={1} />
            <h2 className="mt-5 font-display text-xl font-medium text-[#171717]">Your bag is empty</h2>
            <p className="mt-2 text-sm text-[#666666]">Find something you like and add it here.</p>
            <Link to="/shop" className={`${checkoutButton} mx-auto mt-7 w-fit`}>Start shopping</Link>
          </div>
        ) : (
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
            {/* Items */}
            <div>
              <ul className="divide-y divide-[#EEEEEE] border-y border-[#EEEEEE]">
                {cart.map((item) => (
                  <li key={item.key} className="flex gap-4 py-5 sm:gap-6">
                    <Link
                      to={getOrderItemPath(item)}
                      className="relative h-32 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F4F4F4] sm:h-40 sm:w-32"
                    >
                      <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
                        <div className="min-w-0">
                          <Link to={getOrderItemPath(item)} className="text-sm font-semibold text-[#171717] underline-offset-4 hover:underline sm:text-base">
                            {item.title}
                          </Link>
                          <p className="mt-1 text-sm text-[#777777]">
                            {[item.color, getOrderItemVariantLabel(item)].filter(Boolean).join(', ')}
                          </p>
                        </div>
                        <div className="shrink-0 sm:text-right">
                          <p className="text-sm font-semibold tabular-nums text-[#171717] sm:text-base">
                            {formatPrice(item.price * item.quantity, settings)}
                          </p>
                          {item.quantity > 1 && (
                            <p className="text-xs tabular-nums text-[#999999]">{formatPrice(item.price, settings)} each</p>
                          )}
                        </div>
                      </div>

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <div className="inline-flex items-center rounded-full border border-[#E2E2E2]">
                          <button type="button" onClick={() => updateCartQuantity(item.key, item.quantity - 1)} aria-label={`Decrease quantity of ${item.title}`} className={qtyButton}>
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
                          <button type="button" onClick={() => updateCartQuantity(item.key, item.quantity + 1)} disabled={item.quantity >= item.maxStock} aria-label={`Increase quantity of ${item.title}`} className={qtyButton}>
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <button type="button" onClick={() => removeFromCart(item.key)} aria-label={`Remove ${item.title}`} className="flex h-10 w-10 items-center justify-center rounded-full text-[#888888] hover:bg-[#FDF2F2] hover:text-[#B3261E]">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {item.quantity >= item.maxStock && (
                        <p className="mt-2 text-xs text-[#8A5A12]">No more in stock.</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex justify-between gap-4 text-sm font-medium">
                <Link to="/shop" className="text-[#171717] underline underline-offset-4">Continue shopping</Link>
                <button type="button" onClick={clearCart} className="text-[#888888] underline underline-offset-4 hover:text-[#B3261E]">Clear bag</button>
              </div>
            </div>

            {/* Summary */}
            <aside className="rounded-3xl bg-[#F6F6F5] p-6 sm:p-8 lg:sticky lg:top-24">
              <h2 className="font-display text-xl font-medium text-[#171717]">Order summary</h2>
              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#666666]">Subtotal</dt>
                  <dd className="font-medium tabular-nums">{formatPrice(subtotal, settings)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#666666]">Delivery</dt>
                  <dd className="font-medium tabular-nums">{shippingFee === 0 ? 'Free' : formatPrice(shippingFee, settings)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-[#DDDDDD] pt-4">
                  <dt className="text-base font-semibold">Total</dt>
                  <dd className="text-2xl font-semibold tabular-nums">{formatPrice(total, settings)}</dd>
                </div>
              </dl>
              <Link to="/checkout" className={`${checkoutButton} mt-6 w-full`}>Checkout</Link>
              <p className="mt-4 text-center text-xs leading-5 text-[#777777]">
                Cash on Delivery. Add coupon codes at checkout.
              </p>
            </aside>
          </div>
        )}
      </div>

      {/* Mobile checkout bar */}
      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-[#EEEEEE] bg-white px-4 py-3 lg:hidden">
          <div>
            <p className="text-xs text-[#777777]">Total</p>
            <p className="text-lg font-semibold tabular-nums">{formatPrice(total, settings)}</p>
          </div>
          <Link to="/checkout" className={`${checkoutButton} h-12`}>Checkout</Link>
        </div>
      )}
    </div>
  );
}