
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock3,
  Package,
  Truck,
  MapPin,
  ArrowRight,
  ShoppingBag,
  Headphones,
  XCircle,
  CreditCard,
  CalendarDays,
  Hash,
  ShieldCheck,
} from 'lucide-react';

import { BrandImage } from '../../components/common/BrandImage';
import { Seo } from '../../components/common/Seo';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import {
  ORDER_STATUS_META,
  formatPrice,
  formatShortDate,
  getOrderItemVariantLabel,
} from '../../utils/format';
import { api } from '../../services/api';

const STEPS = [
  { label: 'Pending', icon: Clock3 },
  { label: 'Confirmed', icon: CheckCircle2 },
  { label: 'Processing', icon: Package },
  { label: 'Out for Delivery', icon: Truck },
  { label: 'Delivered', icon: Check },
];

const card =
  'rounded-2xl border border-[#EAEAEA] bg-white';

function stepIndex(status: string) {
  if (/out|ship|dispatch/i.test(status)) return 3;
  if (/deliver/i.test(status)) return 4;
  if (/process|pack/i.test(status)) return 2;
  if (/confirm/i.test(status)) return 1;
  return 0;
}

function formatDateTime(iso: string) {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return '';

  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);

  return `${formatShortDate(iso)}, ${time}`;
}

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();

  const stateOrder = (location.state as any)?.order;
  const orders = useShopStore((s) => s.orders);
  const user = useShopStore((s) => s.user);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const [fetched, setFetched] = useState<any | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);

  const local =
    stateOrder ||
    orders.find(
      (o: any) =>
        String(o._id || o.id) === String(orderId) ||
        String(o.orderNumber) === String(orderId)
    );

  const order: any = local || fetched;

  useEffect(() => {
    if (local || !orderId || !user) return;

    api
      .get(`/orders/my/${orderId}`)
      .then((r) => setFetched(r.data?.data?.item || null))
      .catch(() => {});
  }, [local, orderId, user]);

  if (!order) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-white px-5 py-20 text-[#171717]">
        <Seo
          title="Order Confirmation"
          description="Your order confirmation receipt."
          noindex
        />

        <div className="max-w-md text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5F5F5]">
            <Package size={28} />
          </div>

          <h1 className="mt-6 text-3xl font-bold">
            Order not found
          </h1>

          <p className="mt-3 text-sm leading-7 text-[#777]">
            We couldn't find your order details. Please check your
            order number and try again.
          </p>

          <Link
            to="/track-order"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-black px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#333]"
          >
            Track your order <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  }

  const statusKey = isCancelled
    ? 'cancelled'
    : order.status || order.orderStatus || 'pending';

  const statusLabel =
    (ORDER_STATUS_META as any)[statusKey]?.label || statusKey;

  const cancelled = /cancel/i.test(statusKey);
  const current = stepIndex(statusKey);
  const canCancel = Boolean(user) && !cancelled && current <= 1;

  const items = (order.items || []) as any[];

  const itemCount = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  const firstName = String(order.customerName || 'Customer')
    .trim()
    .split(/\s+/)[0];

  const placedAt = order.createdAt || order.placedAt;

  const money = (n: number) => formatPrice(n || 0, settings);
  const total = money(order.total);

  const savings = Number(
    order.saleSavings ??
      items.reduce((sum, item) => {
        const was = Number(
          item.originalPrice ?? item.compareAtPrice ?? 0
        );
        const now = Number(item.unitPrice ?? item.price ?? 0);

        return (
          sum +
          Math.max(0, was - now) * (Number(item.quantity) || 1)
        );
      }, 0)
  );

  const discount = Number(order.discount || 0);

  const ship = order.shippingAddress || {};

  const address = [
    ship.line1 || order.address,
    ship.line2,
    ship.area,
    ship.city || order.city,
    ship.state,
    ship.postalCode,
    ship.country,
  ]
    .filter(Boolean)
    .join(', ');

  const trackHref = `/track-order?order=${encodeURIComponent(
    order.orderNumber || ''
  )}&phone=${encodeURIComponent(order.phone || '')}`;

  const handleCancel = async () => {
    if (!window.confirm('Cancel this order?')) return;

    setCancelling(true);

    try {
      await api.post(
        `/orders/my/${order._id || order.id}/cancel`
      );

      setIsCancelled(true);
      pushToast('Your order has been cancelled.', 'olive');
    } catch {
      pushToast(
        'Could not cancel the order. Please contact us.',
        'error'
      );
    } finally {
      setCancelling(false);
    }
  };

  const statusStyle = cancelled
    ? 'bg-[#FCEEEE] text-[#9B3939]'
    : 'bg-[#F4F4F4] text-[#171717]';

  return (
    <main className="min-h-screen bg-[#FAFAFA] pb-16 pt-8 text-[#171717] sm:pt-12">

      <Seo
        title={`Order ${order.orderNumber || 'Confirmation'}`}
        description="Your ZAVRÉNO order confirmation."
        noindex
      />

      <div className="mz-container max-w-6xl">

        {/* ================= HERO ================= */}

        <section className={`${card} relative overflow-hidden`}>

          <div className="absolute right-0 top-0 h-48 w-48 rounded-full bg-[#F7F7F7] blur-3xl" />

          <div className="relative px-5 py-9 text-center sm:px-10 sm:py-12">

            <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
              cancelled
                ? 'bg-[#FCEEEE] text-[#9B3939]'
                : 'bg-black text-white'
            }`}>
              {cancelled ? (
                <XCircle size={25} />
              ) : (
                <Check size={27} strokeWidth={2.5} />
              )}
            </div>

            <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.3em] text-[#888]">
              {cancelled ? 'Order cancelled' : 'Order successfully received'}
            </p>

            <h1 className="mt-4 font-display text-3xl font-bold uppercase tracking-tight sm:text-5xl">
              {cancelled
                ? 'Order Cancelled'
                : `Thank You, ${firstName}.`}
            </h1>

            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-[#777]">
              {cancelled
                ? 'Your order has been cancelled. If you need assistance, please contact our support team.'
                : 'Your Cash on Delivery order is in our system. Keep your phone reachable for delivery updates.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">

              <span className="inline-flex items-center gap-2 rounded-lg border border-[#EAEAEA] px-3 py-2 text-xs font-semibold">
                <Hash size={13} className="text-[#888]" />
                {order.orderNumber}
              </span>

              <span className="inline-flex items-center gap-2 rounded-lg border border-[#EAEAEA] px-3 py-2 text-xs text-[#666]">
                <CalendarDays size={13} />
                {formatDateTime(placedAt)}
              </span>

              <span className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${statusStyle}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {statusLabel}
              </span>
            </div>

          </div>
        </section>

        {/* ================= QUICK INFO ================= */}

        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">

          {[
            {
              icon: ShoppingBag,
              label: 'Total items',
              value: `${itemCount} Items`,
            },
            {
              icon: CreditCard,
              label: 'Payment method',
              value: 'Cash on Delivery',
            },
            {
              icon: Truck,
              label: 'Delivery type',
              value: 'Home Delivery',
            },
            {
              icon: ShieldCheck,
              label: 'Payment status',
              value: 'Pay on Arrival',
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className={`${card} p-4 sm:p-5`}
              >
                <Icon size={19} className="text-[#777]" />

                <p className="mt-4 text-[10px] font-medium uppercase tracking-wider text-[#999]">
                  {item.label}
                </p>

                <p className="mt-1 text-xs font-bold sm:text-sm">
                  {item.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* ================= TRACKING ================= */}

        {!cancelled && (
          <section className={`${card} mt-5 p-5 sm:p-7`}>

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
                  Shipment journey
                </p>

                <h2 className="mt-2 text-xl font-bold">
                  Track your order
                </h2>

                <p className="mt-1 text-xs text-[#888]">
                  Follow your order from confirmation to delivery.
                </p>
              </div>

              <span className="rounded-lg bg-[#F5F5F5] px-3 py-2 text-xs font-semibold">
                Step {current + 1} of 5
              </span>
            </div>

            <div className="relative mt-9">

              <div className="absolute left-[10%] right-[10%] top-5 h-[2px] bg-[#EAEAEA]" />

              <div
                className="absolute left-[10%] top-5 h-[2px] bg-black transition-all duration-500"
                style={{
                  width: `${(current / 4) * 80}%`,
                }}
              />

              <div className="relative grid grid-cols-5 gap-1">

                {STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const active = index <= current;
                  const selected = index === current;

                  return (
                    <div
                      key={step.label}
                      className="flex min-w-0 flex-col items-center text-center"
                    >
                      <div
                        className={`z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                          active
                            ? 'border-black bg-black text-white'
                            : 'border-[#E8E8E8] bg-white text-[#AAA]'
                        }`}
                      >
                        <Icon size={16} />
                      </div>

                      <p className={`mt-3 text-[9px] leading-4 sm:text-xs ${
                        selected
                          ? 'font-bold text-black'
                          : active
                            ? 'font-medium text-[#555]'
                            : 'text-[#AAA]'
                      }`}>
                        {step.label}
                      </p>

                      <p className="mt-1 text-[9px] text-[#AAA]">
                        {selected
                          ? formatDateTime(placedAt)
                          : active
                            ? 'Completed'
                            : 'Upcoming'}
                      </p>
                    </div>
                  );
                })}

              </div>
            </div>
          </section>
        )}

        {/* ================= MAIN LAYOUT ================= */}

        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">

          {/* LEFT CONTENT */}

          <div className="min-w-0 space-y-5">

            {/* PRODUCTS */}

            <section className={`${card} p-5 sm:p-7`}>

              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-5">

                <div>
                  <h2 className="text-lg font-bold">
                    Your order items
                  </h2>

                  <p className="mt-1 text-xs text-[#888]">
                    {itemCount} products in this order
                  </p>
                </div>

                <ShoppingBag size={20} className="text-[#999]" />
              </div>

              <div className="divide-y divide-[#EEEEEE]">

                {items.map((item, index) => {
                  const qty = Number(item.quantity) || 1;

                  const line = Number(
                    item.lineTotal ??
                      Number(item.unitPrice ?? item.price ?? 0) * qty
                  );

                  return (
                    <div
                      key={`${item.sku || item.productId}-${index}`}
                      className="flex items-center gap-4 py-5"
                    >

                      <div className="h-24 w-[76px] shrink-0 overflow-hidden rounded-xl bg-[#F4F4F4] sm:h-28 sm:w-24">
                        <BrandImage
                          src={item.image}
                          alt={item.title}
                          preset={item.imagePreset ?? 'center'}
                        />
                      </div>

                      <div className="min-w-0 flex-1">

                        <h3 className="text-sm font-bold leading-5">
                          {item.title}
                        </h3>

                        <p className="mt-2 text-xs text-[#777]">
                          {item.color || 'Standard'} /{' '}
                          {getOrderItemVariantLabel(item)}
                        </p>

                        <p className="mt-2 text-xs text-[#999]">
                          Quantity: {qty}
                        </p>

                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold tabular-nums">
                          {money(line)}
                        </p>
                        <p className="mt-1 text-[10px] text-[#999]">
                          Item total
                        </p>
                      </div>

                    </div>
                  );
                })}

              </div>
            </section>

            {/* PAYMENT METHOD */}

            <section className={`${card} p-5 sm:p-7`}>

              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-5">

                <div>
                  <h2 className="text-lg font-bold">
                    Payment method
                  </h2>

                  <p className="mt-1 text-xs text-[#888]">
                    Cash on Delivery
                  </p>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F5F5]">
                  <CreditCard size={20} />
                </div>
              </div>

              <div className="mt-5 flex items-start gap-4 rounded-xl border border-[#E5E5E5] bg-[#F8F8F8] p-4 sm:p-5">

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white">
                  <Truck size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">
                    Pay {total} on delivery
                  </p>

                  <p className="mt-2 text-xs leading-6 text-[#777]">
                    No online payment is required. Please pay the courier in cash when your parcel arrives.
                  </p>
                </div>

              </div>
            </section>

            {/* DELIVERY DETAILS */}

            <section className={`${card} p-5 sm:p-7`}>

              <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-5">

                <div>
                  <h2 className="text-lg font-bold">
                    Delivery details
                  </h2>

                  <p className="mt-1 text-xs text-[#888]">
                    Where your order is going
                  </p>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F5F5]">
                  <MapPin size={20} />
                </div>
              </div>

              <dl className="mt-5 space-y-5 text-xs sm:text-sm">

                <div className="grid grid-cols-[85px_minmax(0,1fr)] gap-3">
                  <dt className="text-[#888]">Name</dt>
                  <dd className="break-words font-semibold">
                    {order.customerName || 'Not provided'}
                  </dd>
                </div>

                <div className="grid grid-cols-[85px_minmax(0,1fr)] gap-3">
                  <dt className="text-[#888]">Phone</dt>
                  <dd className="break-words font-semibold">
                    {order.phone || 'Not provided'}
                  </dd>
                </div>

                <div className="grid grid-cols-[85px_minmax(0,1fr)] gap-3">
                  <dt className="text-[#888]">Address</dt>
                  <dd className="break-words font-medium leading-6">
                    {address || 'Address not available'}
                  </dd>
                </div>

                {order.notes && (
                  <div className="grid grid-cols-[85px_minmax(0,1fr)] gap-3 border-t border-[#EEEEEE] pt-5">
                    <dt className="text-[#888]">Delivery note</dt>
                    <dd className="break-words leading-6">
                      {order.notes}
                    </dd>
                  </div>
                )}

              </dl>
            </section>

            {/* HELP */}

            <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-2 text-xs text-[#777]">

              <p>
                Need help with your order?
              </p>

              <Link
                to="/contact"
                className="inline-flex items-center gap-2 font-semibold text-black underline underline-offset-4"
              >
                Contact support <ArrowRight size={13} />
              </Link>

            </div>

          </div>

          {/* RIGHT SIDEBAR */}

          <aside className="space-y-5 lg:sticky lg:top-6">

            {/* ORDER TOTAL */}

            <section className={`${card} overflow-hidden`}>

              <div className="p-5 sm:p-6">

                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold">
                    Order summary
                  </h2>

                  <span className="max-w-[130px] truncate text-[10px] text-[#999]">
                    {order.orderNumber}
                  </span>
                </div>

                <div className="mt-6 space-y-5 border-t border-[#EEEEEE] pt-5">

                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#777]">
                      Product subtotal
                    </span>

                    <span className="font-semibold tabular-nums">
                      {money(order.subtotal)}
                    </span>
                  </div>

                  {(savings > 0 || discount > 0) && (
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-[#777]">
                        Sale savings
                      </span>

                      <span className="font-semibold tabular-nums">
                        −{money(savings || discount)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#777]">
                      Shipping
                    </span>

                    <span className="font-semibold tabular-nums">
                      {Number(order.shippingFee) > 0
                        ? money(order.shippingFee)
                        : 'FREE'}
                    </span>
                  </div>

                </div>

                <div className="mt-6 border-t border-[#EAEAEA] pt-5">

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold">
                      Order total
                    </span>

                    <span className="text-2xl font-bold tracking-tight tabular-nums">
                      {total}
                    </span>
                  </div>

                </div>

              </div>

              {/* COD TOTAL */}

              {!cancelled && (
                <div className="border-t border-[#EAEAEA] bg-[#F5F5F5] px-5 py-4 sm:px-6">

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold">
                        Payable on delivery
                      </p>

                      <p className="mt-1 text-[10px] text-[#888]">
                        Cash payment
                      </p>
                    </div>

                    <p className="text-base font-bold tabular-nums">
                      {total}
                    </p>
                  </div>

                </div>
              )}

              {/* ORDER REMINDER */}

              <div className="px-5 py-5 sm:px-6">

                <div className="flex items-start gap-3 rounded-xl bg-[#F7F7F7] p-4">

                  <Truck size={17} className="mt-0.5 shrink-0 text-[#777]" />

                  <p className="text-[11px] leading-5 text-[#777]">
                    Keep your phone available for courier confirmation. You can track your order anytime using your order number and phone.
                  </p>

                </div>

                {/* ACTIONS */}

                <div className="mt-5 space-y-3">

                  {!cancelled && (
                    <Link
                      to={trackHref}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#DDDDDD] bg-white px-4 py-3 text-sm font-semibold transition hover:border-black hover:bg-[#F8F8F8]"
                    >
                      <Truck size={16} />
                      Track this order
                    </Link>
                  )}

                  {canCancel && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={cancelling}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#EAEAEA] px-4 py-3 text-sm font-semibold text-[#777] transition hover:border-[#9B3939] hover:text-[#9B3939] disabled:opacity-50"
                    >
                      <XCircle size={16} />
                      {cancelling ? 'Cancelling...' : 'Cancel order'}
                    </button>
                  )}

                  <Link
                    to="/shop"
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#333]"
                  >
                    <ShoppingBag size={16} />
                    Continue shopping
                    <ArrowRight size={15} />
                  </Link>

                  <Link
                    to="/contact"
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#EAEAEA] px-4 py-3 text-sm font-semibold text-[#555] transition hover:bg-[#F7F7F7]"
                  >
                    <Headphones size={16} />
                    Need help?
                  </Link>

                </div>
              </div>

            </section>

            {/* BRAND CARD */}

            <section className={`${card} p-6 text-center`}>

              <p className="font-display text-xl font-bold tracking-[0.2em]">
                ZAVRÉNO
              </p>

              <div className="mx-auto my-4 h-px w-12 bg-[#DDDDDD]" />

              <p className="text-xs leading-6 text-[#888]">
                Thoughtfully designed.
                <br />
                Made for everyday confidence.
              </p>

            </section>

          </aside>
        </div>
      </div>
    </main>
  );
}
