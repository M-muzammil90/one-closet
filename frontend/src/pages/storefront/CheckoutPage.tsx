import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Check, Lock, Mail, ShieldCheck, ShoppingBag, Tag, Truck, Wallet } from 'lucide-react';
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
  return ['CHECKOUT_INACTIVE', 'CHECKOUT_EXPIRED', 'PRICE_CONFIRMATION_REQUIRED', 'OTP_NOT_FOUND', 'OTP_EXPIRED', 'OTP_ALREADY_USED'].includes(code);
}

function isOtpSendCooldown(error: unknown) {
  const code = (error as any)?.response?.data?.error?.code;
  return ['OTP_RESEND_COOLDOWN', 'OTP_RESEND_LIMIT', 'OTP_RATE_LIMIT', 'OTP_SEND_IN_PROGRESS'].includes(code);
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

const cardClass =
  'rounded-2xl border border-[#E7E7E4] bg-white p-5 shadow-[0_1px_2px_rgba(23,23,23,0.04),0_8px_24px_-18px_rgba(23,23,23,0.18)] sm:p-7';

const primaryButtonClass =
  'flex h-12 w-full items-center justify-center rounded-full bg-[#171717] px-6 text-xs font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#343B2E] disabled:opacity-50';

function SectionTitle({ number, title }: { number: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#171717] text-xs font-semibold text-white">
        {number}
      </span>
      <h2 className="font-display text-lg font-medium text-[#171717]">{title}</h2>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#171717]">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-[#B3261E]">
          {error}
        </p>
      )}
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl border border-[#F0CACA] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
      {message}
    </div>
  );
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const cart = useShopStore((s) => s.cart);
  const user = useShopStore((s) => s.user);
  const clearCart = useShopStore((s) => s.clearCart);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);
  const brandName = (settings.brandName || 'ZAVRENO').trim();

  const [intent, setIntent] = useState<Intent | null>(restoreCheckoutIntent);
  const [step, setStep] = useState<'details' | 'verify'>(() => (intent ? 'verify' : 'details'));
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [serverError, setServerError] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [otp, setOtp] = useState('');
  const [placing, setPlacing] = useState(false);

  const resetSession = () => {
    setIntent(null);
    setOtp('');
    setStep('details');
    sessionStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = appliedCoupon?.discount || 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeThreshold = Number(settings.freeShippingThreshold ?? 5000);
  const flatFee = Number(settings.flatShippingFee ?? 250);
  const shippingFee = freeThreshold > 0 && afterDiscount >= freeThreshold ? 0 : flatFee;
  const total = afterDiscount + shippingFee;
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Server ki pricing sirf OTP step par; details edit karte waqt live hisaab
  const displayPricing =
    step === 'verify' && intent ? intent.pricing : { subtotal, discount, shippingFee, total };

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
  const { errors } = form.formState;

  // A restored checkout intent cannot be used after the cart was emptied.
  useEffect(() => {
    if (cart.length === 0 && intent) resetSession();
  }, [cart.length, intent]);

  if (cart.length === 0 && step === 'details') {
    return (
      <div className="bg-white">
        <Seo title="Checkout" description="Secure checkout." canonicalPath="/checkout" noindex />
        <div className="mz-container py-16 sm:py-24">
          <div className={`${cardClass} mx-auto max-w-md text-center`}>
            <ShoppingBag className="mx-auto h-9 w-9 text-[#171717]" strokeWidth={1.5} />
            <h1 className="mt-4 font-display text-2xl font-medium text-[#171717]">Your bag is empty</h1>
            <p className="mt-2 text-sm text-[#5F5F5B]">Add at least one item before entering checkout.</p>
            <Link to="/shop" className={`${primaryButtonClass} mt-6`}>
              Shop All Products
            </Link>
          </div>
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

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponFeedback(null);
  };

  const onSubmitDetails = async (values: CheckoutFormValues) => {
    setServerError('');
    // Always start from a clean intent so a previous failed/edited checkout
    // never leaves a stale session in verify step or reuses its OTP state.
    resetSession();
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
      // Keep the intent on cooldown/rate-limit so the verify step respects the
      // server-side resend timer; discard intents that can no longer be used.
      if (!isOtpSendCooldown(e)) resetSession();
      else setStep('verify');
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
      if (isCheckoutSessionInvalid(err)) resetSession();
      setServerError(getErrorMessage(err, 'Verification failed.'));
    } finally {
      setPlacing(false);
    }
  };

  const handleResend = async () => {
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
      if (isCheckoutSessionInvalid(e)) resetSession();
      setServerError(getErrorMessage(e, 'Could not resend.'));
    } finally {
      setSendingOtp(false);
    }
  };

  const steps = ['Delivery', 'Email OTP'];
  const currentStep = step === 'details' ? 0 : 1;

  return (
    <div className="bg-white pb-14">
      <Seo title="Checkout" description={`Secure ${brandName} checkout.`} canonicalPath="/checkout" noindex />

      {/* Header + steps */}
      <section className="border-b border-[#EDEDEA] py-6 sm:py-8">
        <div className="mz-container flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73736E]">
              <Lock className="h-3.5 w-3.5" />
              Verified Checkout
            </p>
            <h1 className="mt-2 font-display text-2xl font-medium tracking-[-0.02em] text-[#171717] sm:text-4xl">
              Complete Your Order
            </h1>
          </div>

          <ol className="flex items-center gap-3 text-xs font-medium">
            {steps.map((label, index) => (
              <li
                key={label}
                aria-current={index === currentStep ? 'step' : undefined}
                className={`flex items-center gap-2 ${index <= currentStep ? 'text-[#171717]' : 'text-[#93938E]'}`}
              >
                {index > 0 && <span aria-hidden="true" className="mr-1 h-px w-8 bg-[#DEDEDA]" />}
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                    index <= currentStep ? 'border-[#171717] bg-[#171717] text-white' : 'border-[#DEDEDA]'
                  }`}
                >
                  {index < currentStep ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="mz-container grid grid-cols-1 items-start gap-6 pt-6 md:pt-10 lg:grid-cols-12 lg:gap-8">
        {/* Left column */}
        <div className="space-y-5 lg:col-span-7">
          {step === 'details' ? (
            <form id="checkout-details" onSubmit={form.handleSubmit(onSubmitDetails)} noValidate className="space-y-5">
              <div className={cardClass}>
                <SectionTitle number={1} title="Contact" />
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field id="customerName" label="Full Name" error={errors.customerName?.message} className="sm:col-span-2">
                    <input id="customerName" type="text" autoComplete="name" placeholder="e.g. Zainab Tariq" aria-invalid={Boolean(errors.customerName)} className="mz-input w-full" {...form.register('customerName')} />
                  </Field>
                  <Field id="phone" label="Phone Number" error={errors.phone?.message}>
                    <input id="phone" type="tel" autoComplete="tel" placeholder="03001234567" aria-invalid={Boolean(errors.phone)} className="mz-input w-full" {...form.register('phone')} />
                  </Field>
                  <Field id="email" label="Email Address (for OTP)" error={errors.email?.message}>
                    <input id="email" type="email" autoComplete="email" placeholder="name@example.com" aria-invalid={Boolean(errors.email)} className="mz-input w-full" {...form.register('email')} />
                  </Field>
                </div>
              </div>

              <div className={cardClass}>
                <SectionTitle number={2} title="Delivery Address" />
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field id="address" label="Street Address" error={errors.address?.message} className="sm:col-span-2">
                    <input id="address" type="text" autoComplete="street-address" placeholder="House / Apartment, Street, Area" aria-invalid={Boolean(errors.address)} className="mz-input w-full" {...form.register('address')} />
                  </Field>
                  <Field id="city" label="City" error={errors.city?.message}>
                    <input id="city" type="text" autoComplete="address-level2" placeholder="e.g. Lahore, Karachi, Islamabad" aria-invalid={Boolean(errors.city)} className="mz-input w-full" {...form.register('city')} />
                  </Field>
                  <Field id="notes" label="Delivery Note (optional)" error={errors.notes?.message}>
                    <input id="notes" type="text" placeholder="Gate code or drop-off note" className="mz-input w-full" {...form.register('notes')} />
                  </Field>
                </div>
              </div>

              <div className={cardClass}>
                <SectionTitle number={3} title="Payment Method" />
                <div className="mt-5 flex items-start gap-4 rounded-xl border border-[#171717] p-4">
                  <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-[#171717]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#171717]">Cash on Delivery (COD)</p>
                    <p className="mt-1 text-xs leading-5 text-[#5F5F5B]">
                      {settings.codEnabled !== false
                        ? 'Pay in cash when your parcel arrives. We verify your email with a quick 6-digit OTP before confirming the order.'
                        : 'Cash on Delivery is currently disabled by store settings.'}
                    </p>
                  </div>
                  {settings.codEnabled !== false && <Check className="h-5 w-5 shrink-0 text-[#171717]" />}
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerify} noValidate className={`${cardClass} space-y-6 text-center`}>
              <div>
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F3]">
                  <Mail className="h-6 w-6 text-[#171717]" strokeWidth={1.5} />
                </span>
                <h2 className="mt-4 font-display text-xl font-medium text-[#171717]">
                  Verify your email to place the order
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#5F5F5B]">
                  We sent a 6-digit verification code to{' '}
                  <strong className="break-all text-[#171717]">{intent?.email}</strong>. Enter it below and
                  confirm your order.
                </p>
              </div>

              <div className="mx-auto max-w-sm space-y-3">
                <label htmlFor="checkout-otp" className="sr-only">
                  6-Digit Verification Code
                </label>
                <input
                  id="checkout-otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  className="w-full rounded-xl border border-[#DEDEDA] bg-white px-4 py-4 text-center font-mono text-2xl tracking-[0.38em] text-[#171717] focus:border-[#171717] focus:outline-none"
                />
                {serverError && <ErrorBox message={serverError} />}
                <button type="submit" disabled={placing || otp.length !== 6} className={primaryButtonClass}>
                  <ButtonLoader loading={placing} loadingText="Placing order…">
                    Verify &amp; Place Order
                  </ButtonLoader>
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={sendingOtp}
                  className="flex h-11 w-full items-center justify-center rounded-full border border-[#DEDEDA] text-xs font-semibold text-[#171717] hover:border-[#171717] disabled:opacity-60"
                >
                  <ButtonLoader loading={sendingOtp} loadingText="Sending…">
                    Resend OTP
                  </ButtonLoader>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setServerError('');
                  resetSession();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#73736E] hover:text-[#171717]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Edit delivery details
              </button>
            </form>
          )}
        </div>

        {/* Order summary */}
        <aside className={`${cardClass} lg:sticky lg:top-24 lg:col-span-5`}>
          <div className="flex items-center justify-between border-b border-[#EDEDEA] pb-4">
            <h2 className="font-display text-lg font-medium text-[#171717]">Order Summary</h2>
            <span className="rounded-full bg-[#F5F5F3] px-3 py-1 text-[11px] font-medium tabular-nums text-[#171717]">
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </span>
          </div>

          <ul className="max-h-72 divide-y divide-[#EDEDEA] overflow-y-auto pr-1 mz-scroll">
            {cart.map((item) => (
              <li key={item.key} className="flex items-center gap-3.5 py-3.5">
                <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#F5F5F3]">
                  <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#171717]">{item.title}</p>
                  <p className="mt-1 text-xs text-[#73736E]">
                    {item.color} / {getOrderItemVariantLabel(item)} · Qty {item.quantity}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-[#171717]">
                  {formatPrice(item.price * item.quantity, settings)}
                </p>
              </li>
            ))}
          </ul>

          {step === 'details' && (
            <div className="border-t border-[#EDEDEA] pt-4">
              <label htmlFor="coupon-code" className="flex items-center gap-1.5 text-xs font-medium text-[#171717]">
                <Tag className="h-3.5 w-3.5" />
                Discount Code (optional)
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="coupon-code"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyCoupon();
                    }
                  }}
                  placeholder="Enter coupon code"
                  className="mz-input min-w-0 flex-1 uppercase"
                />
                <button
                  type="button"
                  disabled={applyingCoupon}
                  onClick={appliedCoupon ? removeCoupon : handleApplyCoupon}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#171717] px-4 text-xs font-semibold text-[#171717] hover:bg-[#171717] hover:text-white disabled:opacity-60"
                >
                  <ButtonLoader loading={applyingCoupon} loadingText="Checking…">
                    {appliedCoupon ? 'Remove' : 'Apply'}
                  </ButtonLoader>
                </button>
              </div>
              {couponFeedback && (
                <p className={`mt-1.5 text-xs ${couponFeedback.ok ? 'text-[#46603A]' : 'text-[#B3261E]'}`}>
                  {couponFeedback.text}
                </p>
              )}
            </div>
          )}

          <dl className="mt-4 space-y-3 border-y border-[#EDEDEA] py-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#5F5F5B]">Subtotal</dt>
              <dd className="font-medium tabular-nums text-[#171717]">
                {formatPrice(displayPricing.subtotal, settings)}
              </dd>
            </div>
            {displayPricing.discount > 0 && (
              <div className="flex justify-between text-[#46603A]">
                <dt>Discount{appliedCoupon ? ` (${appliedCoupon.code})` : ''}</dt>
                <dd className="font-medium tabular-nums">− {formatPrice(displayPricing.discount, settings)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#5F5F5B]">Shipping</dt>
              <dd className="font-medium tabular-nums text-[#171717]">
                {displayPricing.shippingFee === 0 ? 'Complimentary' : formatPrice(displayPricing.shippingFee, settings)}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-baseline justify-between text-[#171717]">
            <span className="text-sm font-semibold">Total (COD)</span>
            <span className="text-2xl font-semibold tabular-nums">{formatPrice(displayPricing.total, settings)}</span>
          </div>

          {step === 'details' && (
            <div className="mt-5 space-y-3">
              {serverError && <ErrorBox message={serverError} />}
              <button
                type="submit"
                form="checkout-details"
                disabled={sendingOtp || settings.codEnabled === false}
                className={primaryButtonClass}
              >
                <ButtonLoader loading={sendingOtp} loadingText="Sending verification code…">
                  Send Order Verification OTP
                </ButtonLoader>
              </button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#73736E]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Email OTP Verified
            </span>
            <span className="inline-flex items-center gap-1">
              <Truck className="h-3.5 w-3.5" />
              Nationwide COD
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}