import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Check, MapPin, Package, Printer, ShoppingBag, Truck, Wallet } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { Seo } from '../../components/common/Seo';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_META, formatPrice, formatShortDate, getOrderItemVariantLabel } from '../../utils/format';
import { api } from '../../services/api';

/* ---------- Soft neutral design ---------- */
const card = 'rounded-2xl border border-neutral-200 bg-white';
const softBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-5 text-sm font-medium text-neutral-700 hover:bg-neutral-100';
const darkBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-neutral-800 px-6 text-sm font-medium text-white hover:bg-neutral-700';
const blockTitle = 'flex items-center gap-2 text-sm font-semibold text-neutral-800';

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
    }
  }, [local, orderId, user]);

  if (!order) {
    return (
      <div className="mz-container py-16 text-center sm:py-24">
        <Seo title="Order Confirmation" description="Your order confirmation receipt." noindex />
        <div className={`${card} mx-auto max-w-md p-8`}>
          <Package className="mx-auto h-9 w-9 text-neutral-400" strokeWidth={1.5} />
          <h1 className="mt-4 font-display text-2xl font-medium text-neutral-800">Order confirmation</h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-500">
            We couldn&apos;t load this order in this browser session. If you just placed it, check
            your email confirmation or track your order below.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link to="/track-order" className={darkBtn}>Track Order</Link>
            <Link to="/shop" className={softBtn}>Continue Shopping</Link>
          </div>
        </div>
      </div>
    );
  }

  const brandName = (settings.brandName || 'ZEVRANO').trim();
  const statusKey = (order as any).status || (order as any).orderStatus || 'order_placed';
  const statusMeta = (ORDER_STATUS_META as any)[statusKey] || { label: statusKey, description: '' };
  const items = (order.items || []) as any[];
  const itemCount = items.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
  const firstName = String(order.customerName || 'Customer').trim().split(/\s+/)[0];
  const orderDate = formatShortDate(order.createdAt || order.placedAt);
  const orderTime = formatTime(order.createdAt || order.placedAt);
  const total = formatPrice(order.total || 0, settings);
  const couponCode = order.coupon?.code || order.couponCode;

  const steps = [
    { icon: Check, title: 'Order Received', text: 'Verified & reserved in our studio inventory.', done: true },
    { icon: Truck, title: 'Packing & Dispatch', text: 'Quality checked & handed to courier within 24–48 hrs.', done: false },
    { icon: Wallet, title: 'Pay Cash on Delivery', text: `Pay ${total} in cash when your parcel arrives.`, done: false },
  ];

  const row = (label: string, value: string) => (
    <div className="flex items-center justify-between text-neutral-600">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );

  return (
    <div className="bg-neutral-50 py-8 text-neutral-800 sm:py-12 print:bg-white print:py-0">
      <Seo title={`Order ${order.orderNumber || 'Confirmation'}`} description="Private order confirmation receipt." noindex />

      <div className="mz-container max-w-3xl space-y-5">
        {/* Thank you */}
        <section className={`${card} p-6 text-center sm:p-8`}>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
            <Check className="h-6 w-6" strokeWidth={2.2} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-medium sm:text-3xl">Thank you, {firstName}</h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-500">
            Your order is confirmed. Placed on {orderDate}
            {orderTime ? ` at ${orderTime}` : ''}. A confirmation copy has been sent to{' '}
            <span className="break-all font-medium text-neutral-800">{order.email}</span>.
          </p>
          <div className="print-hide mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Link
              to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
              className={darkBtn}
            >
              <Truck className="h-4 w-4" />
              Track Order
            </Link>
            <button type="button" onClick={() => window.print()} className={softBtn}>
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
          </div>

          <ol className="mt-8 grid grid-cols-1 gap-4 border-t border-neutral-100 pt-6 text-left sm:grid-cols-3 sm:text-center">
            {steps.map(({ icon: Icon, title, text, done }) => (
              <li key={title} className="flex gap-3 sm:block">
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    done ? 'bg-neutral-800 text-white' : 'bg-neutral-100 text-neutral-500'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-medium sm:mt-2">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Receipt */}
        <article className={`${card} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-800 px-6 py-5 text-white [-webkit-print-color-adjust:exact] [print-color-adjust:exact]">
            <div>
              <img
                src={settings.logo || '/assets/brand/zavreno-logo-white.png'}
                alt={brandName}
                className="h-7 w-auto object-contain"
              />
              <p className="mt-1.5 text-xs text-white/60">{settings.tagline}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/60">Official receipt</p>
              <p className="font-mono text-sm font-semibold tabular-nums">{order.orderNumber}</p>
            </div>
          </div>

          <div className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
              <h2 className="text-sm font-semibold">
                Items ordered ({itemCount} {itemCount === 1 ? 'item' : 'items'})
              </h2>
              <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">
                {statusMeta.label}
              </span>
            </div>

            <ul className="divide-y divide-neutral-100">
              {items.map((item: any, idx: number) => {
                const unit = Number(
                  item.unitPrice ?? item.price ?? (item.lineTotal || 0) / Math.max(1, item.quantity || 1)
                );
                const line = Number(item.lineTotal ?? unit * (item.quantity || 1));
                return (
                  <li key={`${item.sku || item.productId || idx}-${idx}`} className="flex gap-4 py-4">
                    <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-neutral-100 print:hidden">
                      <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {item.color} · {getOrderItemVariantLabel(item)} · Qty {item.quantity}
                      </p>
                      {item.sku && <p className="mt-1 font-mono text-[11px] text-neutral-400">SKU: {item.sku}</p>}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-semibold">{formatPrice(line, settings)}</p>
                      <p className="mt-1 text-xs text-neutral-400">
                        {formatPrice(unit, settings)} × {item.quantity}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            {order.notes && (
              <div className="rounded-lg bg-neutral-50 px-4 py-3 text-xs text-neutral-600">
                <span className="font-semibold text-neutral-800">Delivery note: </span>
                {order.notes}
              </div>
            )}

            <dl className="mt-4 space-y-2.5 border-t border-neutral-200 pt-4 text-sm">
              {row('Subtotal', formatPrice(order.subtotal || 0, settings))}
              {(order.discount || 0) > 0 &&
                row(`Discount${couponCode ? ` (${couponCode})` : ''}`, `-${formatPrice(order.discount, settings)}`)}
              {row('Shipping', (order.shippingFee || 0) === 0 ? 'Free' : formatPrice(order.shippingFee, settings))}
              <div className="flex items-center justify-between border-t border-neutral-200 pt-3 font-semibold">
                <dt>Total payable (COD)</dt>
                <dd className="text-lg tabular-nums">{total}</dd>
              </div>
            </dl>
            <p className="mt-2 text-right text-xs text-neutral-400">Currency: {settings.currencyCode}</p>
          </div>

          <div className="grid grid-cols-1 gap-6 border-t border-neutral-200 bg-neutral-50 p-6 sm:grid-cols-2">
            <div>
              <h3 className={blockTitle}>
                <MapPin className="h-4 w-4 text-neutral-400" />
                Delivery details
              </h3>
              <div className="mt-2 space-y-1 text-sm text-neutral-600">
                <p className="font-medium text-neutral-800">{order.customerName}</p>
                <p>{order.shippingAddress?.line1 || order.address}</p>
                <p>{order.shippingAddress?.city || order.city}</p>
                <p className="tabular-nums">{order.phone}</p>
                <p className="break-all">{order.email}</p>
              </div>
            </div>
            <div>
              <h3 className={blockTitle}>
                <Wallet className="h-4 w-4 text-neutral-400" />
                Payment method
              </h3>
              <p className="mt-2 text-sm font-medium">Cash on Delivery (COD)</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-500">
                No advance online payment taken. Pay the courier when your parcel is delivered.
              </p>
            </div>
          </div>

          <p className="border-t border-neutral-200 px-6 py-4 text-center text-xs leading-relaxed text-neutral-500">
            Keep your order number <span className="font-medium text-neutral-800">{order.orderNumber}</span> and
            phone number handy for tracking updates.
          </p>
        </article>

        <div className="print-hide flex justify-center">
          <Link to="/shop" className={`${softBtn} w-full sm:w-auto`}>
            <ShoppingBag className="h-4 w-4" />
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}