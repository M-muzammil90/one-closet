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

  const label = 'mb-1.5 block text-xs font-medium text-[#1F1F1F]';

  return (
    <div className="bg-white">
      <Seo title="Track Order" description="Track your ZEVRANO order status." canonicalPath="/track-order" noindex />
      <section className="border-b border-[#EAEAEA] bg-[#F7F7F7] py-8 md:py-12">
        <div className="mz-container text-center">
          <h1 className="font-display text-2xl font-medium tracking-tight text-[#1F1F1F] sm:text-3xl md:text-4xl">Track Your Order</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[#6B6B6B]">Enter your ZEVRANO order number and the phone number used at checkout.</p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-4">
            <form onSubmit={handleSubmit} className="rounded-2xl border border-[#EAEAEA] bg-white p-5 sm:p-6 lg:sticky lg:top-24">
              <h2 className="font-display text-lg font-medium text-[#1F1F1F]">Find your order</h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <div>
                  <label htmlFor="track-order-number" className={label}>Order Number</label>
                  <input id="track-order-number" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="e.g. MZ-1024" className="mz-input w-full" required />
                </div>
                <div>
                  <label htmlFor="track-phone" className={label}>Phone Number</label>
                  <input id="track-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" className="mz-input w-full" required />
                </div>
                {error && <div role="alert" className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-3 py-2 text-xs text-[#8B2E2E] sm:col-span-2 lg:col-span-1">{error}</div>}
                <button type="submit" disabled={loading} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1F1F1F] text-sm font-medium text-white transition-colors hover:bg-[#444444] disabled:opacity-60 sm:col-span-2 lg:col-span-1">
                  <Search className="h-3.5 w-3.5" /><span>{loading ? 'Searching…' : 'Track Order'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="min-w-0 lg:col-span-8">
            {order ? (
              <div className="rounded-2xl border border-[#EAEAEA] bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAEAEA] pb-4">
                  <div className="min-w-0">
                    <h2 className="break-all font-display text-xl font-medium text-[#1F1F1F] sm:text-2xl">{order.orderNumber}</h2>
                    <p className="mt-1 text-xs text-[#6B6B6B]">Placed {formatLongDate(order.placedAt || order.createdAt)}</p>
                  </div>
                  <span className="inline-flex rounded-full bg-[#1F1F1F] px-4 py-1.5 text-xs font-medium text-white">
                    {(ORDER_STATUS_META as any)[order.orderStatus]?.label || order.orderStatus}
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-medium text-[#1F1F1F]">Status Timeline</h3>
                    <ul className="mt-4">
                      {timeline.map((step, i) => (
                        <li key={step.status} className="relative flex gap-3 pb-5 last:pb-0">
                          {i < timeline.length - 1 && (
                            <span className={`absolute left-3 top-6 h-[calc(100%-1.5rem)] w-px ${timeline[i + 1].done ? 'bg-[#1F1F1F]' : 'bg-[#E4E4E4]'}`} />
                          )}
                          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${step.done ? 'border-[#1F1F1F] bg-[#1F1F1F] text-white' : 'border-[#DCDCDC] bg-white text-transparent'}`}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className={`text-sm ${step.done ? 'font-medium text-[#1F1F1F]' : 'text-[#777777]'}`}>{step.label}</p>
                            <p className="text-xs text-[#6B6B6B]">{step.timestamp || (step.done ? 'Recorded' : 'Pending')}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="h-fit rounded-2xl bg-[#FAFAFA] p-4">
                    <h3 className="text-sm font-medium text-[#1F1F1F]">Items</h3>
                    <ul className="mt-3 space-y-2 text-sm">
                      {(order.items || []).map((item: any, idx: number) => (
                        <li key={idx} className="flex justify-between gap-3 border-b border-[#EAEAEA] pb-2 last:border-b-0">
                          <span className="min-w-0 break-words text-[#444444]">{item.title} <span className="text-[#777777]">({item.color}/{getOrderItemVariantLabel(item)}) × {item.quantity}</span></span>
                          <span className="shrink-0 tabular-nums text-[#1F1F1F]">{formatPrice((item.lineTotal ?? item.unitPrice * item.quantity) || 0, settings)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex justify-between border-t border-[#DCDCDC] pt-3 text-sm">
                      <span className="text-[#6B6B6B]">Total (COD)</span>
                      <span className="font-medium tabular-nums text-[#1F1F1F]">{formatPrice(order.total || 0, settings)}</span>
                    </div>
                    {order.courierName && <p className="mt-4 break-all text-xs text-[#6B6B6B]">Courier: <span className="text-[#1F1F1F]">{order.courierName}</span>{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</p>}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCDCDC] bg-[#FAFAFA] p-8 text-center">
                <PackageSearch className="h-8 w-8 text-[#777777]" />
                <h3 className="mt-3 font-display text-lg font-medium text-[#1F1F1F]">No order selected</h3>
                <p className="mt-1.5 max-w-sm text-sm text-[#6B6B6B]">Enter your order details to see live status.</p>
                <Link to="/shop" className="mt-5 inline-flex h-11 items-center rounded-full border border-[#DCDCDC] bg-white px-6 text-xs font-medium text-[#1F1F1F] hover:border-[#1F1F1F]">Continue shopping</Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}