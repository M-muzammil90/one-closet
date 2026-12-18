import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Search } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_FLOW, type OrderStatus } from '../../types';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';
import {
  cn,
  formatPrice,
  formatShortDate,
  getOrderItemVariantLabel,
  ORDER_STATUS_META,
} from '../../utils/format';

export function AdminOrdersPage() {
  const settings = useCmsStore((s) => s.settings);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminApi
      .listOrders({ limit: 200 })
      .then((items) => {
        if (active) setOrders(items);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Could not load orders.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const st = o.orderStatus || o.status;
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      const city = o.shippingAddress?.city || o.city || '';
      return (
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q) ||
        String(o.phone || '').toLowerCase().includes(q) ||
        String(city).toLowerCase().includes(q)
      );
    });
  }, [orders, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Orders</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Live customer orders stored in MongoDB Atlas.
        </p>
      </div>

      {error && (
        <div className="border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E6E1] bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order number, customer, phone, or city..."
            className="mz-input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="mz-input sm:w-48"
          aria-label="Filter orders by status"
        >
          <option value="all">All statuses</option>
          {ORDER_STATUS_FLOW.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_META[st].label}
            </option>
          ))}
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E6E6E1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#ECECE7] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#666663]">
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">City</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Items</th>
              <th className="px-4 py-3 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <PageLoader variant="inline" delayMs={0} label="Loading orders…" />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No orders found.
                </td>
              </tr>
            ) : (
              filtered.map((order) => {
                const oid = String(order._id || order.id);
                const st = order.orderStatus || order.status || 'order_placed';
                const meta = (ORDER_STATUS_META as any)[st] || {
                  label: st === 'cancelled' ? 'Cancelled' : st,
                  toneClass: st === 'cancelled' ? 'text-[#8B2E2E] bg-[#FDF5F5] border-[#E6C7C7]' : '',
                };
                return (
                  <tr key={oid} className="hover:bg-[#F5F5F2]/40">
                    <td className="px-4 py-3 font-mono">
                      <Link
                        to={`/admin/orders/${oid}`}
                        className="font-medium text-[#171717] underline-offset-4 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#666663]">{formatShortDate(order.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#171717]">{order.customerName}</p>
                      <p className="text-[11px] text-[#666663]">{order.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-[#444441]">{order.shippingAddress?.city || order.city || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={cn('inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-medium', meta.toneClass)}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {(order.items || []).reduce((s: number, i: any) => s + (i.quantity || 0), 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#171717] tabular-nums">
                      {formatPrice(order.total || 0, settings)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const [order, setOrder] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    setLoading(true);
    setError('');
    adminApi
      .getOrder(orderId)
      .then((item) => {
        if (!active) return;
        setOrder(item);
        setCourierName(item?.courierName || '');
        setTrackingNumber(item?.trackingNumber || '');
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, 'Order not found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) {
    return <div className="p-10 text-center text-sm text-[#666663]">Loading order details…</div>;
  }

  if (!order) {
    return (
      <div className="border border-[#E8E8E5] p-10 text-center">
        <p className="text-sm text-[#666663]">{error || 'Order not found.'}</p>
        <Link to="/admin/orders" className="mt-3 inline-block text-xs underline">
          Back to Orders
        </Link>
      </div>
    );
  }

  const oid = String(order._id || order.id);
  const currentStatus = (order.orderStatus || order.status || 'order_placed') as string;
  const currentIdx = ORDER_STATUS_FLOW.indexOf(currentStatus as OrderStatus);
  const isCancelled = currentStatus === 'cancelled';

  const handleStatusChange = async (status: string) => {
    try {
      setUpdating(true);
      const updated = await adminApi.updateOrderStatus(oid, {
        status,
        note: statusNote.trim() || undefined,
        courierName: courierName.trim() || undefined,
        trackingNumber: trackingNumber.trim() || undefined,
      });
      setOrder(updated);
      setStatusNote('');
      const label = (ORDER_STATUS_META as any)[status]?.label || status;
      pushToast(`Updated ${order.orderNumber} to ${label}.`, 'olive');
    } catch (e) {
      pushToast(getErrorMessage(e, 'Failed to update order status.'), 'error');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/admin/orders" className="text-xs text-[#666663] hover:text-[#171717]">
            &larr; Back to Orders
          </Link>
          <h1 className="mt-1 font-mono text-2xl font-medium text-[#171717]">
            {order.orderNumber}
          </h1>
          <p className="text-xs text-[#666663]">
            Placed {formatShortDate(order.createdAt)} · Cash on Delivery · {isCancelled ? 'Cancelled' : ((ORDER_STATUS_META as any)[currentStatus]?.label || currentStatus)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/order-confirmation/${oid}`}
            state={{ order }}
            className="inline-flex h-9 items-center bg-[#171717] px-3.5 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            View / Print Receipt
          </Link>
          <Link
            to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
            className="inline-flex h-9 items-center border border-[#E8E8E5] px-3.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            View on Tracking Page
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="border border-[#E8E8E5] p-5">
            <h2 className="font-display text-sm font-medium text-[#171717]">Order Items</h2>
            <ul className="mt-4 divide-y divide-[#E8E8E5]">
              {(order.items || []).map((item: any, idx: number) => {
                const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
                const lineTotal = Number(item.lineTotal ?? unitPrice * (item.quantity || 1));
                return (
                  <li key={`${item.sku}-${idx}`} className="flex items-center gap-4 py-3.5 first:pt-0">
                    <div className="h-18 w-14 shrink-0 overflow-hidden bg-[#F5F5F2]">
                      <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#171717]">{item.title}</p>
                      <p className="text-xs text-[#666663]">
                        {item.color} / {getOrderItemVariantLabel(item)} ·{' '}
                        <span className="font-mono">{item.sku}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#666663] tabular-nums">
                        {formatPrice(unitPrice, settings)} × {item.quantity}
                      </p>
                    </div>
                    <p className="text-sm font-medium text-[#171717] tabular-nums">
                      {formatPrice(lineTotal, settings)}
                    </p>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-[#E8E8E5] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#666663]">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(order.subtotal || 0, settings)}</dd>
              </div>
              {(order.discount || 0) > 0 && (
                <div className="flex justify-between text-[#343B2E]">
                  <dt>Discount ({order.coupon?.code || order.couponCode})</dt>
                  <dd className="tabular-nums">− {formatPrice(order.discount, settings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#666663]">Shipping</dt>
                <dd className="tabular-nums">
                  {(order.shippingFee || 0) === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E8E8E5] pt-2.5 text-base font-medium text-[#171717]">
                <dt>Total (COD)</dt>
                <dd className="tabular-nums">{formatPrice(order.total || 0, settings)}</dd>
              </div>
            </dl>
          </section>

          <section className="border border-[#E8E8E5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-medium text-[#171717]">
                  Fulfillment Status Pipeline
                </h2>
                <p className="mt-1 text-xs text-[#666663]">
                  Select a stage to update order status in MongoDB and notify the customer via email.
                </p>
              </div>
              {!isCancelled && currentStatus !== 'delivered' && (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleStatusChange('cancelled')}
                  className="h-8 border border-[#E6C7C7] px-3 text-xs font-medium text-[#8B2E2E] hover:bg-[#FDF5F5] disabled:opacity-50"
                >
                  Cancel Order &amp; Restore Stock
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="Courier (e.g. TCS, Leopards)"
                className="mz-input text-xs"
              />
              <input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="Tracking number"
                className="mz-input font-mono text-xs"
              />
              <input
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Optional status note"
                className="mz-input text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ORDER_STATUS_FLOW.map((step, idx) => {
                const active = step === currentStatus;
                const passed = !isCancelled && idx <= currentIdx;
                return (
                  <button
                    key={step}
                    type="button"
                    disabled={updating || isCancelled}
                    onClick={() => handleStatusChange(step)}
                    className={cn(
                      'flex items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors disabled:opacity-60',
                      active
                        ? 'border-[#343B2E] bg-[#343B2E] font-medium text-white'
                        : passed
                        ? 'border-[#CBD3C2] bg-[#F1F4EE] text-[#171717]'
                        : 'border-[#E8E8E5] bg-white text-[#444441] hover:border-[#171717]'
                    )}
                  >
                    <span>
                      {idx + 1}. {ORDER_STATUS_META[step].label}
                    </span>
                    {passed && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <div className="border border-[#E8E8E5] p-5 text-sm space-y-2">
            <h2 className="font-display text-sm font-medium text-[#171717]">Customer</h2>
            <p className="font-medium text-[#171717]">{order.customerName}</p>
            <p className="text-xs text-[#444441]">{order.email}</p>
            <p className="text-xs text-[#444441]">{order.phone}</p>
          </div>
          <div className="border border-[#E8E8E5] p-5 text-sm space-y-2">
            <h2 className="font-display text-sm font-medium text-[#171717]">Delivery Address</h2>
            <p className="text-xs leading-relaxed text-[#444441]">{order.shippingAddress?.line1 || order.address}</p>
            <p className="text-xs text-[#444441]">{order.shippingAddress?.city || order.city}</p>
            {order.notes && (
              <p className="border-t border-[#E8E8E5] pt-2 text-xs text-[#666663]">
                Note: {order.notes}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
