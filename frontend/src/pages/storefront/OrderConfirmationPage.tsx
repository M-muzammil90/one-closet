import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Check, Printer, Truck } from 'lucide-react';

import { BrandImage } from '../../components/common/BrandImage';
import { Seo } from '../../components/common/Seo';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_META, cn, formatPrice, formatShortDate, getOrderItemVariantLabel } from '../../utils/format';
import { api } from '../../services/api';

const page = "min-h-screen bg-white text-[#171717] font-['Poppins',sans-serif]";
const primary = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#171717] px-5 text-sm font-medium text-white hover:bg-[#3A3A3A]';
const secondary = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#DCDCDC] px-5 text-sm font-medium hover:border-[#171717]';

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

  const local = stateOrder || orders.find((o: any) => String(o._id || o.id) === String(orderId) || String(o.orderNumber) === String(orderId));
  const order = local || fetched;

  useEffect(() => {
    if (local || !orderId) return;
    if (user) {
      api.get(`/orders/my/${orderId}`)
        .then((r) => setFetched(r.data?.data?.item || null))
        .catch(() => {});
      return;
    }
    try {
      const raw = sessionStorage.getItem('zavreno.last_order');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved?.orderId === String(orderId) && saved?.intentId && saved?.checkoutToken) {
        api.get(`/checkout/status/${saved.intentId}`, { params: { token: saved.checkoutToken } })
          .then((r) => { if (r.data?.data?.order) setFetched(r.data.data.order); })
          .catch(() => {});
      }
    } catch {
      // Ignore session storage errors
    }
  }, [local, orderId, user]);

  if (!order) {
    return (
      <main className={cn(page, 'px-4 py-20 text-center')}>
        <Seo title="Order Confirmation" description="Your order confirmation receipt." noindex />
        <h1 className="text-2xl font-semibold">Order Confirmation</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#666666]">We couldn't load your order here. Please check your email confirmation or track your order.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/track-order" className={primary}>Track Order</Link>
          <Link to="/shop" className={secondary}>Continue Shopping</Link>
        </div>
      </main>
    );
  }

  const statusKey: string = order.status || order.orderStatus || 'order_placed';
  const statusLabel = (ORDER_STATUS_META as any)[statusKey]?.label || statusKey;
  const isStopped = /cancel|return|refund/i.test(statusKey);
  const items = (order.items || []) as any[];
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const firstName = String(order.customerName || 'Customer').trim().split(/\s+/)[0];
  const placedAt = order.createdAt || order.placedAt;
  const orderTime = formatTime(placedAt);
  const coupon = order.coupon?.code || order.couponCode;
  const trackingUrl = `/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`;

  // Har status ka step number
  const reached = statusKey === 'delivered' ? 3
    : ['shipped', 'out_for_delivery'].includes(statusKey) ? 2
    : ['processing', 'confirmed', 'packed'].includes(statusKey) ? 1
    : 0;
  const steps = ['Order placed', 'Preparing', 'On its way', 'Delivered'];

  const totals = [
    ['Subtotal', formatPrice(order.subtotal || 0, settings)],
    ...((order.discount || 0) > 0 ? [[coupon ? `Discount (${coupon})` : 'Discount', `-${formatPrice(order.discount, settings)}`]] : []),
    ['Shipping', (order.shippingFee || 0) === 0 ? 'Free' : formatPrice(order.shippingFee, settings)],
  ];

  const facts = [
    ['Order number', `#${order.orderNumber}`],
    ['Date', `${formatShortDate(placedAt)}${orderTime ? `, ${orderTime}` : ''}`],
    ['Payment', 'Cash on Delivery'],
    ['Total', formatPrice(order.total || 0, settings)],
  ];

  return (
    <main className={cn(page, 'px-4 py-10 sm:py-14 print:px-0 print:py-0')}>
      <Seo title={`Order ${order.orderNumber || 'Confirmation'}`} description="Private ZAVRENO order confirmation receipt." noindex />

      <div className="mx-auto max-w-5xl">
        <p className="mb-4 hidden text-xl font-bold tracking-[.2em] print:block">ZAVRENO</p>

        <header className="text-center">
          {!isStopped && (
            <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#171717] text-white ring-8 ring-[#F2F2F2] print:hidden">
              <Check className="h-7 w-7" strokeWidth={2.5} />
            </span>
          )}
          <h1 className="text-2xl font-semibold sm:text-4xl">{isStopped ? `Order ${statusLabel}` : `Thank you, ${firstName}`}</h1>
          {order.email && <p className="mt-3 break-all text-sm text-[#666666]">Confirmation sent to {order.email}</p>}
        </header>

        <article className="mt-8 overflow-hidden rounded-2xl border border-[#E5E5E5] shadow-[0_20px_50px_-35px_rgba(0,0,0,.3)] print:shadow-none">
          <dl className="grid grid-cols-2 gap-5 bg-[#171717] p-5 text-white sm:grid-cols-4 sm:p-8 print:bg-white print:text-black">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs opacity-60">{label}</dt>
                <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          {!isStopped && (
            <ol aria-label="Order progress" className="print-hide grid grid-cols-4 px-2 pt-8 text-center sm:px-8">
              {steps.map((step, i) => (
                <li key={step} aria-current={i === reached ? 'step' : undefined} className="relative">
                  {i > 0 && <span aria-hidden="true" className={cn('absolute right-1/2 top-[13px] h-0.5 w-full', i <= reached ? 'bg-[#171717]' : 'bg-[#E5E5E5]')} />}
                  <span className={cn('relative mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium', i <= reached ? 'bg-[#171717] text-white' : 'border border-[#DDDDDD] bg-white text-[#999999]')}>
                    {i < reached ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <p className="mt-2 px-1 text-[11px] sm:text-xs">{step}</p>
                </li>
              ))}
            </ol>
          )}

          <div className="print-hide flex flex-col gap-3 p-5 sm:flex-row sm:justify-center">
            <Link to={trackingUrl} className={primary}><Truck className="h-4 w-4" />Track order</Link>
            <button type="button" onClick={() => window.print()} className={secondary}><Printer className="h-4 w-4" />Print receipt</button>
          </div>

          <div className="grid border-t border-[#E5E5E5] md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] print:block">
          <section className="min-w-0 p-5 sm:p-8">
            <h2 className="font-semibold">Items ({itemCount})</h2>
            <ul className="divide-y divide-[#EEEEEE]">
              {items.map((item, i) => {
                const unit = Number(item.unitPrice ?? item.price ?? (item.lineTotal || 0) / Math.max(1, item.quantity || 1));
                const line = Number(item.lineTotal ?? unit * (item.quantity || 1));
                return (
                  <li key={`${item.sku || item.productId || i}-${i}`} className="flex items-center gap-4 py-4">
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F5F5F5] print:hidden">
                      <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium">{item.title}</h3>
                      <p className="mt-1 text-xs text-[#777777]">{[item.color, getOrderItemVariantLabel(item)].filter(Boolean).join(', ')}</p>
                      <p className="mt-1 text-xs text-[#777777]">{item.quantity} × {formatPrice(unit, settings)}</p>
                      {item.sku && <p className="mt-1 text-[11px] text-[#999999]">SKU: {item.sku}</p>}
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(line, settings)}</p>
                  </li>
                );
              })}
            </ul>

          </section>

          <aside className="border-t border-[#E5E5E5] bg-[#FAFAFA] p-5 sm:p-8 md:border-l md:border-t-0 print:bg-white">
            <h2 className="font-semibold">Payment summary</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {totals.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-[#666666]">{label}</dt>
                  <dd className="tabular-nums">{value}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t border-[#E5E5E5] pt-3 text-lg font-semibold">
                <dt>Total payable</dt>
                <dd className="tabular-nums">{formatPrice(order.total || 0, settings)}</dd>
              </div>
            </dl>

            <h2 className="mt-8 border-t border-[#E5E5E5] pt-6 font-semibold">Delivering to</h2>
            <address className="mt-2 break-words text-sm not-italic leading-7 text-[#555555]">
              <strong className="text-[#171717]">{order.customerName}</strong><br />
              {order.shippingAddress?.line1 || order.address}<br />
              {order.shippingAddress?.city || order.city}<br />
              {order.phone}
            </address>
            {order.notes && <p className="mt-3 rounded-lg bg-[#F7F7F7] p-3 text-sm text-[#555555]">Note: {order.notes}</p>}
          </aside>
          </div>
        </article>

        <div className="print-hide mt-8 text-center">
          <Link to="/shop" className="text-sm font-medium underline underline-offset-4">Continue shopping</Link>
        </div>
      </div>

      <style>{`
        @media print {
          @page { size: auto; margin: 12mm; }
          body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print-hide { display: none !important; }
          li, address { break-inside: avoid; }
        }
      `}</style>
    </main>
  );
}