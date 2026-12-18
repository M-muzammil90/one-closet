import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Check, Printer, ShoppingBag, Truck } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_META, formatPrice, formatShortDate, getOrderItemVariantLabel } from '../../utils/format';
import { api } from '../../services/api';
import { Seo } from '../../components/common/Seo';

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
    // try authenticated fetch by id
    if (user) {
      api.get(`/orders/my/${orderId}`).then((r) => setFetched(r.data?.data?.item || null)).catch(() => {});
    }
  }, [local, orderId, user]);

  if (!order) {
    return (
      <div className="mz-container py-20 text-center">
        <Seo title="Order Confirmation" description="Your order confirmation receipt." noindex />
        <h1 className="font-display text-2xl font-medium text-[#171717]">Order confirmation</h1>
        <p className="mt-2 text-sm text-[#666663]">
          We couldn&apos;t load this order in this browser session. If you just placed it, check your email confirmation or use Track Order.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/track-order" className="inline-flex h-10 items-center rounded-lg bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]">Track Order</Link>
          <Link to="/shop" className="inline-flex h-10 items-center rounded-lg border border-[#E8E8E5] px-6 text-xs font-medium text-[#171717] hover:border-[#171717]">Shop</Link>
        </div>
      </div>
    );
  }

  const statusKey = (order as any).status || (order as any).orderStatus || 'order_placed';
  const statusMeta = (ORDER_STATUS_META as any)[statusKey] || { label: statusKey, description: '' };
  const items = (order.items || []) as any[];
  const itemCount = items.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);

  return (
    <div className="bg-[#F5F5F2]/65 py-8 md:py-12 print:bg-white print:py-0">
      <Seo
        title={`Order ${order.orderNumber || 'Confirmation'}`}
        description="Private order confirmation receipt."
        noindex
      />
      <div className="mz-container max-w-3xl">
        <div className="print-hide mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E8E5] bg-white px-5 py-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#343B2E] text-white"><Check className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-medium text-[#626B55]">Order Placed Successfully</p>
              <h1 className="font-display text-lg font-medium text-[#171717]">Receipt #{order.orderNumber}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E8E8E5] bg-white px-3.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"><Printer className="h-3.5 w-3.5" /><span>Print Receipt</span></button>
            <Link to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"><Truck className="h-3.5 w-3.5" /><span>Track Order</span></Link>
          </div>
        </div>

        <article className="overflow-hidden rounded-xl border border-[#E8E8E5] bg-white shadow-sm print:rounded-none print:border-[#D8D8D2] print:shadow-none">
          <div className="border-b border-dashed border-[#D8D8D2] bg-[#FAFAFA] px-6 py-6 sm:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="font-display text-2xl font-semibold uppercase tracking-[0.22em] text-[#171717]">{settings.brandName}</p>
                <p className="mt-1 text-xs text-[#666663]">{settings.tagline}</p>
                <p className="mt-2 text-xs text-[#666663]">{[(settings as any).studioCity || (settings as any).city, (settings as any).contactEmail || (settings as any).supportEmail, (settings as any).contactPhone || (settings as any).supportPhone].filter(Boolean).join(' • ')}</p>
              </div>
              <div className="sm:text-right">
                <span className="inline-block rounded-full border border-[#D7DDD0] bg-[#ECECE7] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#343B2E]">Order Receipt</span>
                <p className="mt-2 font-mono text-sm font-semibold text-[#171717] tabular-nums">{order.orderNumber}</p>
                <p className="mt-0.5 text-xs text-[#666663] tabular-nums">{formatShortDate(order.createdAt || order.placedAt)}{formatTime(order.createdAt || order.placedAt) ? ` at ${formatTime(order.createdAt || order.placedAt)}` : ''}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 border-b border-dashed border-[#D8D8D2] px-6 py-5 text-sm sm:grid-cols-3 sm:px-8">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">Customer</p>
              <p className="mt-1.5 font-medium text-[#171717]">{order.customerName}</p>
              <p className="mt-0.5 text-xs text-[#444441] tabular-nums">{order.phone}</p>
              <p className="mt-0.5 break-all text-xs text-[#444441]">{order.email}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">Delivery Address</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#171717]">{order.shippingAddress?.line1 || order.address}</p>
              <p className="mt-0.5 text-xs font-medium text-[#444441]">{order.shippingAddress?.city || order.city}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">Payment &amp; Status</p>
              <p className="mt-1.5 text-xs font-medium text-[#171717]">Cash on Delivery (COD)</p>
              <p className="mt-1 inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium text-[#343B2E] border-[#D7DDD0] bg-[#F1F4EE]">{statusMeta.label}</p>
            </div>
          </div>

          <div className="px-6 py-5 sm:px-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#666663]">Itemized Summary ({itemCount} {itemCount === 1 ? 'item' : 'items'})</h2>
              <span className="font-mono text-[11px] text-[#777777]">Currency: {settings.currencyCode}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead><tr className="border-b border-[#E8E8E5] text-[11px] uppercase tracking-[0.08em] text-[#666663]"><th className="py-2.5 pr-3 font-medium">Item</th><th className="px-2 py-2.5 text-center font-medium">Qty</th><th className="px-2 py-2.5 text-right font-medium">Unit</th><th className="py-2.5 pl-3 text-right font-medium">Amount</th></tr></thead>
                <tbody className="divide-y divide-[#F0F0EC]">
                  {items.map((item: any, idx: number) => {
                    const unit = Number(item.unitPrice ?? item.price ?? (item.lineTotal || 0) / Math.max(1, item.quantity || 1));
                    const line = Number(item.lineTotal ?? unit * (item.quantity || 1));
                    return (
                      <tr key={`${item.sku || item.productId || idx}-${idx}`}>
                        <td className="py-3 pr-3"><div className="flex items-center gap-3"><div className="hidden h-12 w-9 shrink-0 overflow-hidden rounded bg-[#F5F5F2] sm:block print:hidden"><BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} /></div><div className="min-w-0"><p className="font-medium text-[#171717]">{item.title}</p><p className="mt-0.5 text-[11px] text-[#666663]">{item.color} / {getOrderItemVariantLabel(item)} <span className="font-mono text-[#777777]">({item.sku})</span></p></div></div></td>
                        <td className="px-2 py-3 text-center font-mono text-[#171717] tabular-nums">{item.quantity}</td>
                        <td className="px-2 py-3 text-right font-mono text-[#444441] tabular-nums whitespace-nowrap">{formatPrice(unit, settings)}</td>
                        <td className="py-3 pl-3 text-right font-mono font-medium text-[#171717] tabular-nums whitespace-nowrap">{formatPrice(line, settings)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {order.notes && <div className="mt-4 rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] px-3.5 py-2.5 text-xs text-[#444441]"><span className="font-medium text-[#171717]">Delivery Note: </span>{order.notes}</div>}
          </div>

          <div className="border-t border-dashed border-[#D8D8D2] bg-[#FAFAFA]/70 px-6 py-5 sm:px-8">
            <dl className="ml-auto max-w-xs space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#444441]"><dt>Subtotal</dt><dd className="font-mono tabular-nums">{formatPrice(order.subtotal || 0, settings)}</dd></div>
              {(order.discount || 0) > 0 && <div className="flex items-center justify-between text-[#343B2E]"><dt>Discount{(order.coupon?.code || order.couponCode) ? ` (${order.coupon?.code || order.couponCode})` : ''}</dt><dd className="font-mono tabular-nums">-{formatPrice(order.discount, settings)}</dd></div>}
              <div className="flex items-center justify-between text-[#444441]"><dt>Shipping</dt><dd className="font-mono tabular-nums">{(order.shippingFee || 0) === 0 ? 'Free' : formatPrice(order.shippingFee, settings)}</dd></div>
              <div className="flex items-center justify-between border-t border-[#171717] pt-2.5 text-sm font-semibold text-[#171717]"><dt>Total Payable (COD)</dt><dd className="font-mono text-base tabular-nums">{formatPrice(order.total || 0, settings)}</dd></div>
            </dl>
          </div>

          <div className="border-t border-dashed border-[#D8D8D2] px-6 py-4 text-center sm:px-8">
            <p className="font-mono text-[11px] tracking-[0.08em] text-[#444441]">REF: {order.orderNumber} • CASH ON DELIVERY</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#666663]">A confirmation email will be sent to {order.email}. Keep your order number for tracking.</p>
          </div>
        </article>

        <div className="print-hide mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to="/shop" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E8E8E5] bg-white px-5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"><ShoppingBag className="h-3.5 w-3.5" /><span>Continue Shopping</span></Link>
        </div>
      </div>
    </div>
  );
}

