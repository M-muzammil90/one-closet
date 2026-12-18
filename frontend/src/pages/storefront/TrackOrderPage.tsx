import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, PackageSearch, Search } from 'lucide-react';
import { formatLongDate, formatPrice, getOrderItemVariantLabel, ORDER_STATUS_META } from '../../utils/format';
import { trackOrder } from '../../services/order.service';
import { getErrorMessage } from '../../services/api';
import { useCmsStore } from '../../store/useCmsStore';
import { Seo } from '../../components/common/Seo';

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const settings = useCmsStore((s) => s.settings);
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState(searchParams.get('phone') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<any | null>(null);

  useEffect(() => {
    const o = searchParams.get('order');
    const p = searchParams.get('phone');
    if (o && p) {
      setOrderNumber(o);
      setPhone(p);
      setLoading(true);
      setError('');
      trackOrder(o.trim(), p.trim())
        .then((res) => setOrder(res))
        .catch((err) => setError(getErrorMessage(err, 'No order was found. Check the order number and phone number.')))
        .finally(() => setLoading(false));
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const result = await trackOrder(orderNumber.trim(), phone.trim());
      setOrder(result);
    } catch (err) {
      setError(getErrorMessage(err, 'No order was found. Check the order number and phone number.'));
    } finally {
      setLoading(false);
    }
  };

  const timeline = useMemo(() => {
    if (!order) return [];
    const flow = ['order_placed','confirmed','processing','packed','shipped','out_for_delivery','delivered'] as const;
    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    const st = order.orderStatus || order.status || 'order_placed';
    if (st === 'cancelled') {
      const cancelMatch = history.find((h: any) => h.status === 'cancelled');
      return [
        {
          status: 'order_placed',
          label: 'Order Placed',
          done: true,
          timestamp: order.createdAt ? formatLongDate(order.createdAt) : null,
          note: '',
        },
        {
          status: 'cancelled',
          label: 'Cancelled',
          done: true,
          timestamp: cancelMatch?.at ? formatLongDate(cancelMatch.at) : null,
          note: cancelMatch?.note || '',
        },
      ];
    }
    const currentIdx = flow.indexOf(st);
    return flow.map((status, idx) => {
      const match = history.find((h: any) => h.status === status);
      return {
        status,
        label: (ORDER_STATUS_META as any)[status]?.label || status,
        done: idx <= currentIdx && currentIdx >= 0,
        timestamp: (match?.at || match?.timestamp) ? formatLongDate(match.at || match.timestamp) : (idx === 0 && (order.createdAt || order.placedAt) ? formatLongDate(order.createdAt || order.placedAt) : null),
        note: match?.note || '',
      };
    });
  }, [order]);

  return (
    <div className="bg-white">
      <Seo title="Track Order" description="Track your ZEVRANO order status." canonicalPath="/track-order" noindex />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
        <div className="mz-container">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#666663]">Order Support</p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#171717]">Track Your Order</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#444441]">Enter your ZEVRANO order number and the phone number used at checkout.</p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E8E8E5] bg-white p-5 sm:p-6">
              <h2 className="font-display text-lg font-medium text-[#171717]">Find your order</h2>
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="track-order-number" className="mb-1.5 block text-xs font-medium text-[#171717]">Order Number</label>
                  <input id="track-order-number" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="e.g. MZ-1024" className="mz-input" required />
                </div>
                <div>
                  <label htmlFor="track-phone" className="mb-1.5 block text-xs font-medium text-[#171717]">Phone Number</label>
                  <input id="track-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" className="mz-input" required />
                </div>
                {error && <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-3 py-2 text-xs text-[#8B2E2E]">{error}</div>}
                <button type="submit" disabled={loading} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#171717] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#343B2E] disabled:opacity-60">
                  <Search className="h-3.5 w-3.5" /><span>{loading ? 'Searching…' : 'Track Order'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-7">
            {order ? (
              <div className="rounded-2xl border border-[#E8E8E5] bg-[#F5F5F2]/40 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E8E5] pb-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">Order Found</p>
                    <h2 className="mt-1 font-display text-2xl font-medium text-[#171717]">{order.orderNumber}</h2>
                    <p className="mt-1 text-xs text-[#666663]">Placed {formatLongDate(order.placedAt || order.createdAt)}</p>
                  </div>
                  <span className={`inline-flex border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] ${(ORDER_STATUS_META as any)[order.orderStatus]?.toneClass || ''}`}>
                    {(ORDER_STATUS_META as any)[order.orderStatus]?.label || order.orderStatus}
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-[#666663]">Status Timeline</h3>
                    <ul className="mt-3 space-y-3">
                      {timeline.map((step) => (
                        <li key={step.status} className="flex gap-3">
                          <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${step.done ? 'border-[#343B2E] bg-[#343B2E] text-white' : 'border-[#D4D4D1] bg-white text-transparent'}`}>
                            <CheckCircle2 className="h-3 w-3" />
                          </span>
                          <div>
                            <p className={`text-sm ${step.done ? 'font-medium text-[#171717]' : 'text-[#777777]'}`}>{step.label}</p>
                            <p className="text-[11px] text-[#666663]">{step.timestamp || (step.done ? 'Recorded' : 'Pending')}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-[#666663]">Items</h3>
                    <ul className="mt-3 space-y-2 text-sm">
                      {(order.items || []).map((item: any, idx: number) => (
                        <li key={idx} className="flex justify-between gap-3 border-b border-[#E8E8E5] pb-2 last:border-b-0">
                          <span className="text-[#444441]">{item.title} <span className="text-[#777777]">({item.color}/{getOrderItemVariantLabel(item)}) × {item.quantity}</span></span>
                          <span className="tabular-nums text-[#171717]">{formatPrice((item.lineTotal ?? item.unitPrice * item.quantity) || 0, settings)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 border-t border-[#E8E8E5] pt-3 text-sm">
                      <div className="flex justify-between"><span className="text-[#666663]">Total (COD)</span><span className="font-medium text-[#171717] tabular-nums">{formatPrice(order.total || 0, settings)}</span></div>
                    </div>
                    {order.courierName && <p className="mt-4 text-xs text-[#666663]">Courier: <span className="text-[#171717]">{order.courierName}</span>{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</p>}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4D4D1] bg-[#FAFAF8] p-8 text-center">
                <PackageSearch className="h-7 w-7 text-[#777777]" />
                <h3 className="mt-3 font-display text-lg font-medium text-[#171717]">No order selected</h3>
                <p className="mt-1.5 max-w-sm text-sm text-[#666663]">Enter your order details to see live status.</p>
                <Link to="/shop" className="mt-5 inline-flex h-9 items-center rounded-full border border-[#E8E8E5] bg-white px-4 text-xs font-medium text-[#171717] hover:border-[#171717]">Continue shopping</Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
