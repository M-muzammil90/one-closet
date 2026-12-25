import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Lock, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { ColorSwatch } from '../../components/common/ColorSwatch';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { Seo } from '../../components/common/Seo';
import { formatPrice, getOrderItemPath, getOrderItemVariantLabel } from '../../utils/format';

const cardClass =
  'rounded-2xl border border-[#E7E7E4] bg-white shadow-[0_1px_2px_rgba(23,23,23,0.04),0_8px_24px_-18px_rgba(23,23,23,0.18)]';

const qtyButtonClass =
  'flex h-10 w-10 items-center justify-center text-[#171717] transition-colors hover:bg-[#F5F5F3] disabled:pointer-events-none disabled:opacity-30';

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
    <div className="bg-white">
      <Seo title="Your Cart" description="Review items in your ZEVRANO cart." canonicalPath="/cart" noindex />

      {/* Header */}
      <section className="border-b border-[#EDEDEA] py-7 md:py-10">
        <div className="mz-container flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#171717] md:text-4xl">
              Shopping Bag
              {itemCount > 0 && (
                <span className="ml-3 align-middle font-sans text-sm font-normal tracking-normal text-[#73736E]">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'}
                </span>
              )}
            </h1>
            <p className="mt-2 text-sm text-[#5F5F5B]">
              Review your selected pieces before proceeding to verified checkout.
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-medium text-[#73736E] underline underline-offset-4 hover:text-[#B3261E]"
            >
              Clear bag
            </button>
          )}
        </div>
      </section>

      <section className="py-8 md:py-12">
        <div className="mz-container">
          {!authReady && cart.length === 0 ? (
            <PageLoader variant="panel" delayMs={80} label="Loading Shopping Bag" />
          ) : cart.length === 0 ? (
            <div className={`${cardClass} mx-auto max-w-xl px-6 py-14 text-center`}>
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F5F5F3]">
                <ShoppingBag className="h-7 w-7 text-[#171717]" strokeWidth={1.5} />
              </span>
              <h2 className="mt-5 font-display text-xl font-medium text-[#171717]">
                Your shopping bag is empty
              </h2>
              <p className="mt-2 text-sm text-[#5F5F5B]">
                Add garments from the catalog to begin checkout.
              </p>
              <Link
                to="/shop"
                className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-[#171717] px-8 text-xs font-semibold text-white transition-colors hover:bg-[#343B2E]"
              >
                Continue Shopping
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Items */}
              <div className="lg:col-span-8">
                <ul className="space-y-4">
                  {cart.map((item) => (
                    <li key={item.key} className={`${cardClass} flex gap-4 p-3 sm:gap-6 sm:p-5`}>
                      <Link
                        to={getOrderItemPath(item)}
                        className="h-32 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F5F5F3] sm:h-40 sm:w-32"
                      >
                        <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <Link
                              to={getOrderItemPath(item)}
                              className="text-sm font-semibold text-[#171717] underline-offset-4 hover:underline sm:text-base"
                            >
                              {item.title}
                            </Link>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5F5F5B]">
                              <span className="inline-flex items-center gap-1.5">
                                <ColorSwatch hex={item.colorHex} name={item.color} size="sm" interactive={false} />
                                {item.color}
                              </span>
                              <span>{getOrderItemVariantLabel(item)}</span>
                            </div>
                            <p className="mt-1 break-all font-mono text-[11px] text-[#73736E]">{item.sku}</p>
                          </div>

                          <div className="shrink-0 sm:text-right">
                            <p className="text-sm font-semibold tabular-nums text-[#171717] sm:text-base">
                              {formatPrice(item.price * item.quantity, settings)}
                            </p>
                            {item.quantity > 1 && (
                              <p className="mt-0.5 text-[11px] tabular-nums text-[#73736E]">
                                {formatPrice(item.price, settings)} each
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center overflow-hidden rounded-full border border-[#DEDEDA]">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className={qtyButtonClass}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-8 text-center text-sm font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                              disabled={item.quantity >= item.maxStock}
                              aria-label={`Increase quantity of ${item.title}`}
                              className={qtyButtonClass}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            aria-label={`Remove ${item.title}`}
                            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[#73736E] transition-colors hover:text-[#B3261E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>

                        {item.quantity >= item.maxStock && (
                          <p className="text-[11px] text-[#8A5A12]">Maximum available quantity reached.</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                <Link
                  to="/shop"
                  className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#171717] underline-offset-4 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Continue Shopping
                </Link>
              </div>

              {/* Summary */}
              <aside className={`${cardClass} p-6 lg:sticky lg:top-24 lg:col-span-4`}>
                <h2 className="font-display text-xl font-medium text-[#171717]">Order Summary</h2>

                <dl className="mt-5 space-y-3 border-b border-[#EDEDEA] pb-5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#5F5F5B]">Subtotal</dt>
                    <dd className="font-medium tabular-nums text-[#171717]">
                      {formatPrice(subtotal, settings)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#5F5F5B]">Estimated shipping</dt>
                    <dd className="font-medium tabular-nums text-[#171717]">
                      {shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee, settings)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex items-baseline justify-between gap-4 text-[#171717]">
                  <span className="text-sm font-semibold">Total</span>
                  <span className="text-2xl font-semibold tabular-nums">{formatPrice(total, settings)}</span>
                </div>

                <Link
                  to="/checkout"
                  className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#171717] text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[#343B2E]"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Proceed to Checkout
                </Link>

                <p className="mt-4 rounded-xl bg-[#F7F7F5] px-4 py-3 text-xs leading-5 text-[#5F5F5B]">
                  Discounts and coupon codes can be applied on the checkout page. Cash on Delivery with
                  email OTP verification.
                </p>
              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}