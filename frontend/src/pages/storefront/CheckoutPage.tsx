import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Lock, ShoppingBag } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandImage } from '../../components/common/BrandImage';
import { ButtonLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { cn, formatPrice, getOrderItemVariantLabel } from '../../utils/format';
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

type Intent = {
  intentId: string;
  checkoutToken: string;
  email: string;
  pricing: { subtotal: number; discount: number; shippingFee: number; total: number };
  items: any[];
};

const FIELDS = [
  { name: 'customerName', label: 'Full name', type: 'text', auto: 'name', wide: true },
  { name: 'phone', label: 'Phone number', type: 'tel', auto: 'tel', wide: false },
  { name: 'email', label: 'Email (for verification code)', type: 'email', auto: 'email', wide: false },
  { name: 'address', label: 'Street address', type: 'text', auto: 'street-address', wide: true },
  { name: 'city', label: 'City', type: 'text', auto: 'address-level2', wide: false },
  { name: 'notes', label: 'Delivery note (optional)', type: 'text', auto: 'off', wide: false },
] as const;

const inputClass =
  'h-12 w-full rounded-xl border border-[#DDDDDD] bg-white px-4 text-sm text-[#171717] focus:border-[#171717] focus:outline-none';
const primaryButton =
  'flex h-14 w-full items-center justify-center rounded-full bg-[#171717] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#3A3A3A] disabled:opacity-50';
const title = 'font-display text-xl font-medium text-[#171717]';
const card = 'rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-7';
const badge = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#171717] text-sm font-semibold text-white';

function isCheckoutSessionInvalid(err: unknown): boolean {
  const code = (err as any)?.response?.data?.error?.code;
  return ['CHECKOUT_INTENT_EXPIRED', 'CHECKOUT_INTENT_NOT_FOUND', 'CHECKOUT_INTENT_ALREADY_CONSUMED', 'PRICE_CONFIRMATION_REQUIRED'].includes(code);
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const cart = useShopStore((s) => s.cart);
  const cartReady = useShopStore((s) => s.cartReady);
  const loadCart = useShopStore((s) => s.loadCart);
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
  const pricing = intent?.pricing ?? { subtotal, discount, shippingFee, total: afterDiscount + shippingFee };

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

  const resetSession = () => {
    setIntent(null);
    setOtp('');
    setStep('details');
  };

  // A restored checkout intent cannot be used after the cart was emptied.
  useEffect(() => {
    if (cartReady && cart.length === 0 && intent) resetSession();
  }, [cartReady, cart.length, intent]);

  if (cart.length === 0 && step === 'details') {
    return (
      <div className="mz-container py-20 text-center">
        <Seo title="Checkout" description="Secure checkout." canonicalPath="/checkout" noindex />
        <ShoppingBag className="mx-auto h-12 w-12 text-[#171717]" strokeWidth={1} />
        <h1 className="mt-5 font-display text-2xl font-medium text-[#171717]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#666666]">Add an item before checkout.</p>
        <Link to="/shop" className={cn(primaryButton, 'mx-auto mt-7 max-w-xs')}>Start shopping</Link>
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

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!intent) return;
    setServerError('');
    setPlacing(true);
    try {
      const result = await verifyCheckoutOtp({ intentId: intent.intentId, checkoutToken: intent.checkoutToken, email: intent.email, otp: otp.trim() });
      const placedOrderId = result.order._id || result.order.id;
      sessionStorage.setItem(
        'zavreno.last_order',
        JSON.stringify({ orderId: String(placedOrderId), intentId: intent.intentId, checkoutToken: intent.checkoutToken })
      );
      await clearCart();
      pushToast(`Order ${result.order.orderNumber} placed successfully.`, 'olive');
      navigate(`/order-confirmation/${placedOrderId}`, { state: { order: result.order } });
    } catch (err) {
      if (isCheckoutSessionInvalid(err)) {
        resetSession();
        if ((err as any)?.response?.data?.error?.code === 'PRICE_CONFIRMATION_REQUIRED') {
          await loadCart().catch(() => {});
        }
      }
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
      const r = await sendCheckoutOtp({ intentId: intent.intentId, checkoutToken: intent.checkoutToken, email: intent.email });
      pushToast(r.message || 'New code sent.');
    } catch (e) {
      setServerError(getErrorMessage(e, 'Could not resend.'));
    } finally {
      setSendingOtp(false);
    }
  };

  const errorBox = serverError && (
    <p role="alert" className="rounded-xl bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2E2E]">{serverError}</p>
  );

  return (
    <div className="bg-[#F6F6F5] pb-14">
      <Seo title="Checkout" description="Secure ZAVRENO checkout." canonicalPath="/checkout" noindex />

      <div className="mz-container max-w-6xl py-8 md:py-10">
        <header className="text-center">
          <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#171717] md:text-[40px]">Checkout</h1>
          <ol className="mx-auto mt-5 grid max-w-xs grid-cols-2 gap-2">
            {['Delivery', 'Verify email'].map((label, index) => {
              const reached = index === 0 || step === 'verify';
              return (
                <li key={label}>
                  <span className={cn('block h-1 rounded-full', reached ? 'bg-[#171717]' : 'bg-[#EAEAEA]')} />
                  <span className={cn('mt-2 block text-xs font-medium', reached ? 'text-[#171717]' : 'text-[#999999]')}>{label}</span>
                </li>
              );
            })}
          </ol>
        </header>

        <a href="#order-summary" className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-[#EAEAEA] bg-white px-5 py-4 text-sm lg:hidden">
          <span className="font-medium text-[#171717] underline underline-offset-4">View order summary</span>
          <span className="text-lg font-semibold tabular-nums">{formatPrice(pricing.total, settings)}</span>
        </a>

        <div className="mt-6 lg:mt-9 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
          {step === 'details' ? (
            <form onSubmit={form.handleSubmit(onSubmitDetails)} noValidate className="space-y-4">
              <section className={card}>
                <div className="flex items-center gap-3">
                  <span className={badge}>1</span>
                  <h2 className={title}>Delivery details</h2>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {FIELDS.map((field) => {
                    const error = form.formState.errors[field.name]?.message;
                    return (
                      <div key={field.name} className={cn(field.wide && 'sm:col-span-2')}>
                        <label htmlFor={field.name} className="mb-1.5 block text-sm font-medium text-[#171717]">{field.label}</label>
                        <input id={field.name} type={field.type} autoComplete={field.auto} aria-invalid={Boolean(error)} className={cn(inputClass, error && 'border-[#B3261E]')} {...form.register(field.name)} />
                        {error && <p className="mt-1 text-xs text-[#B3261E]">{error}</p>}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className={card}>
                <div className="flex items-center gap-3">
                  <span className={badge}>2</span>
                  <h2 className={title}>Payment</h2>
                </div>
                <div className="mt-4 flex gap-4 rounded-xl border-2 border-[#171717] p-4">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#171717] text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#171717]">Cash on Delivery</p>
                    <p className="mt-1 text-sm leading-6 text-[#666666]">
                      {settings.codEnabled !== false ? 'Pay in cash when your parcel arrives.' : 'Cash on Delivery is currently disabled.'}
                    </p>
                  </div>
                </div>
              </section>

              {errorBox}

              <button type="submit" disabled={sendingOtp || settings.codEnabled === false} className={primaryButton}>
                <ButtonLoader loading={sendingOtp} loadingText="Sending code…">Continue · {formatPrice(pricing.total, settings)}</ButtonLoader>
              </button>
              <p className="text-center text-xs text-[#777777]">Next, we email you a 6-digit code to confirm your order.</p>
            </form>
          ) : (
            <form onSubmit={handleVerify} noValidate className="space-y-5 rounded-2xl border border-[#EAEAEA] bg-white p-6 text-center sm:p-10">
              <h2 className={title}>Check your email</h2>
              <p className="text-sm leading-6 text-[#666666]">
                Enter the 6-digit code sent to <strong className="break-all text-[#171717]">{intent?.email}</strong>.
              </p>
              <input
                aria-label="6-digit verification code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                placeholder="000000"
                className={cn(inputClass, 'mx-auto h-16 max-w-xs text-center font-mono text-2xl tracking-[0.4em]')}
              />
              {errorBox}
              <button type="submit" disabled={placing || otp.length !== 6} className={primaryButton}>
                <ButtonLoader loading={placing} loadingText="Placing order…">Place order</ButtonLoader>
              </button>
              <div className="flex justify-between gap-4 text-sm text-[#171717]">
                <button type="button" onClick={() => setStep('details')} className="underline underline-offset-4">Edit details</button>
                <button type="button" onClick={handleResend} disabled={sendingOtp} className="underline underline-offset-4 disabled:opacity-50">
                  {sendingOtp ? 'Sending…' : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          <aside id="order-summary" className={cn(card, 'scroll-mt-24 lg:sticky lg:top-24')}>
            <h2 className={title}>Order summary</h2>
            <ul className="mz-scroll mt-4 max-h-80 overflow-y-auto">
              {cart.map((item) => (
                <li key={item.key} className="flex gap-4 py-3">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#F4F4F4]">
                    <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-[#171717]">{item.title}</p>
                    <p className="mt-1 text-xs text-[#777777]">{item.color}, {getOrderItemVariantLabel(item)}</p>
                    <p className="text-xs text-[#777777]">Qty {item.quantity}</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(item.price * item.quantity, settings)}</p>
                </li>
              ))}
            </ul>

            {step === 'details' && (
              <div className="mt-4 border-t border-[#DDDDDD] pt-4">
                <div className="flex gap-2">
                  <input
                    aria-label="Discount code"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoupon();
                      }
                    }}
                    placeholder="Discount code"
                    className={cn(inputClass, 'h-11 min-w-0 flex-1')}
                  />
                  <button type="button" disabled={applyingCoupon} onClick={handleApplyCoupon} className="h-11 shrink-0 rounded-xl border border-[#171717] px-5 text-sm font-semibold disabled:opacity-50">
                    {applyingCoupon ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {couponFeedback && (
                  <p className={cn('mt-2 text-xs', couponFeedback.ok ? 'text-[#2F6B3A]' : 'text-[#B3261E]')}>{couponFeedback.text}</p>
                )}
                {appliedCoupon && (
                  <button type="button" onClick={() => { setAppliedCoupon(null); setCouponInput(''); setCouponFeedback(null); }} className="mt-1 text-xs underline underline-offset-4">
                    Remove code
                  </button>
                )}
              </div>
            )}

            <dl className="mt-4 space-y-2.5 border-t border-[#DDDDDD] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#666666]">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(pricing.subtotal, settings)}</dd>
              </div>
              {pricing.discount > 0 && (
                <div className="flex justify-between text-[#2F6B3A]">
                  <dt>Discount ({appliedCoupon?.code})</dt>
                  <dd className="tabular-nums">−{formatPrice(pricing.discount, settings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#666666]">Delivery</dt>
                <dd className="tabular-nums">{pricing.shippingFee === 0 ? 'Free' : formatPrice(pricing.shippingFee, settings)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#DDDDDD] pt-3 text-base font-semibold">
                <dt>Total</dt>
                <dd className="text-2xl tabular-nums">{formatPrice(pricing.total, settings)}</dd>
              </div>
            </dl>

            <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-[#777777]">
              <Lock className="h-3.5 w-3.5" /> Order confirmed by email verification
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}