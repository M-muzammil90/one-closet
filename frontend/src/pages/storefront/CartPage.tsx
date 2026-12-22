import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { ColorSwatch } from '../../components/common/ColorSwatch';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { Seo } from '../../components/common/Seo';
import {
  formatPrice,
  getOrderItemPath,
  getOrderItemVariantLabel,
} from '../../utils/format';

export function CartPage() {
  const cart = useShopStore((s) => s.cart);
  const authReady = useShopStore((s) => s.authReady);
  const updateCartQuantity = useShopStore((s) => s.updateCartQuantity);
  const removeFromCart = useShopStore((s) => s.removeFromCart);
  const clearCart = useShopStore((s) => s.clearCart);
  const settings = useCmsStore((s) => s.settings);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= settings.freeShippingThreshold ? 0 : settings.flatShippingFee;
  const total = subtotal + shippingFee;

  return (
    <div className="bg-white">
      <Seo title="Your Cart" description="Review items in your ZEVRANO cart." canonicalPath="/cart" noindex />
      <section className="border-b border-[#E8E3DC] bg-[#F6F2EB]/60 py-8 md:py-10">
        <div className="mz-container flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#171717]">Shopping Bag</h1>
            <p className="mt-1 text-sm text-[#1F1F1F]">
              Review your selected pieces before proceeding to verified checkout.
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-medium text-[#77736D] underline underline-offset-4 hover:text-[#171717]"
            >
              Clear bag
            </button>
          )}
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container">
          {!authReady && cart.length === 0 ? (
            <PageLoader variant="panel" delayMs={80} label="Loading Shopping Bag" />
          ) : cart.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-[#F6F2EB]/40 py-16 text-center px-4">
              <ShoppingBag className="mx-auto h-8 w-8 text-[#777777]" strokeWidth={1.5} />
              <h2 className="mt-4 font-display text-lg font-medium text-[#171717]">
                Your shopping bag is empty
              </h2>
              <p className="mt-1.5 text-sm text-[#1F1F1F]">
                Add garments from the catalog to begin checkout.
              </p>
              <Link
                to="/shop"
                className="mt-6 inline-flex h-10 items-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#8C7258]"
              >
                Continue Shopping
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <div className="divide-y divide-[#E8E3DC] rounded-2xl border border-[#E8E3DC] bg-white px-4 sm:px-6">
                  {cart.map((item) => (
                    <div key={item.key} className="flex gap-4 py-5 sm:gap-6">
                      <Link
                        to={getOrderItemPath(item)}
                        className="h-32 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F6F2EB] sm:h-36 sm:w-28"
                      >
                        <BrandImage
                          src={item.image}
                          alt={item.title}
                          preset={item.imagePreset ?? 'center'}
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <Link
                              to={getOrderItemPath(item)}
                              className="text-sm font-medium text-[#171717] hover:underline underline-offset-4 sm:text-base"
                            >
                              {item.title}
                            </Link>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#1F1F1F]">
                              <ColorSwatch
                                hex={item.colorHex}
                                name={item.color}
                                size="sm"
                                interactive={false}
                              />
                              <span>{item.color}</span>
                              <span>/</span>
                              <span>{getOrderItemVariantLabel(item)}</span>
                              <span>/</span>
                              <span className="font-mono text-[11px]">{item.sku}</span>
                            </div>
                          </div>
                          <p className="text-sm font-medium text-[#171717] tabular-nums shrink-0">
                            {formatPrice(item.price * item.quantity, settings)}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <div className="inline-flex items-center overflow-hidden rounded-full border border-[#E8E3DC]">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="flex h-9 w-9 items-center justify-center hover:bg-[#F6F2EB]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-9 text-center text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                              disabled={item.quantity >= item.maxStock}
                              aria-label="Increase quantity"
                              className="flex h-9 w-9 items-center justify-center hover:bg-[#F6F2EB] disabled:opacity-35"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            className="inline-flex items-center gap-1.5 text-xs text-[#77736D] hover:text-[#171717]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <aside className="rounded-2xl border border-[#E8E3DC] bg-[#F6F2EB]/60 p-6 lg:col-span-4 lg:sticky lg:top-24">
                <h2 className="font-display text-lg font-medium text-[#171717]">Order Summary</h2>
                <dl className="mt-4 space-y-2.5 border-b border-[#E8E3DC] pb-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#1F1F1F]">Subtotal</dt>
                    <dd className="font-medium text-[#171717] tabular-nums">
                      {formatPrice(subtotal, settings)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#1F1F1F]">Estimated shipping</dt>
                    <dd className="text-[#171717] tabular-nums">
                      {shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee, settings)}
                    </dd>
                  </div>
                </dl>
                <div className="mt-4 flex justify-between text-base font-medium text-[#171717]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(total, settings)}</span>
                </div>
                <Link
                  to="/checkout"
                  className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#171717] text-xs font-medium tracking-wide text-white transition-colors hover:bg-[#8C7258]"
                >
                  Proceed to Checkout
                </Link>
                <Link
                  to="/shop"
                  className="mt-2.5 flex h-10 w-full items-center justify-center rounded-full border border-[#E8E3DC] bg-white text-xs font-medium text-[#171717] hover:border-[#171717]"
                >
                  Continue Shopping
                </Link>
                <p className="mt-4 text-[11px] leading-relaxed text-[#1F1F1F]">
                  Discounts and coupon codes can be applied on the checkout page. Cash on Delivery
                  with email OTP verification.
                </p>
              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}


