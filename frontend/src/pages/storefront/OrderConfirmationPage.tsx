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
  Wallet,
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

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(date);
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
      if (saved?.orderId === String(orderId) && saved?.intentId && saved?.checkoutToken) {
        api
          .get(`/checkout/status/${saved.intentId}`, { params: { token: saved.checkoutToken } })
          .then((r) => {
            if (r.data?.data?.order) setFetched(r.data.data.order);
          })
          .catch(() => {});
      }
    } catch {
      // ignore storage errors
    }
  }, [local, orderId, user]);

  if (!order) {
    return (
      <div className="mz-container py-16 text-center sm:py-24">
        <Seo title="Order Confirmation" description="Your order confirmation receipt." noindex />
        <div className="mx-auto max-w-md rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-7 sm:p-9">
          <Package className="mx-auto h-9 w-9 text-[#666663]" strokeWidth={1.5} />
          <h1 className="mt-4 font-display text-2xl font-medium text-[#171717]">
            Order confirmation
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#666663]">
            We couldn&apos;t load this order in this browser session. If you just placed it, check
            your email confirmation or track your order below.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to="/track-order"
              className="inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
            >
              Track Order
            </Link>
            <Link
              to="/shop"
              className="inline-flex h-10 items-center justify-center rounded-full border border-[#D4D6CE] bg-white px-6 text-xs font-medium text-[#171717] hover:border-[#171717]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const brandName = (settings.brandName || 'ZEVRANO').trim();
  const statusKey = (order as any).status || (order as any).orderStatus || 'order_placed';
  const statusMeta = (ORDER_STATUS_META as any)[statusKey] || {
    label: statusKey,
    description: '',
  };
  const items = (order.items || []) as any[];
  const itemCount = items.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
  const firstName = String(order.customerName || 'Customer').trim().split(/\s+/)[0];
  const orderDate = formatShortDate(order.createdAt || order.placedAt);
  const orderTime = formatTime(order.createdAt || order.placedAt);

  return (
    <div className="bg-[#F6F6F3] py-6 sm:py-10 md:py-12 print:bg-white print:py-0">
      <Seo
        title={`Order ${order.orderNumber || 'Confirmation'}`}
        description="Private order confirmation receipt."
        noindex
      />

      <div className="mz-container max-w-4xl space-y-5 sm:space-y-6">
        {/* 1. Clear Confirmation Hero Banner */}
        <section className="rounded-2xl border border-[#E4E4DF] bg-white p-5 shadow-[0_12px_32px_-24px_rgba(23,23,23,0.18)] sm:p-7 print:shadow-none">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#343B2E] text-white sm:h-12 sm:w-12">
                <Check className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-[#F1F4EE] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#343B2E]">
                    {statusMeta.label}
                  </span>
                  <span className="font-mono text-xs font-medium text-[#666663] tabular-nums">
                    #{order.orderNumber}
                  </span>
                </div>
                <h1 className="mt-1.5 font-display text-xl font-medium tracking-[-0.015em] text-[#171717] sm:text-2xl">
                  Thank you, {firstName}. Your order is confirmed.
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[#666663] sm:text-sm">
                  Placed on {orderDate}
                  {orderTime ? ` at ${orderTime}` : ''}. A confirmation copy has been sent to{' '}
                  <span className="font-medium text-[#171717] break-all">{order.email}</span>.
                </p>
              </div>
            </div>

            <div className="print-hide flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#D4D6CE] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Receipt</span>
              </button>
              <Link
                to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Track Order</span>
              </Link>
            </div>
          </div>

          {/* Clear 3-Step Visual Progress for Customer Clarity */}
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#F0F0EC] pt-5 sm:grid-cols-3">
            <div className="flex items-start gap-3 rounded-xl bg-[#FAFAF8] p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#343B2E]" />
              <div>
                <p className="text-xs font-semibold text-[#171717]">1. Order Received</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#666663]">
                  Verified &amp; reserved in our studio inventory.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[#FAFAF8] p-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#666663]" />
              <div>
                <p className="text-xs font-semibold text-[#171717]">2. Packing &amp; Dispatch</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#666663]">
                  Quality checked &amp; handed to courier within 24–48 hrs.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[#FAFAF8] p-3">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[#666663]" />
              <div>
                <p className="text-xs font-semibold text-[#171717]">3. Pay Cash on Delivery</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#666663]">
                  Pay{' '}
                  <span className="font-semibold text-[#171717] tabular-nums">
                    {formatPrice(order.total || 0, settings)}
                  </span>{' '}
                  in cash when your parcel arrives.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Official Brand Receipt Card */}
        <article className="overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white shadow-[0_12px_32px_-24px_rgba(23,23,23,0.16)] print:rounded-none print:border-[#D8D8D2] print:shadow-none">
          {/* Receipt Brand Header */}
          <div className="flex flex-col justify-between gap-3 border-b border-dashed border-[#DFDFDA] bg-[#171717] px-5 py-5 text-white sm:flex-row sm:items-center sm:px-7">
            <div className="flex items-center gap-3">
              <img
                src={settings.logo || '/assets/brand/zavreno-logo-white.png'}
                alt={brandName}
                className="h-7 w-auto object-contain sm:h-8"
              />
              <span className="hidden h-4 w-px bg-white/20 sm:inline-block" aria-hidden="true" />
              <p className="hidden text-xs text-white/70 sm:block">{settings.tagline}</p>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-white/12 pt-3 sm:block sm:border-t-0 sm:pt-0 sm:text-right">
              <span className="inline-block rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#D8C5A3]">
                Official Receipt
              </span>
              <p className="mt-0 font-mono text-sm font-semibold tabular-nums sm:mt-1.5">
                {order.orderNumber}
              </p>
            </div>
          </div>

          {/* Items Ordered (Responsive Cards on Mobile, Clean Rows on Desktop) */}
          <div className="px-5 py-5 sm:px-7 sm:py-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#171717]">
                Items Ordered ({itemCount} {itemCount === 1 ? 'item' : 'items'})
              </h2>
              <span className="font-mono text-[11px] text-[#666663]">
                Currency: {settings.currencyCode}
              </span>
            </div>

            <div className="divide-y divide-[#F0F0EC] rounded-xl border border-[#ECECE7] bg-[#FAFAF8]/60">
              {items.map((item: any, idx: number) => {
                const unit = Number(
                  item.unitPrice ??
                  item.price ??
                  (item.lineTotal || 0) / Math.max(1, item.quantity || 1)
                );
                const line = Number(item.lineTotal ?? unit * (item.quantity || 1));
                return (
                  <div
                    key={`${item.sku || item.productId || idx}-${idx}`}
                    className="flex items-start gap-3.5 p-3.5 sm:items-center sm:gap-4 sm:p-4"
                  >
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E8E8E5] bg-white sm:h-18 sm:w-14 print:hidden">
                      <BrandImage
                        src={item.image}
                        alt={item.title}
                        preset={item.imagePreset ?? 'center'}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#171717]">{item.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#666663]">
                        <span>{item.color}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getOrderItemVariantLabel(item)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#171717]">Qty: {item.quantity}</span>
                      </div>
                      {item.sku && (
                        <p className="mt-1 font-mono text-[10px] text-[#888885]">SKU: {item.sku}</p>
                      )}
                      {/* Mobile price row */}
                      <div className="mt-2 flex items-center justify-between border-t border-[#ECECE7] pt-2 text-xs sm:hidden">
                        <span className="text-[#666663] tabular-nums">
                          {formatPrice(unit, settings)} × {item.quantity}
                        </span>
                        <span className="font-mono font-semibold text-[#171717] tabular-nums">
                          {formatPrice(line, settings)}
                        </span>
                      </div>
                    </div>

                    {/* Desktop right price */}
                    <div className="hidden shrink-0 text-right sm:block">
                      <p className="font-mono text-sm font-semibold text-[#171717] tabular-nums">
                        {formatPrice(line, settings)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#666663] tabular-nums">
                        {formatPrice(unit, settings)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {order.notes && (
              <div className="mt-4 rounded-xl border border-[#E8E8E5] bg-[#FAFAF8] px-4 py-3 text-xs text-[#444441]">
                <span className="font-semibold text-[#171717]">Delivery Note: </span>
                {order.notes}
              </div>
            )}
          </div>

          {/* Delivery Info + Payment Summary Grid */}
          <div className="grid grid-cols-1 gap-5 border-t border-dashed border-[#DFDFDA] bg-[#FAFAF8]/75 px-5 py-5 sm:px-7 sm:py-6 md:grid-cols-12">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:col-span-7">
              <div className="rounded-xl border border-[#E8E8E5] bg-white p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#626B55]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Delivery Details</span>
                </div>
                <p className="mt-2.5 text-sm font-medium text-[#171717]">{order.customerName}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#444441]">
                  {order.shippingAddress?.line1 || order.address}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#171717]">
                  {order.shippingAddress?.city || order.city}
                </p>
                <p className="mt-2 font-mono text-xs text-[#666663] tabular-nums">{order.phone}</p>
                <p className="mt-0.5 break-all text-xs text-[#666663]">{order.email}</p>
              </div>

              <div className="rounded-xl border border-[#E8E8E5] bg-white p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#626B55]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Payment Method</span>
                </div>
                <p className="mt-2.5 text-sm font-medium text-[#171717]">Cash on Delivery (COD)</p>
                <p className="mt-1 text-xs leading-relaxed text-[#666663]">
                  No advance online payment taken. Pay the courier when your parcel is delivered.
                </p>
                <div className="mt-3 inline-flex items-center rounded-full border border-[#D7DDD0] bg-[#F1F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#343B2E]">
                  Status: {statusMeta.label}
                </div>
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="rounded-xl border border-[#E8E8E5] bg-white p-4 md:col-span-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666663]">
                Payment Summary
              </h3>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-[#444441]">
                  <dt>Subtotal</dt>
                  <dd className="font-mono tabular-nums">
                    {formatPrice(order.subtotal || 0, settings)}
                  </dd>
                </div>
                {(order.discount || 0) > 0 && (
                  <div className="flex items-center justify-between text-[#343B2E]">
                    <dt>
                      Discount
                      {order.coupon?.code || order.couponCode
                        ? ` (${order.coupon?.code || order.couponCode})`
                        : ''}
                    </dt>
                    <dd className="font-mono tabular-nums">
                      -{formatPrice(order.discount, settings)}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between text-[#444441]">
                  <dt>Shipping</dt>
                  <dd className="font-mono tabular-nums">
                    {(order.shippingFee || 0) === 0
                      ? 'Free'
                      : formatPrice(order.shippingFee, settings)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-[#171717] pt-3 text-sm font-semibold text-[#171717]">
                  <dt>Total Payable (COD)</dt>
                  <dd className="font-mono text-base tabular-nums">
                    {formatPrice(order.total || 0, settings)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Receipt Footer */}
          <div className="border-t border-[#ECECE7] bg-white px-5 py-4 text-center sm:px-7">
            <p className="font-mono text-[11px] tracking-[0.08em] text-[#444441]">
              REF: {order.orderNumber} · CASH ON DELIVERY
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#666663]">
              Keep your order number <span className="font-medium text-[#171717]">{order.orderNumber}</span>{' '}
              and phone number handy for tracking updates.
            </p>
          </div>
        </article>

        {/* Bottom Continue Shopping Action */}
        <div className="print-hide flex flex-col items-center justify-center gap-3 pt-1 sm:flex-row">
          <Link
            to="/shop"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#D4D6CE] bg-white px-6 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717] sm:w-auto"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
