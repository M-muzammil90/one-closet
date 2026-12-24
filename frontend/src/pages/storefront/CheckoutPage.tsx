import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Check,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  Wallet,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { formatPrice, getOrderItemVariantLabel } from '../../utils/format';
import {
  createCheckoutIntent,
  sendCheckoutOtp,
  verifyCheckoutOtp,
} from '../../services/order.service';
import { validateCoupon } from '../../services/catalog.service';
import { getErrorMessage } from '../../services/api';
import { Seo } from '../../components/common/Seo';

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

type Intent = {
  intentId: string;
  checkoutToken: string;
  email: string;
  expiresAt: string;
  pricing: { subtotal: number; discount: number; shippingFee: number; total: number };
  items: any[];
};

function isCheckoutSessionInvalid(error: unknown) {
  const code = (error as any)?.response?.data?.error?.code;
  return code === 'CHECKOUT_INACTIVE' || code === 'CHECKOUT_EXPIRED';
}

const CHECKOUT_INTENT_STORAGE_KEY = 'zavreno.checkout.intent';

function restoreCheckoutIntent(): Intent | null {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_INTENT_STORAGE_KEY);
    if (!raw) return null;
    const intent = JSON.parse(raw) as Intent;
    if (!intent.intentId || !intent.checkoutToken || !intent.expiresAt || Date.parse(intent.expiresAt) <= Date.now()) {
      sessionStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
      return null;
    }
    return intent;
  } catch {
    sessionStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
    return null;
  }
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const cart = useShopStore((s) => s.cart);
  const user = useShopStore((s) => s.user);
  const clearCart = useShopStore((s) => s.clearCart);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const [intent, setIntent] = useState<Intent | null>(restoreCheckoutIntent);
  const [step, setStep] = useState<'details' | 'verify'>(() => restoreCheckoutIntent() ? 'verify' : 'details');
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
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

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
      <div className="mz-container py-16 text-center sm:py-24">
        <Seo title="Checkout" description="Secure checkout." canonicalPath="/checkout" noindex />
        <div className="mx-auto max-w-md rounded-2xl border border-[#E8E3DC] bg-[#F7F7F7] p-8">
          <ShoppingBag className="mx-auto h-9 w-9 text-[#1F1F1F]" strokeWidth={1.5} />
          <h1 className="mt-4 font-display text-2xl font-medium text-[#171717]">
            Your bag is empty
          </h1>
          <p className="mt-2 text-sm text-[#1F1F1F]">
            Add at least one item before entering checkout.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex h-10 items-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#444444]"
          >
            Shop All Products
          </Link>
        </div>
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
      if (!result.valid) {
        setAppliedCoupon(null);
        setCouponFeedback({ ok: false, text: result.reason || 'Coupon is invalid.' });
        return;
      }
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
          variantId: item.variantId || undefined,
          color: item.color,
          size: item.size,
          quantity: item.quantity,
        })),
      });
      setIntent(created);
      sessionStorage.setItem(CHECKOUT_INTENT_STORAGE_KEY, JSON.stringify(created));
      const otpResult = await sendCheckoutOtp({
        intentId: created.intentId,
        checkoutToken: created.checkoutToken,
        email: created.email,
      });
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
      const result = await verifyCheckoutOtp({
        intentId: intent.intentId,
        checkoutToken: intent.checkoutToken,
        email: intent.email,
        otp: otp.trim(),
      });
      await clearCart();
      sessionStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
      pushToast(`Order ${result.order.orderNumber} placed successfully.`, 'olive');
      navigate(`/order-confirmation/${result.order._id || result.order.id}`, {
        state: { order: result.order },
      });
    } catch (err) {
      if (isCheckoutSessionInvalid(err)) {
        setIntent(null);
        setOtp('');
        setStep('details');
        sessionStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
      }
      setServerError(getErrorMessage(err, 'Verification failed.'));
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="bg-[#F7F7F7] pb-14">
      <Seo
        title="Checkout"
        description="Secure ZAVRANO checkout."
        canonicalPath="/checkout"
        noindex
      />

      {/* Top Checkout Header + Step Indicator */}
      <section className="border-b border-[#E8E3DC] bg-white py-6 sm:py-8">
        <div className="mz-container flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B6B6B]">
              <Lock className="h-3.5 w-3.5" />
              <span>Verified Checkout</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] sm:text-3xl">
              Complete Your Order
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium transition-colors ${
                step === 'details'
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-[#E8E3DC] bg-[#F5F5F5] text-[#111111]'
              }`}
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/15 text-[10px]">
                {step === 'verify' ? <Check className="h-3 w-3" /> : '1'}
              </span>
              <span>Delivery</span>
            </div>
            <span className="h-px w-4 bg-[#E8E3DC]" aria-hidden="true" />
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium transition-colors ${
                step === 'verify'
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-[#E8E3DC] bg-[#F7F7F7] text-[#77736D]'
              }`}
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-black/10 text-[10px]">
                2
              </span>
              <span>Email OTP</span>
            </div>
          </div>
        </div>
      </section>

      <section className="pt-6 sm:pt-8 md:pt-10">
        <div className="mz-container">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Column: Delivery Form or Email OTP Verification */}
            <div className="space-y-5 lg:col-span-7">
              {step === 'details' ? (
                <form
                  onSubmit={form.handleSubmit(onSubmitDetails)}
                  noValidate
                  className="space-y-6 rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_12px_32px_-24px_rgba(23,23,23,0.16)] sm:p-7"
                >
                  <div>
                    <div className="flex items-center gap-2 border-b border-[#F0EFEA] pb-3.5">
                      <MapPin className="h-4 w-4 text-[#6B6B6B]" />
                      <h2 className="font-display text-base font-medium text-[#171717] sm:text-lg">
                        Contact &amp; Delivery Address
                      </h2>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="customerName"
                          className="mb-1.5 block text-xs font-medium text-[#171717]"
                        >
                          Full Name
                        </label>
                        <input
                          id="customerName"
                          type="text"
                          placeholder="e.g. Zainab Tariq"
                          className="mz-input"
                          {...form.register('customerName')}
                        />
                        {form.formState.errors.customerName && (
                          <p className="mt-1 text-xs text-[#8B2E2E]">
                            {form.formState.errors.customerName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="phone"
                          className="mb-1.5 block text-xs font-medium text-[#171717]"
                        >
                          Phone Number
                        </label>
                        <input
                          id="phone"
                          type="tel"
                          placeholder="03001234567"
                          className="mz-input"
                          {...form.register('phone')}
                        />
                        {form.formState.errors.phone && (
                          <p className="mt-1 text-xs text-[#8B2E2E]">
                            {form.formState.errors.phone.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="email"
                          className="mb-1.5 block text-xs font-medium text-[#171717]"
                        >
                          Email Address (for OTP)
                        </label>
                        <input
                          id="email"
                          type="email"
                          placeholder="name@example.com"
                          className="mz-input"
                          {...form.register('email')}
                        />
                        {form.formState.errors.email && (
                          <p className="mt-1 text-xs text-[#8B2E2E]">
                            {form.formState.errors.email.message}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="address"
                          className="mb-1.5 block text-xs font-medium text-[#171717]"
                        >
                          Street Address
                        </label>
                        <input
                          id="address"
                          type="text"
                          placeholder="House / Apartment, Street, Area"
                          className="mz-input"
                          {...form.register('address')}
                        />
                        {form.formState.errors.address && (
                          <p className="mt-1 text-xs text-[#8B2E2E]">
                            {form.formState.errors.address.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="city"
                          className="mb-1.5 block text-xs font-medium text-[#171717]"
                        >
                          City
                        </label>
                        <input
                          id="city"
                          type="text"
                          placeholder="e.g. Lahore, Karachi, Islamabad"
                          className="mz-input"
                          {...form.register('city')}
                        />
                        {form.formState.errors.city && (
                          <p className="mt-1 text-xs text-[#8B2E2E]">
                            {form.formState.errors.city.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="notes"
                          className="mb-1.5 block text-xs font-medium text-[#171717]"
                        >
                          Delivery Note (optional)
                        </label>
                        <input
                          id="notes"
                          type="text"
                          placeholder="Gate code or drop-off note"
                          className="mz-input"
                          {...form.register('notes')}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Method Card */}
                  <div className="border-t border-[#E8E3DC] pt-5">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-[#000000]" />
                      <h2 className="font-display text-base font-medium text-[#171717] sm:text-lg">
                        Payment Method
                      </h2>
                    </div>

                    <div className="mt-3 flex items-start gap-3.5 rounded-xl border border-[#171717] bg-[#F5F5F5] p-4">
                      <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#171717] text-white">
                        <Check className="h-3 w-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#171717]">
                            Cash on Delivery (COD)
                          </span>
                          <span className="rounded-full bg-[#ffffff] px-2.5 py-0.5 text-[10px] font-medium text-[#111111]">
                            Pay on Arrival
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#1F1F1F]">
                          {settings.codEnabled !== false
                            ? 'Pay in cash when your parcel arrives. We verify your email with a quick 6-digit OTP before confirming the order.'
                            : 'Cash on Delivery is currently disabled by store settings.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </form>
              ) : (
                <form
                  onSubmit={handleVerify}
                  noValidate
                  className="space-y-5 rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_12px_32px_-24px_rgba(23,23,23,0.16)] sm:p-7"
                >
                  <div className="flex items-start gap-3.5 rounded-xl border border-[#CBD3C2] bg-[#F1F4EE] p-4 sm:p-5">
                    <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#111111]" />
                    <div>
                      <h2 className="font-display text-base font-medium text-[#171717] sm:text-lg">
                        Verify your email to place the order
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#111111]">
                        We sent a 6-digit verification code to{' '}
                        <strong className="break-all">{intent?.email}</strong>. Enter it below to
                        confirm your order automatically.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-otp"
                      className="mb-2 block text-xs font-medium text-[#171717]"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="checkout-otp"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="000000"
                      className="w-full rounded-xl border border-[#D4D6CE] bg-[#FAF9F6] px-4 py-3.5 text-center font-mono text-2xl tracking-[0.38em] text-[#171717] focus:border-[#171717] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <button
                      type="submit"
                      disabled={placing || otp.length !== 6}
                      className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#171717] px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#444444] disabled:opacity-50"
                    >
                      <ButtonLoader loading={placing} loadingText="Placing order…">
                        Verify &amp; Place Order
                      </ButtonLoader>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!intent) return;
                        setServerError('');
                        setSendingOtp(true);
                        try {
                          const r = await sendCheckoutOtp({
                            intentId: intent.intentId,
                            checkoutToken: intent.checkoutToken,
                            email: intent.email,
                          });
                          pushToast(r.message || 'New code sent.');
                        } catch (e) {
                          if (isCheckoutSessionInvalid(e)) {
                            setIntent(null);
                            setOtp('');
                            setStep('details');
                            sessionStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
                          }
                          setServerError(getErrorMessage(e, 'Could not resend.'));
                        } finally {
                          setSendingOtp(false);
                        }
                      }}
                      disabled={sendingOtp}
                      className="inline-flex h-11 items-center justify-center rounded-full border border-[#D4D6CE] bg-white px-5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717] disabled:opacity-60"
                    >
                      <ButtonLoader loading={sendingOtp} loadingText="Sending…">
                        Resend OTP
                      </ButtonLoader>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep('details')}
                    className="text-xs text-[#77736D] underline underline-offset-4 hover:text-[#171717]"
                  >
                    ← Edit delivery details
                  </button>
                </form>
              )}

              {serverError && (
                <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
                  {serverError}
                </div>
              )}
            </div>

            {/* Right Column: Order Summary */}
            <aside className="rounded-2xl border border-[#E8E3DC] bg-white p-5 shadow-[0_12px_32px_-24px_rgba(23,23,23,0.16)] sm:p-6 lg:col-span-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-3.5">
                <h2 className="font-display text-base font-medium text-[#171717] sm:text-lg">
                  Order Summary
                </h2>
                <span className="rounded-full bg-[#F5F4F0] px-2.5 py-0.5 text-[11px] font-medium text-[#0c0c0c] tabular-nums">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'}
                </span>
              </div>

              <ul className="mt-4 max-h-72 divide-y divide-[#ffffff] overflow-y-auto pr-1 mz-scroll">
                {cart.map((item) => (
                  <li key={item.key} className="flex items-center gap-3.5 py-3 first:pt-0">
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E8E3DC] bg-[#ffffff]">
                      <BrandImage
                        src={item.image}
                        alt={item.title}
                        preset={item.imagePreset ?? 'center'}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[#171717] sm:text-sm">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#1F1F1F]">
                        {item.color} / {getOrderItemVariantLabel(item)} · Qty {item.quantity}
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-xs font-semibold text-[#171717] tabular-nums">
                      {formatPrice(item.price * item.quantity, settings)}
                    </p>
                  </li>
                ))}
              </ul>

              {step === 'details' && (
                <div className="mt-4 border-t border-[#000000] pt-4">
                  <label
                    htmlFor="coupon-code"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171717]"
                  >
                    <Tag className="h-3.5 w-3.5 text-[#000000]" />
                    <span>Discount Code (optional)</span>
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="coupon-code"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter coupon code"
                      className="mz-input flex-1 uppercase"
                    />
                    <button
                      type="button"
                      disabled={applyingCoupon}
                      onClick={handleApplyCoupon}
                      className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#171717] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white disabled:opacity-60"
                    >
                      <ButtonLoader loading={applyingCoupon} loadingText="Checking…">
                        Apply
                      </ButtonLoader>
                    </button>
                    {appliedCoupon && (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput('');
                          setCouponFeedback(null);
                        }}
                        className="h-10 shrink-0 rounded-lg border border-[#E8E3DC] px-3 text-xs text-[#77736D] hover:text-[#171717]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {couponFeedback && (
                    <p
                      className={`mt-1.5 text-xs ${
                        couponFeedback.ok ? 'text-[#111111]' : 'text-[#8B2E2E]'
                      }`}
                    >
                      {couponFeedback.text}
                    </p>
                  )}
                </div>
              )}

              <dl className="mt-4 space-y-2.5 border-y border-[#E8E3DC] py-4 text-xs sm:text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#1F1F1F]">Subtotal</dt>
                  <dd className="font-mono text-[#171717] tabular-nums">
                    {formatPrice(displayPricing.subtotal, settings)}
                  </dd>
                </div>
                {displayPricing.discount > 0 && (
                  <div className="flex justify-between text-[#111111]">
                    <dt>Discount ({appliedCoupon?.code})</dt>
                    <dd className="font-mono tabular-nums">
                      − {formatPrice(displayPricing.discount, settings)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#1F1F1F]">Shipping</dt>
                  <dd className="font-mono text-[#171717] tabular-nums">
                    {displayPricing.shippingFee === 0
                      ? 'Complimentary'
                      : formatPrice(displayPricing.shippingFee, settings)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between text-base font-semibold text-[#171717]">
                <span>Total (COD)</span>
                <span className="font-mono text-lg tabular-nums">
                  {formatPrice(displayPricing.total, settings)}
                </span>
              </div>

              {step === 'details' && (
                <button
                  type="button"
                  onClick={form.handleSubmit(onSubmitDetails)}
                  disabled={sendingOtp || settings.codEnabled === false}
                  className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-[#171717] text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#444444] disabled:opacity-50"
                >
                  <ButtonLoader loading={sendingOtp} loadingText="Sending verification code…">
                    Send Order Verification OTP
                  </ButtonLoader>
                </button>
              )}

              <div className="mt-4 flex items-center justify-center gap-4 border-t border-[#E8E3DC] pt-3.5 text-[11px] text-[#1F1F1F]">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#111111]" />
                  Email OTP Verified
                </span>
                <span className="inline-flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-[#111111]" />
                  Nationwide COD
                </span>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
