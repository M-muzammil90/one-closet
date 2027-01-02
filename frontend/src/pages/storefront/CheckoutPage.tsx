import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { Banknote, ChevronDown, Lock, Mail, ShoppingBag } from 'lucide-react';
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

const GROUPS = [
  {
    title: 'Contact',
    fields: [
      { name: 'email', label: 'Email (for verification code)', type: 'email', auto: 'email', wide: false },
      { name: 'phone', label: 'Phone number', type: 'tel', auto: 'tel', wide: false },
    ],
  },
  {
    title: 'Delivery address',
    fields: [
      { name: 'customerName', label: 'Full name', type: 'text', auto: 'name', wide: true },
      { name: 'address', label: 'Street address', type: 'text', auto: 'street-address', wide: true },
      { name: 'city', label: 'City', type: 'text', auto: 'address-level2', wide: false },
      { name: 'notes', label: 'Delivery note (optional)', type: 'text', auto: 'off', wide: false },
    ],
  },
] as const;

const inputClass = 'h-12 w-full rounded-lg border border-[#D9D9D9] bg-white px-3.5 text-base text-[#171717] focus:border-[#171717] focus:outline-none focus:ring-1 focus:ring-[#171717] sm:text-sm';
const primaryButton = 'flex h-14 w-full items-center justify-center rounded-lg bg-[#171717] px-6 text-sm font-semibold text-white hover:bg-[#3A3A3A] disabled:opacity-50';
const page = "bg-white text-[#171717] font-['Poppins',sans-serif]";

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
  const [summaryOpen, setSummaryOpen] = useState(false);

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
      <div className={cn(page, 'px-4 py-20 text-center')}>
        <Seo title="Checkout" description="Secure checkout." canonicalPath="/checkout" noindex />
        <ShoppingBag className="mx-auto h-12 w-12" strokeWidth={1} />
        <h1 className="mt-5 text-2xl font-semibold">Your bag is empty</h1>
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

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponFeedback(null);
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
    <p role="alert" className="rounded-lg bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2E2E]">{serverError}</p>
  );

  return (
    <div className={page}>
      <Seo title="Checkout" description="Secure ZAVRENO checkout." canonicalPath="/checkout" noindex />

      <div className="mx-auto grid max-w-6xl lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* Summary: mobile par upar, desktop par dayen */}
        <aside className="border-b border-[#E8E8E8] bg-[#FAFAFA] px-4 py-4 sm:px-8 lg:order-last lg:border-b-0 lg:border-l lg:py-10">
          <button type="button" aria-expanded={summaryOpen} aria-controls="order-summary" onClick={() => setSummaryOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 text-sm font-medium lg:hidden">
            <span className="flex items-center gap-2">
              {summaryOpen ? 'Hide' : 'Show'} order summary
              <ChevronDown className={cn('h-4 w-4 transition-transform', summaryOpen && 'rotate-180')} />
            </span>
            <span className="text-base font-semibold tabular-nums">{formatPrice(pricing.total, settings)}</span>
          </button>

          <div id="order-summary" className={cn('pt-4 lg:sticky lg:top-24 lg:block lg:pt-0', !summaryOpen && 'hidden')}>
            <h2 className="hidden text-lg font-semibold lg:block">Your order</h2>
            <ul className="mz-scroll max-h-80 overflow-y-auto lg:mt-3">
              {cart.map((item) => (
                <li key={item.key} className="flex items-center gap-3 py-3">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E8E8E8] bg-white">
                    <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
                    <p className="mt-1 text-xs text-[#777777]">{item.color}, {getOrderItemVariantLabel(item)}</p>
                    <p className="text-xs text-[#777777]">Qty {item.quantity}</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(item.price * item.quantity, settings)}</p>
                </li>
              ))}
            </ul>

            {step === 'details' && (
              <div className="mt-3 border-t border-[#E8E8E8] pt-4">
                <div className="flex gap-2">
                  <input aria-label="Discount code" placeholder="Discount code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleApplyCoupon(); } }} className={cn(inputClass, 'h-11 min-w-0 flex-1')} />
                  <button type="button" disabled={applyingCoupon} onClick={handleApplyCoupon} className="h-11 shrink-0 rounded-lg border border-[#171717] px-5 text-sm font-medium disabled:opacity-50">
                    {applyingCoupon ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {couponFeedback && <p role="status" className={cn('mt-2 text-xs', couponFeedback.ok ? 'text-[#2F6B3A]' : 'text-[#B3261E]')}>{couponFeedback.text}</p>}
                {appliedCoupon && <button type="button" onClick={removeCoupon} className="mt-1 text-xs underline underline-offset-4">Remove code</button>}
              </div>
            )}

            <dl className="mt-4 space-y-2.5 border-t border-[#E8E8E8] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#666666]">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(pricing.subtotal, settings)}</dd>
              </div>
              {pricing.discount > 0 && (
                <div className="flex justify-between text-[#2F6B3A]">
                  <dt>Discount {appliedCoupon && `(${appliedCoupon.code})`}</dt>
                  <dd className="tabular-nums">−{formatPrice(pricing.discount, settings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#666666]">Delivery</dt>
                <dd className="tabular-nums">{pricing.shippingFee === 0 ? 'Free' : formatPrice(pricing.shippingFee, settings)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#E8E8E8] pt-3 font-semibold">
                <dt>Total</dt>
                <dd className="text-xl tabular-nums">{formatPrice(pricing.total, settings)}</dd>
              </div>
            </dl>
          </div>
        </aside>

        <div className="min-w-0 px-4 py-8 sm:px-8 lg:py-10 lg:pr-12">
          <h1 className="text-2xl font-semibold sm:text-3xl">Checkout</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#666666]">
            <Lock className="h-3.5 w-3.5" /> Step {step === 'details' ? '1 of 2: Your details' : '2 of 2: Verify email'}
          </p>
          <div className="mt-4 h-1 rounded-full bg-[#EEEEEE]">
            <div className={cn('h-full rounded-full bg-[#171717] transition-all', step === 'details' ? 'w-1/2' : 'w-full')} />
          </div>

          {step === 'details' ? (
            <form onSubmit={form.handleSubmit(onSubmitDetails)} noValidate className="mt-8 space-y-8">
              {GROUPS.map((group) => (
                <fieldset key={group.title}>
                  <legend className="mb-4 text-lg font-semibold">{group.title}</legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {group.fields.map((field) => {
                      const error = form.formState.errors[field.name]?.message;
                      return (
                        <div key={field.name} className={cn(field.wide && 'sm:col-span-2')}>
                          <label htmlFor={field.name} className="mb-1.5 block text-sm text-[#555555]">{field.label}</label>
                          <input id={field.name} type={field.type} autoComplete={field.auto} aria-invalid={Boolean(error)} className={cn(inputClass, error && 'border-[#B3261E]')} {...form.register(field.name)} />
                          {error && <p className="mt-1 text-xs text-[#B3261E]">{error}</p>}
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              ))}

              <div>
                <h2 className="mb-4 text-lg font-semibold">Payment</h2>
                <div className="flex gap-4 rounded-lg border border-[#171717] bg-[#FAFAFA] p-4">
                  <Banknote className="h-6 w-6 shrink-0" strokeWidth={1.5} />
                  <div>
                    <p className="text-sm font-semibold">Cash on Delivery</p>
                    <p className="mt-1 text-sm text-[#666666]">{settings.codEnabled !== false ? 'Pay in cash when your parcel arrives.' : 'Cash on Delivery is currently disabled.'}</p>
                  </div>
                </div>
              </div>

              {errorBox}

              <div>
                <button type="submit" disabled={sendingOtp || settings.codEnabled === false} className={primaryButton}>
                  <ButtonLoader loading={sendingOtp} loadingText="Sending code…">Continue, {formatPrice(pricing.total, settings)}</ButtonLoader>
                </button>
                <p className="mt-3 text-center text-xs text-[#777777]">Next, we email you a 6-digit code to confirm your order.</p>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerify} noValidate className="mx-auto mt-10 max-w-sm space-y-5 text-center">
              <Mail className="mx-auto h-10 w-10" strokeWidth={1.25} />
              <h2 className="text-xl font-semibold">Check your email</h2>
              <p className="text-sm leading-6 text-[#666666]">Enter the 6-digit code sent to <strong className="break-all text-[#171717]">{intent?.email}</strong>.</p>
              <input aria-label="6-digit verification code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} placeholder="000000" className={cn(inputClass, 'h-16 text-center text-2xl tracking-[0.4em] sm:text-2xl')} />
              {errorBox}
              <button type="submit" disabled={placing || otp.length !== 6} className={primaryButton}>
                <ButtonLoader loading={placing} loadingText="Placing order…">Place order</ButtonLoader>
              </button>
              <div className="flex justify-between gap-4 text-sm">
                <button type="button" onClick={resetSession} disabled={placing} className="underline underline-offset-4">Edit details</button>
                <button type="button" onClick={handleResend} disabled={sendingOtp} className="underline underline-offset-4 disabled:opacity-50">{sendingOtp ? 'Sending…' : 'Resend code'}</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}