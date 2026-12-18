import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { formatPrice, getOrderItemVariantLabel } from '../../utils/format';
import { createCheckoutIntent, sendCheckoutOtp, verifyCheckoutOtp } from '../../services/order.service';
import { validateCoupon } from '../../services/catalog.service';
import { getErrorMessage } from '../../services/api';
import { Seo } from '../../components/common/Seo';

const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.'),
  phone: z.string().trim().min(10, 'Please enter a valid phone number.').max(18, 'Phone number is too long.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  address: z.string().trim().min(8, 'Please enter your complete street address.'),
  city: z.string().trim().min(2, 'Please enter your city.'),
  notes: z.string().max(300, 'Notes must be 300 characters or fewer.').optional(),
});
type CheckoutFormValues = z.infer<typeof checkoutSchema>;

type Intent = { intentId: string; checkoutToken: string; email: string; pricing: { subtotal: number; discount: number; shippingFee: number; total: number }; items: any[] };

export function CheckoutPage() {
  const navigate = useNavigate();
  const cart = useShopStore((s) => s.cart);
  const user = useShopStore((s) => s.user);
  const clearCart = useShopStore((s) => s.clearCart);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [intent, setIntent] = useState<Intent | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [serverError, setServerError] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [otp, setOtp] = useState('');
  const [placing, setPlacing] = useState(false);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = appliedCoupon?.discount || 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeThreshold = Number(settings.freeShippingThreshold ?? 5000);
  const flatFee = Number(settings.flatShippingFee ?? 250);
  const shippingFee = freeThreshold > 0 && afterDiscount >= freeThreshold ? 0 : flatFee;
  const total = afterDiscount + shippingFee;

  const displayPricing = intent?.pricing ?? { subtotal, discount, shippingFee, total };

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: user?.name || '',
      phone: (user as any)?.phone || '',
      email: user?.email || '',
      address: (user as any)?.addresses?.[0]?.line1 || '',
      city: (user as any)?.addresses?.[0]?.city || '',
      notes: '',
    },
  });

  if (cart.length === 0 && step === 'details') {
    return (
      <div className="mz-container py-20 text-center">
        <Seo title="Checkout" description="Secure checkout." canonicalPath="/checkout" noindex />
        <h1 className="font-display text-2xl font-medium text-[#171717]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#666663]">Add at least one item before entering checkout.</p>
        <Link to="/shop" className="mt-6 inline-flex h-10 items-center bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]">Shop All Products</Link>
      </div>
    );
  }

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponFeedback(null);
    setApplyingCoupon(true);
    try {
      const result = await validateCoupon(code, subtotal);
      if (!result.valid) { setAppliedCoupon(null); setCouponFeedback({ ok: false, text: result.reason || 'Coupon is invalid.' }); return; }
      setAppliedCoupon({ code, discount: Number(result.discountAmount || 0) });
      setCouponFeedback({ ok: true, text: `Applied ${code}.` });
    } catch (e) {
      setAppliedCoupon(null);
      setCouponFeedback({ ok: false, text: getErrorMessage(e, 'Could not validate coupon.') });
    } finally {
      setApplyingCoupon(false);
    }
  };

  const onSubmitDetails = async (values: CheckoutFormValues) => {
    setServerError('');
    setSendingOtp(true);
    try {
      const created = await createCheckoutIntent({
        customerName: values.customerName,
        phone: values.phone,
        email: values.email,
        address: { line1: values.address, city: values.city },
        notes: values.notes,
        couponCode: appliedCoupon?.code,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item.key.includes('::') ? undefined : (item as any).variantId,
          color: item.color,
          size: item.size,
          quantity: item.quantity,
        })),
      });
      setIntent(created);
      const otpResult = await sendCheckoutOtp({ intentId: created.intentId, checkoutToken: created.checkoutToken, email: created.email });
      setStep('verify');
      pushToast(otpResult.message || 'Verification code sent to your email.');
    } catch (e) {
      setServerError(getErrorMessage(e, 'Could not start checkout.'));
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intent) return;
    setServerError('');
    setPlacing(true);
    try {
      const result = await verifyCheckoutOtp({ intentId: intent.intentId, checkoutToken: intent.checkoutToken, email: intent.email, otp: otp.trim() });
      await clearCart();
      pushToast(`Order ${result.order.orderNumber} placed successfully.`, 'olive');
      navigate(`/order-confirmation/${result.order._id || result.order.id}`, { state: { order: result.order } });
    } catch (err) {
      setServerError(getErrorMessage(err, 'Verification failed.'));
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="bg-white">
      <Seo title="Checkout" description="Secure ZEVRANO checkout." canonicalPath="/checkout" noindex />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8">
        <div className="mz-container flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#171717]">Checkout</h1>
            <p className="mt-1 text-sm text-[#444441]">Cash on Delivery. Your order is placed automatically after email verification.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${step === 'details' ? 'bg-[#171717] text-white' : 'bg-[#ECECE7] text-[#343B2E]'}`}>
              1. Delivery Details
            </span>
            <span className="text-[#999994]">→</span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${step === 'verify' ? 'bg-[#171717] text-white' : 'bg-white border border-[#E8E8E5] text-[#666663]'}`}>
              2. Verify Email OTP
            </span>
          </div>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              {step === 'details' ? (
                <form onSubmit={form.handleSubmit(onSubmitDetails)} noValidate className="space-y-6 rounded-2xl border border-[#E8E8E5] bg-white p-5 sm:p-7">
                  <div>
                    <h2 className="font-display text-lg font-medium text-[#171717]">Contact & Delivery Details</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="customerName" className="mb-1.5 block text-xs font-medium text-[#171717]">Full Name</label>
                        <input id="customerName" type="text" placeholder="e.g. Zainab Tariq" className="mz-input" {...form.register('customerName')} />
                        {form.formState.errors.customerName && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.customerName.message}</p>}
                      </div>
                      <div>
                        <label htmlFor="phone" className="mb-1.5 block text-xs font-medium text-[#171717]">Phone Number</label>
                        <input id="phone" type="tel" placeholder="03001234567" className="mz-input" {...form.register('phone')} />
                        {form.formState.errors.phone && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.phone.message}</p>}
                      </div>
                      <div>
                        <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[#171717]">Email Address</label>
                        <input id="email" type="email" placeholder="name@example.com" className="mz-input" {...form.register('email')} />
                        {form.formState.errors.email && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.email.message}</p>}
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="address" className="mb-1.5 block text-xs font-medium text-[#171717]">Delivery Address</label>
                        <input id="address" type="text" placeholder="House / Apartment, Street, Area" className="mz-input" {...form.register('address')} />
                        {form.formState.errors.address && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.address.message}</p>}
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="city" className="mb-1.5 block text-xs font-medium text-[#171717]">City</label>
                        <input id="city" type="text" placeholder="e.g. Lahore, Karachi, Islamabad" className="mz-input" {...form.register('city')} />
                        {form.formState.errors.city && <p className="mt-1 text-xs text-[#8B2E2E]">{form.formState.errors.city.message}</p>}
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="notes" className="mb-1.5 block text-xs font-medium text-[#171717]">Delivery Note (optional)</label>
                        <textarea id="notes" rows={2} placeholder="Preferred drop-off note" className="mz-input resize-none" {...form.register('notes')} />
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-[#E8E8E5] pt-6">
                    <h2 className="font-display text-lg font-medium text-[#171717]">Payment Method</h2>
                    <div className="mt-3 rounded-xl border border-[#171717] bg-[#F5F5F2]/50 p-4 text-xs text-[#171717]">
                      <strong>Cash on Delivery (COD)</strong>
                      <p className="mt-1 text-[#666663]">
                        {settings.codEnabled !== false
                          ? 'Pay in cash when your parcel arrives. Email OTP verification is required to confirm your order.'
                          : 'Cash on Delivery is currently disabled by store settings.'}
                      </p>
                    </div>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerify} noValidate className="space-y-6 rounded-2xl border border-[#E8E8E5] bg-white p-5 sm:p-7">
                  <div className="rounded-xl border border-[#CBD3C2] bg-[#F1F4EE] p-5 sm:p-6">
                    <h2 className="font-display text-lg font-medium text-[#171717]">Verify your email to place the order</h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#343B2E]">We sent a 6-digit verification code to <strong>{intent?.email}</strong>. Enter it below. Your order will be placed automatically — do not press Place Order again.</p>
                  </div>
                  <div>
                    <label htmlFor="checkout-otp" className="mb-1.5 block text-xs font-medium text-[#171717]">Order Verification Code</label>
                    <input id="checkout-otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} placeholder="000000" className="w-full rounded-xl border border-[#E8E8E5] bg-[#FAFAFA] px-4 py-3 text-center font-mono text-xl tracking-[0.35em] text-[#171717] focus:border-[#171717] focus:bg-white focus:outline-none" />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button type="submit" disabled={placing || otp.length !== 6} className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#171717] px-6 text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-[#343B2E] disabled:opacity-60">
                      <ButtonLoader loading={placing} loadingText="Placing order…">Verify &amp; Place Order</ButtonLoader>
                    </button>
                    <button type="button" onClick={async () => { if (!intent) return; setServerError(''); setSendingOtp(true); try { const r = await sendCheckoutOtp({ intentId: intent.intentId, checkoutToken: intent.checkoutToken, email: intent.email }); pushToast(r.message || 'New code sent.'); } catch (e) { setServerError(getErrorMessage(e, 'Could not resend.')); } finally { setSendingOtp(false); } }} disabled={sendingOtp} className="inline-flex h-11 items-center justify-center rounded-full border border-[#171717] px-5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F2] disabled:opacity-60">
                      <ButtonLoader loading={sendingOtp} loadingText="Sending…">Resend OTP</ButtonLoader>
                    </button>
                  </div>
                </form>
              )}

              {serverError && <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-3.5 py-2.5 text-xs text-[#8B2E2E]">{serverError}</div>}
            </div>

            <aside className="rounded-2xl border border-[#E8E8E5] bg-[#F5F5F2]/60 p-6 lg:col-span-5 lg:sticky lg:top-24">
              <h2 className="font-display text-lg font-medium text-[#171717]">Order Summary</h2>
              <ul className="mt-4 divide-y divide-[#E8E8E5] max-h-72 overflow-y-auto mz-scroll pr-1">
                {cart.map((item) => (
                  <li key={item.key} className="flex gap-3 py-3 first:pt-0">
                    <div className="h-18 w-14 shrink-0 overflow-hidden rounded-lg bg-[#ECECE7]"><BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[#171717]">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#666663]">{item.color} / {getOrderItemVariantLabel(item)} – {item.quantity}</p>
                    </div>
                    <p className="shrink-0 text-xs font-medium text-[#171717] tabular-nums">{formatPrice(item.price * item.quantity, settings)}</p>
                  </li>
                ))}
              </ul>

              {step === 'details' && (
                <div className="mt-4 border-t border-[#E8E8E5] pt-4">
                  <label htmlFor="coupon-code" className="block text-xs font-medium text-[#171717]">Discount Code (optional)</label>
                  <div className="mt-2 flex gap-2">
                    <input id="coupon-code" type="text" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Enter coupon code" className="mz-input flex-1 uppercase" />
                    <button type="button" disabled={applyingCoupon} onClick={handleApplyCoupon} className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#171717] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white disabled:opacity-60">
                      <ButtonLoader loading={applyingCoupon} loadingText="Checking…">Apply</ButtonLoader>
                    </button>
                    {appliedCoupon && <button type="button" onClick={() => { setAppliedCoupon(null); setCouponInput(''); setCouponFeedback(null); }} className="h-10 shrink-0 rounded-lg border border-[#E8E8E5] px-3 text-xs text-[#666663]">Remove</button>}
                  </div>
                  {couponFeedback && <p className={`mt-1.5 text-xs ${couponFeedback.ok ? 'text-[#343B2E]' : 'text-[#8B2E2E]'}`}>{couponFeedback.text}</p>}
                </div>
              )}

              <dl className="mt-4 space-y-2 border-y border-[#E8E8E5] py-4 text-sm">
                <div className="flex justify-between"><dt className="text-[#666663]">Subtotal</dt><dd className="text-[#171717] tabular-nums">{formatPrice(displayPricing.subtotal, settings)}</dd></div>
                {displayPricing.discount > 0 && <div className="flex justify-between text-[#343B2E]"><dt>Discount ({appliedCoupon?.code})</dt><dd className="tabular-nums">− {formatPrice(displayPricing.discount, settings)}</dd></div>}
                <div className="flex justify-between"><dt className="text-[#666663]">Shipping</dt><dd className="text-[#171717] tabular-nums">{displayPricing.shippingFee === 0 ? 'Complimentary' : formatPrice(displayPricing.shippingFee, settings)}</dd></div>
              </dl>
              <div className="mt-4 flex justify-between text-base font-medium text-[#171717]"><span>Total (COD)</span><span className="tabular-nums">{formatPrice(displayPricing.total, settings)}</span></div>

              {step === 'details' && (
                <button type="button" onClick={form.handleSubmit(onSubmitDetails)} disabled={sendingOtp || settings.codEnabled === false} className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#171717] text-xs font-medium tracking-wide text-white transition-colors hover:bg-[#343B2E] disabled:opacity-50">
                  <ButtonLoader loading={sendingOtp} loadingText="Sending verification code…">Send Order Verification OTP</ButtonLoader>
                </button>
              )}
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
