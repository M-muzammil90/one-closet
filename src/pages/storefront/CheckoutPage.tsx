import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import {
  formatPrice,
  getOrderItemVariantLabel,
  isFabricOrderItem,
} from '../../utils/format';

const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.'),
  phone: z
    .string()
    .trim()
    .min(10, 'Please enter a valid phone number.')
    .max(18, 'Phone number is too long.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  address: z.string().trim().min(8, 'Please enter your complete street address.'),
  city: z.string().trim().min(2, 'Please enter your city.'),
  notes: z.string().max(300, 'Notes must be 300 characters or fewer.').optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export function CheckoutPage() {
  const navigate = useNavigate();
  const cart = useShopStore((s) => s.cart);
  const demoUser = useShopStore((s) => s.demoUser);
  const placeDemoOrder = useShopStore((s) => s.placeDemoOrder);
  const pushToast = useShopStore((s) => s.pushToast);

  const products = useCatalogStore((s) => s.products);
  const coupons = useCatalogStore((s) => s.coupons);
  const decrementVariantStock = useCatalogStore((s) => s.decrementVariantStock);
  const incrementCouponUsage = useCatalogStore((s) => s.incrementCouponUsage);
  const settings = useCmsStore((s) => s.settings);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [stockError, setStockError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: demoUser?.name ?? '',
      phone: demoUser?.phone ?? '',
      email: demoUser?.email ?? '',
      address: demoUser?.address ?? '',
      city: demoUser?.city ?? '',
      notes: '',
    },
  });

  if (cart.length === 0) {
    return (
      <div className="mz-container py-20 text-center">
        <h1 className="font-display text-2xl font-medium text-[#171717]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#666663]">
          Add at least one item before entering checkout.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-10 items-center bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          Shop All Products
        </Link>
      </div>
    );
  }

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const appliedCoupon = appliedCouponCode
    ? coupons.find((c) => c.code === appliedCouponCode && c.active)
    : undefined;

  const discount = appliedCoupon
    ? appliedCoupon.discountType === 'percentage'
      ? Math.round((subtotal * appliedCoupon.value) / 100)
      : Math.min(subtotal, appliedCoupon.value)
    : 0;

  const afterDiscount = Math.max(0, subtotal - discount);
  const shippingFee =
    afterDiscount >= settings.freeShippingThreshold ? 0 : settings.flatShippingFee;
  const total = afterDiscount + shippingFee;

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = coupons.find((c) => c.code === code);
    if (!found || !found.active) {
      setCouponFeedback({ ok: false, text: 'Coupon code not found or currently inactive.' });
      setAppliedCouponCode(null);
      return;
    }
    if (found.expiresAt && new Date(found.expiresAt) < new Date()) {
      setCouponFeedback({ ok: false, text: 'This coupon code has expired.' });
      setAppliedCouponCode(null);
      return;
    }
    if (found.usageLimit > 0 && found.usageCount >= found.usageLimit) {
      setCouponFeedback({ ok: false, text: 'This coupon has reached its usage limit.' });
      setAppliedCouponCode(null);
      return;
    }
    if (subtotal < found.minOrder) {
      setCouponFeedback({
        ok: false,
        text: `Minimum order of ${formatPrice(found.minOrder, settings)} required for ${found.code}.`,
      });
      setAppliedCouponCode(null);
      return;
    }
    setAppliedCouponCode(found.code);
    setCouponFeedback({ ok: true, text: `Applied ${found.code}.` });
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode(null);
    setCouponInput('');
    setCouponFeedback(null);
  };

  const onSubmit = (values: CheckoutFormValues) => {
    setStockError(null);
    if (!settings.codEnabled) {
      setStockError('Cash on Delivery is currently disabled in Admin Website Settings.');
      return;
    }

    for (const item of cart) {
      if (isFabricOrderItem(item)) continue;
      const product = products.find((p) => p.id === item.productId && p.status === 'active');
      const variant = product?.variants.find(
        (v) => v.color === item.color && v.size === item.size
      );
      if (!product || !variant || variant.stock < item.quantity) {
        setStockError(
          `"${item.title}" (${item.color} / ${item.size}) only has ${variant?.stock ?? 0} unit(s) available.`
        );
        return;
      }
    }

    for (const item of cart) {
      if (!isFabricOrderItem(item)) {
        decrementVariantStock(item.productId, item.color, item.size, item.quantity);
      }
    }
    if (appliedCoupon) {
      incrementCouponUsage(appliedCoupon.code);
    }
    const order = placeDemoOrder({
      customerName: values.customerName,
      phone: values.phone,
      email: values.email,
      address: values.address,
      city: values.city,
      notes: values.notes,
      items: cart.map(({ key: _k, maxStock: _m, ...rest }) => rest),
      subtotal,
      discount,
      couponCode: appliedCoupon?.code,
      shippingFee,
      total,
    });
    pushToast(`Local demo order ${order.orderNumber} created.`, 'olive');
    navigate(`/order-confirmation/${order.id}`);
  };

  return (
    <div className="bg-white">
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8">
        <div className="mz-container">
          <h1 className="font-display text-3xl font-medium text-[#171717]">Checkout</h1>
          <p className="mt-1 text-sm text-[#444441]">
            Frontend demonstration checkout — orders are stored locally in your browser and are not
            sent to a server or courier.
          </p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container">
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12"
          >
            {/* Left: Delivery & Payment */}
            <div className="space-y-8 lg:col-span-7">
              <div className="border border-[#E8E8E5] bg-[#F5F5F2]/50 px-4 py-3 text-xs leading-relaxed text-[#343B2E]">
                Local prototype mode: submitting this form generates a sample order inside
                localStorage so you can test order confirmation, tracking, customer history, and
                Admin order management. No real charge or shipment occurs.
              </div>

              <div>
                <h2 className="font-display text-lg font-medium text-[#171717]">
                  Contact &amp; Delivery Details
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="customerName" className="mb-1.5 block text-xs font-medium text-[#171717]">
                      Full Name
                    </label>
                    <input
                      id="customerName"
                      type="text"
                      placeholder="e.g. Zainab Tariq"
                      className="mz-input"
                      {...register('customerName')}
                    />
                    {errors.customerName && (
                      <p className="mt-1 text-xs text-[#8B2E2E]">{errors.customerName.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="phone" className="mb-1.5 block text-xs font-medium text-[#171717]">
                      Phone Number
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      placeholder="03001234567"
                      className="mz-input"
                      {...register('phone')}
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs text-[#8B2E2E]">{errors.phone.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[#171717]">
                      Email Address
                    </label>
                    <input
                      id="email"
                      type="email"
                      placeholder="name@example.com"
                      className="mz-input"
                      {...register('email')}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-[#8B2E2E]">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="address" className="mb-1.5 block text-xs font-medium text-[#171717]">
                      Delivery Address
                    </label>
                    <input
                      id="address"
                      type="text"
                      placeholder="House / Apartment, Street, Area"
                      className="mz-input"
                      {...register('address')}
                    />
                    {errors.address && (
                      <p className="mt-1 text-xs text-[#8B2E2E]">{errors.address.message}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="city" className="mb-1.5 block text-xs font-medium text-[#171717]">
                      City
                    </label>
                    <input
                      id="city"
                      type="text"
                      placeholder="e.g. Lahore, Karachi, Islamabad"
                      className="mz-input"
                      {...register('city')}
                    />
                    {errors.city && (
                      <p className="mt-1 text-xs text-[#8B2E2E]">{errors.city.message}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="notes" className="mb-1.5 block text-xs font-medium text-[#171717]">
                      Delivery Note (optional)
                    </label>
                    <textarea
                      id="notes"
                      rows={2}
                      placeholder="Preferred drop-off note"
                      className="mz-input resize-none"
                      {...register('notes')}
                    />
                  </div>
                </div>
              </div>

              {/* Payment method */}
              <div className="border-t border-[#E8E8E5] pt-6">
                <h2 className="font-display text-lg font-medium text-[#171717]">Payment Method</h2>
                {settings.codEnabled ? (
                  <div className="mt-3 border border-[#171717] bg-[#F5F5F2]/50 p-4">
                    <div className="flex items-start gap-3">
                      <input
                        id="payment-cod"
                        type="radio"
                        checked
                        readOnly
                        className="mt-1 h-4 w-4 accent-[#171717]"
                      />
                      <label htmlFor="payment-cod" className="flex-1 cursor-pointer">
                        <span className="block text-sm font-medium text-[#171717]">
                          Cash on Delivery (COD)
                        </span>
                        <span className="mt-0.5 block text-xs text-[#666663]">
                          Pay in cash when your parcel arrives. No online payment gateway is
                          connected in this frontend prototype.
                        </span>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 border border-[#E6C7C7] bg-[#FDF5F5] p-4 text-xs text-[#8B2E2E]">
                    Cash on Delivery is currently disabled in Admin Website Settings. Enable COD in
                    Admin &rarr; Settings to submit demo orders.
                  </div>
                )}
              </div>
            </div>

            {/* Right: Summary */}
            <aside className="border border-[#E8E8E5] bg-[#F5F5F2]/60 p-6 lg:col-span-5 lg:sticky lg:top-24">
              <h2 className="font-display text-lg font-medium text-[#171717]">Order Summary</h2>

              <ul className="mt-4 divide-y divide-[#E8E8E5] max-h-72 overflow-y-auto mz-scroll pr-1">
                {cart.map((item) => (
                  <li key={item.key} className="flex gap-3 py-3 first:pt-0">
                    <div className="h-18 w-14 shrink-0 overflow-hidden bg-[#ECECE7]">
                      <BrandImage
                        src={item.image}
                        alt={item.title}
                        preset={item.imagePreset ?? 'center'}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[#171717]">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#666663]">
                        {item.color} / {getOrderItemVariantLabel(item)} × {item.quantity}
                      </p>
                    </div>
                    <p className="shrink-0 text-xs font-medium text-[#171717] tabular-nums">
                      {formatPrice(item.price * item.quantity, settings)}
                    </p>
                  </li>
                ))}
              </ul>

              {/* Coupon */}
              <div className="mt-4 border-t border-[#E8E8E5] pt-4">
                <label htmlFor="coupon-code" className="block text-xs font-medium text-[#171717]">
                  Discount Code (optional)
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="coupon-code"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Try WELCOME10"
                    className="mz-input flex-1 uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="h-10 shrink-0 border border-[#171717] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white"
                  >
                    Apply
                  </button>
                  {appliedCouponCode && (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="h-10 shrink-0 border border-[#E8E8E5] bg-white px-3 text-xs text-[#666663] transition-colors hover:border-[#171717] hover:text-[#171717]"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {couponFeedback && (
                  <p
                    className={`mt-1.5 text-xs ${
                      couponFeedback.ok ? 'text-[#343B2E]' : 'text-[#8B2E2E]'
                    }`}
                  >
                    {couponFeedback.text}
                  </p>
                )}
              </div>

              <dl className="mt-4 space-y-2 border-y border-[#E8E8E5] py-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#666663]">Subtotal</dt>
                  <dd className="text-[#171717] tabular-nums">
                    {formatPrice(subtotal, settings)}
                  </dd>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#343B2E]">
                    <dt>Discount ({appliedCoupon?.code})</dt>
                    <dd className="tabular-nums">− {formatPrice(discount, settings)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#666663]">Shipping</dt>
                  <dd className="text-[#171717] tabular-nums">
                    {shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee, settings)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex justify-between text-base font-medium text-[#171717]">
                <span>Total (COD)</span>
                <span className="tabular-nums">{formatPrice(total, settings)}</span>
              </div>

              {stockError && (
                <div className="mt-4 border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">
                  {stockError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !settings.codEnabled}
                className="mt-6 h-12 w-full bg-[#171717] text-xs font-medium tracking-wide text-white transition-colors hover:bg-[#343B2E] disabled:opacity-50"
              >
                Place Demo Order
              </button>
            </aside>
          </form>
        </div>
      </section>
    </div>
  );
}
