
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Printer,
  ShieldCheck,
  ShoppingBag,
  Truck,
  ArrowRight,
  CreditCard,
} from 'lucide-react';

import { BrandImage } from '../../components/common/BrandImage';
import { Seo } from '../../components/common/Seo';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import {
  ORDER_STATUS_META,
  cn,
  formatPrice,
  formatShortDate,
  getOrderItemVariantLabel,
} from '../../utils/format';
import { api } from '../../services/api';

const primaryButton =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#171717] px-7 text-xs font-semibold uppercase tracking-wider text-white transition-all duration-300 hover:bg-[#3B4535]';

const secondaryButton =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-7 text-xs font-semibold uppercase tracking-wider text-[#171717] transition-all duration-300 hover:border-[#171717]';

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();

  const stateOrder = (location.state as any)?.order;
  const orders = useShopStore((s) => s.orders);
  const user = useShopStore((s) => s.user);
  const settings = useCmsStore((s) => s.settings);

  const [fetched, setFetched] = useState<any | null>(null);

  const local =
    stateOrder ||
    orders.find(
      (o: any) =>
        String(o._id || o.id) === String(orderId) ||
        String(o.orderNumber) === String(orderId)
    );

  const order = local || fetched;

  useEffect(() => {
    if (local || !orderId) return;

    if (user) {
      api
        .get(`/orders/my/${orderId}`)
        .then((r) => setFetched(r.data?.data?.item || null))
        .catch(() => {});
      return;
    }

    try {
      const raw = sessionStorage.getItem('zavreno.last_order');
      if (!raw) return;

      const saved = JSON.parse(raw);

      if (
        saved?.orderId === String(orderId) &&
        saved?.intentId &&
        saved?.checkoutToken
      ) {
        api
          .get(`/checkout/status/${saved.intentId}`, {
            params: { token: saved.checkoutToken },
          })
          .then((r) => {
            if (r.data?.data?.order) {
              setFetched(r.data.data.order);
            }
          })
          .catch(() => {});
      }
    } catch {
      // Ignore session storage errors
    }
  }, [local, orderId, user]);

  if (!order) {
    return (
      <main className="min-h-[75vh] bg-white px-4 py-20">
        <Seo
          title="Order Confirmation"
          description="Your order confirmation receipt."
          noindex
        />

        <div className="mx-auto max-w-lg rounded-3xl border border-[#EAEAE7] bg-white px-7 py-12 text-center shadow-[0_15px_50px_-35px_rgba(0,0,0,0.15)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F6F6F3]">
            <Package className="h-7 w-7 text-[#343B2E]" strokeWidth={1.5} />
          </div>

          <h1 className="mt-6 font-display text-3xl font-medium text-[#171717]">
            Order Confirmation
          </h1>

          <p className="mt-3 text-sm leading-7 text-[#777773]">
            We couldn't load your order here. Please check your email
            confirmation or track your order.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/track-order" className={primaryButton}>
              Track Order
            </Link>
            <Link to="/shop" className={secondaryButton}>
              Continue Shopping
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const brandName = 'ZAVRENO';

  const statusKey =
    order.status || order.orderStatus || 'order_placed';

  const statusMeta = (ORDER_STATUS_META as any)[statusKey] || {
    label: statusKey,
    description: '',
  };

  const items = (order.items || []) as any[];

  const itemCount = items.reduce(
    (sum: number, item: any) => sum + Number(item.quantity || 0),
    0
  );

  const firstName = String(order.customerName || 'Customer')
    .trim()
    .split(/\s+/)[0];

  const placedAt = order.createdAt || order.placedAt;
  const orderDate = formatShortDate(placedAt);
  const orderTime = formatTime(placedAt);

  const coupon = order.coupon?.code || order.couponCode;

  const trackingUrl =
    `/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`;

  const isDelivered = statusKey === 'delivered';
  const isShipped = ['shipped', 'out_for_delivery', 'delivered'].includes(
    statusKey
  );

  const isProcessing = [
    'processing',
    'confirmed',
    'packed',
    'shipped',
    'out_for_delivery',
    'delivered',
  ].includes(statusKey);

  const steps = [
    {
      title: 'Order Confirmed',
      description: 'Your order has been received.',
      icon: CheckCircle2,
      complete: true,
    },
    {
      title: 'Preparing Order',
      description: 'Your items are being prepared.',
      icon: Package,
      complete: isProcessing,
    },
    {
      title: 'On Its Way',
      description: 'Your parcel is with the courier.',
      icon: Truck,
      complete: isShipped,
    },
    {
      title: 'Delivered',
      description: 'Enjoy your ZAVRENO purchase.',
      icon: Check,
      complete: isDelivered,
    },
  ];

  const totals = [
    {
      label: 'Subtotal',
      value: formatPrice(order.subtotal || 0, settings),
    },
    ...((order.discount || 0) > 0
      ? [
          {
            label: coupon ? `Discount (${coupon})` : 'Discount',
            value: `-${formatPrice(order.discount, settings)}`,
            discount: true,
          },
        ]
      : []),
    {
      label: 'Shipping',
      value:
        (order.shippingFee || 0) === 0
          ? 'Free'
          : formatPrice(order.shippingFee, settings),
    },
  ];

  return (
    <main className="min-h-screen bg-[#FAFAF9] py-7 sm:py-10 lg:py-14 print:bg-white print:py-0">
      <Seo
        title={`Order ${order.orderNumber || 'Confirmation'}`}
        description="Private ZAVRENO order confirmation receipt."
        noindex
      />

      <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6">

        {/* TOP BRAND BAR */}

        <header className="flex items-center justify-between border-b border-[#EAEAE7] pb-5">
          <Link
            to="/"
            className="font-display text-2xl font-bold tracking-[0.19em] text-[#171717] sm:text-3xl"
          >
            ZAVRENO
          </Link>

          <div className="text-right">
            <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[#999994]">
              Customer Service
            </p>
            <p className="mt-1 text-xs font-medium text-[#171717]">
              Order Receipt
            </p>
          </div>
        </header>

        {/* SUCCESS HERO */}

        <section className="overflow-hidden rounded-3xl border border-[#EAEAE7] bg-white shadow-[0_15px_45px_-35px_rgba(0,0,0,0.14)]">
          <div className="px-5 py-9 text-center sm:px-10 sm:py-12">
            <div className="mx-auto flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[#F0F3ED] text-[#343B2E]">
              <Check className="h-8 w-8" strokeWidth={2} />
            </div>

            <span className="mt-6 inline-flex rounded-full border border-[#DDE4D8] bg-[#F7F9F5] px-4 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#343B2E]">
              {statusMeta.label}
            </span>

            <h1 className="mt-4 font-display text-3xl font-medium tracking-tight text-[#171717] sm:text-4xl lg:text-5xl">
              Thank You, {firstName}.
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#777773]">
              Your order has been successfully placed. We appreciate
              your choice and look forward to delivering your
              ZAVRENO essentials.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#777773]">
              <span>Order No.</span>
              <span className="font-mono font-semibold text-[#171717]">
                #{order.orderNumber}
              </span>
              <span className="text-[#D5D5D0]">|</span>
              <span>{orderDate}</span>
              {orderTime && (
                <>
                  <span className="text-[#D5D5D0]">|</span>
                  <span>{orderTime}</span>
                </>
              )}
            </div>

            {order.email && (
              <p className="mt-3 break-all text-xs text-[#999994]">
                Confirmation sent to {order.email}
              </p>
            )}

            <div className="print-hide mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to={trackingUrl} className={primaryButton}>
                <Truck className="h-4 w-4" />
                Track Your Order
                <ArrowRight className="h-4 w-4" />
              </Link>

              <button
                type="button"
                onClick={() => window.print()}
                className={secondaryButton}
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </button>
            </div>
          </div>

          {/* ORDER PROGRESS */}

          <div className="border-t border-[#EEEEEA] px-5 py-7 sm:px-10 sm:py-9">
            <div className="mb-7 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-[#171717]">
                  Order Progress
                </h2>
                <p className="mt-1 text-[11px] text-[#999994]">
                  Follow your purchase journey
                </p>
              </div>

              <span className="rounded-full bg-[#F6F6F3] px-3 py-1 text-[10px] font-medium text-[#55554F]">
                {statusMeta.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-y-7 sm:grid-cols-4 sm:gap-3">
              {steps.map((step, index) => {
                const Icon = step.icon;

                return (
                  <div key={step.title} className="relative">
                    {index !== 3 && (
                      <div
                        className={cn(
                          'absolute left-10 right-[-8px] top-5 hidden h-px sm:block',
                          step.complete ? 'bg-[#343B2E]' : 'bg-[#E9E9E5]'
                        )}
                      />
                    )}

                    <div
                      className={cn(
                        'relative flex h-10 w-10 items-center justify-center rounded-full border',
                        step.complete
                          ? 'border-[#343B2E] bg-[#343B2E] text-white'
                          : 'border-[#E6E6E2] bg-white text-[#A6A69F]'
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.8} />
                    </div>

                    <p className="mt-3 text-xs font-semibold text-[#171717]">
                      {step.title}
                    </p>

                    <p className="mt-1 max-w-[150px] text-[10px] leading-5 text-[#92928B]">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ORDER DETAILS CARD */}

        <article className="overflow-hidden rounded-3xl border border-[#EAEAE7] bg-white shadow-[0_15px_45px_-35px_rgba(0,0,0,0.12)]">

          {/* RECEIPT HEADER */}

          <div className="flex flex-col justify-between gap-4 border-b border-[#EEEEEA] px-5 py-6 sm:flex-row sm:items-center sm:px-8">
            <div>
              <p className="font-display text-2xl font-bold tracking-[0.17em] text-[#171717]">
                ZAVRENO
              </p>
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#999994]">
                Official Order Receipt
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#999994]">
                Reference Number
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#171717]">
                #{order.orderNumber}
              </p>
            </div>
          </div>

          {/* PRODUCT LIST */}

          <div className="px-5 py-7 sm:px-8 sm:py-8">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-[#171717]">
                Your Selection
              </h2>

              <span className="text-[11px] text-[#999994]">
                {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
              </span>
            </div>

            <div className="divide-y divide-[#EEEEEA]">
              {items.map((item: any, idx: number) => {
                const unit = Number(
                  item.unitPrice ??
                    item.price ??
                    (item.lineTotal || 0) /
                      Math.max(1, item.quantity || 1)
                );

                const line = Number(
                  item.lineTotal ?? unit * (item.quantity || 1)
                );

                return (
                  <div
                    key={`${item.sku || item.productId || idx}-${idx}`}
                    className="flex items-center gap-4 py-5 sm:gap-6"
                  >
                    <div className="h-24 w-[76px] shrink-0 overflow-hidden rounded-xl border border-[#EEEEEA] bg-[#F7F7F5] sm:h-28 sm:w-[88px] print:hidden">
                      <BrandImage
                        src={item.image}
                        alt={item.title}
                        preset={item.imagePreset ?? 'center'}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[#171717] sm:text-base">
                        {item.title}
                      </h3>

                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[#777773]">
                        {item.color && (
                          <span className="rounded-full border border-[#EEEEEA] px-2.5 py-1">
                            {item.color}
                          </span>
                        )}

                        {getOrderItemVariantLabel(item) && (
                          <span className="rounded-full border border-[#EEEEEA] px-2.5 py-1">
                            {getOrderItemVariantLabel(item)}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-xs text-[#888881]">
                        Qty: {item.quantity}
                      </p>

                      {item.sku && (
                        <p className="mt-1 font-mono text-[9px] text-[#AAAAA3]">
                          SKU: {item.sku}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums text-[#171717]">
                        {formatPrice(line, settings)}
                      </p>

                      <p className="mt-2 text-[10px] tabular-nums text-[#999994]">
                        {formatPrice(unit, settings)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {order.notes && (
              <div className="mt-5 rounded-xl border border-[#EAEAE7] bg-[#FAFAF9] p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#777773]">
                  Delivery Instructions
                </p>
                <p className="mt-2 text-xs leading-6 text-[#55554F]">
                  {order.notes}
                </p>
              </div>
            )}
          </div>

          {/* DELIVERY AND PAYMENT */}

          <div className="grid gap-5 border-t border-[#EEEEEA] bg-[#FAFAF9] p-5 sm:p-8 md:grid-cols-2">
            <div className="rounded-2xl border border-[#EAEAE7] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F2]">
                  <MapPin className="h-4 w-4 text-[#343B2E]" />
                </div>

                <h3 className="text-xs font-bold uppercase tracking-widest text-[#171717]">
                  Delivery Details
                </h3>
              </div>

              <div className="mt-5">
                <p className="text-sm font-semibold text-[#171717]">
                  {order.customerName}
                </p>

                <p className="mt-2 text-xs leading-6 text-[#777773]">
                  {order.shippingAddress?.line1 || order.address}
                  <br />
                  {order.shippingAddress?.city || order.city}
                </p>

                <p className="mt-3 text-xs font-medium text-[#55554F]">
                  {order.phone}
                </p>

                {order.email && (
                  <p className="mt-1 break-all text-xs text-[#777773]">
                    {order.email}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#EAEAE7] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F2]">
                  <ShieldCheck className="h-4 w-4 text-[#343B2E]" />
                </div>

                <h3 className="text-xs font-bold uppercase tracking-widest text-[#171717]">
                  Payment Information
                </h3>
              </div>

              <p className="mt-5 text-sm font-semibold text-[#171717]">
                Cash on Delivery
              </p>

              <p className="mt-2 text-xs leading-6 text-[#777773]">
                Pay the courier in cash when your parcel arrives.
                No advance payment is required.
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#DDE4D8] bg-[#F6F8F3] px-3 py-1.5">
                <CheckCircle2 className="h-3 w-3 text-[#343B2E]" />
                <span className="text-[10px] font-semibold text-[#343B2E]">
                  {statusMeta.label}
                </span>
              </div>
            </div>
          </div>

          {/* PAYMENT SUMMARY */}

          <div className="border-t border-[#EEEEEA] px-5 py-7 sm:px-8 sm:py-9">
            <div className="ml-auto max-w-md">
              <h3 className="mb-6 text-xs font-bold uppercase tracking-[0.15em] text-[#171717]">
                Payment Summary
              </h3>

              <dl className="space-y-4">
                {totals.map((row: any) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 text-xs"
                  >
                    <dt className="text-[#777773]">{row.label}</dt>
                    <dd
                      className={cn(
                        'font-medium tabular-nums',
                        row.discount
                          ? 'text-[#343B2E]'
                          : 'text-[#171717]'
                      )}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}

                <div className="border-t border-[#EAEAE7] pt-5">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-sm font-bold text-[#171717]">
                      Total Payable
                    </dt>
                    <dd className="font-display text-2xl font-semibold tabular-nums text-[#171717]">
                      {formatPrice(order.total || 0, settings)}
                    </dd>
                  </div>

                  <p className="mt-2 text-right text-[10px] uppercase tracking-wider text-[#999994]">
                    Cash on Delivery
                  </p>
                </div>
              </dl>
            </div>
          </div>

          {/* RECEIPT FOOTER */}

          <footer className="border-t border-[#EEEEEA] bg-[#FAFAF9] px-5 py-7 text-center sm:px-8">
            <p className="font-display text-xl font-bold tracking-[0.2em] text-[#171717]">
              ZAVRENO
            </p>

            <p className="mt-2 text-[9px] uppercase tracking-[0.2em] text-[#999994]">
              Designed for your everyday style
            </p>

            <div className="mx-auto mt-5 h-px max-w-[120px] bg-[#E4E4DF]" />

            <p className="mt-4 text-[10px] text-[#999994]">
              Keep your order number handy for tracking updates.
            </p>

            <p className="mt-2 font-mono text-[10px] text-[#777773]">
              REF: {order.orderNumber}
            </p>
          </footer>
        </article>

        {/* BOTTOM CTA */}

        <section className="print-hide py-4 text-center">
          <Link
            to="/shop"
            className={primaryButton}
          >
            <ShoppingBag className="h-4 w-4" />
            Continue Shopping
            <ArrowRight className="h-4 w-4" />
          </Link>

          <p className="mt-5 text-[9px] font-medium uppercase tracking-[0.2em] text-[#AAAAA3]">
            Thank you for choosing ZAVRENO
          </p>
        </section>
      </div>

      <style>{`
        @media print {
          @page {
            size: auto;
            margin: 12mm;
          }

          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .print-hide {
            display: none !important;
          }

          main {
            background: white !important;
            padding: 0 !important;
          }

          article,
          section {
            box-shadow: none !important;
            break-inside: avoid;
          }
        }
      `}</style>
    </main>
  );
}
