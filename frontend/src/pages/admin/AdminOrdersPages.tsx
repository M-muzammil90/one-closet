import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ExternalLink, Mail, MapPin, Phone, Printer, Search, Trash2 } from 'lucide-react';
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

/* Black & white status badge (UI only) */
function statusBadgeClass(st: string) {
  if (st === 'delivered') return 'border-black bg-black text-white';
  if (st === 'cancelled') return 'border-neutral-300 bg-neutral-100 text-neutral-500 line-through';
  return 'border-neutral-300 bg-white text-black';
}

function getStatusLabel(st: string) {
  const meta = (ORDER_STATUS_META as any)[st];
  if (meta?.label) return meta.label as string;
  return st === 'cancelled' ? 'Cancelled' : st;
}

export function AdminOrdersPage() {
  const settings = useCmsStore((s) => s.settings);
  const pushToast = useShopStore((s) => s.pushToast);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const handleDeleteOrder = async (order: any) => {
    const id = String(order._id || order.id);
    if (!window.confirm(`Permanently delete order ${order.orderNumber}? This cannot be undone. Inventory will not be changed; its audit history will be retained.`)) return;
    try {
      await adminApi.deleteOrder(id);
      setOrders((current) => current.filter((item) => String(item._id || item.id) !== id));
      pushToast(`Order ${order.orderNumber} permanently deleted.`, 'olive');
    } catch (e) {
      pushToast(getErrorMessage(e, 'Failed to delete order.'), 'error');
    }
  };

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

  /* Quick stats (display only) */
  const stats = useMemo(() => {
    let delivered = 0;
    let cancelled = 0;
    orders.forEach((o) => {
      const st = o.orderStatus || o.status;
      if (st === 'delivered') delivered += 1;
      else if (st === 'cancelled') cancelled += 1;
    });
    return {
      total: orders.length,
      inProgress: orders.length - delivered - cancelled,
      delivered,
      cancelled,
    };
  }, [orders]);

  const statCards = [
    { label: 'Total Orders', value: stats.total, dark: true },
    { label: 'In Progress', value: stats.inProgress, dark: false },
    { label: 'Delivered', value: stats.delivered, dark: false },
    { label: 'Cancelled', value: stats.cancelled, dark: false },
  ];

  const filterTabs = [
    { value: 'all', label: 'All' },
    ...ORDER_STATUS_FLOW.map((st) => ({ value: st as string, label: ORDER_STATUS_META[st].label })),
    { value: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-black">Orders</h1>
          <p className="mt-1 text-sm text-neutral-500">Live customer orders stored in MongoDB Atlas.</p>
        </div>
        <span className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-medium text-black">
          {filtered.length} {filtered.length === 1 ? 'order' : 'orders'} shown
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-black bg-white px-4 py-3 text-xs font-medium text-black">
          {error}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={cn(
              'rounded-2xl border p-4 shadow-xs',
              card.dark ? 'border-black bg-black text-white' : 'border-neutral-200 bg-white text-black'
            )}
          >
            <p
              className={cn(
                'text-[10px] font-semibold uppercase tracking-[0.14em]',
                card.dark ? 'text-white/60' : 'text-neutral-500'
              )}
            >
              {card.label}
            </p>
            <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{loading ? '–' : card.value}</p>
          </div>
        ))}
      </div>

      {/* Search + status filter */}
      <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order number, customer, phone, or city..."
            className="mz-input pl-10"
          />
        </div>
        <div
          className="mz-scroll -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
          aria-label="Filter orders by status"
        >
          {filterTabs.map((tab) => {
            const on = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setStatusFilter(tab.value)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors',
                  on
                    ? 'border-black bg-black text-white'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:border-black hover:text-black'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders table */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                <th className="px-5 py-3.5 font-semibold">Order</th>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold">City</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Items</th>
                <th className="px-5 py-3.5 text-right font-semibold">Total</th>
                <th className="px-5 py-3.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <PageLoader variant="inline" delayMs={0} label="Loading orders…" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center text-sm text-neutral-500">
                    No orders found.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const oid = String(order._id || order.id);
                  const st = order.orderStatus || order.status || 'order_placed';
                  return (
                    <tr key={oid} className="transition-colors hover:bg-neutral-50">
                      <td className="px-5 py-4 font-mono">
                        <Link
                          to={`/admin/orders/${oid}`}
                          className="font-semibold text-black underline-offset-4 hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-neutral-500">
                        {formatShortDate(order.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-black">{order.customerName}</p>
                        <p className="text-[11px] text-neutral-500">{order.phone}</p>
                      </td>
                      <td className="px-5 py-4 text-neutral-700">
                        {order.shippingAddress?.city || order.city || '—'}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap',
                            statusBadgeClass(st)
                          )}
                        >
                          {getStatusLabel(st)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-neutral-700">
                        {(order.items || []).reduce((s: number, i: any) => s + (i.quantity || 0), 0)}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-black tabular-nums">
                        {formatPrice(order.total || 0, settings)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button type="button" aria-label={`Delete order ${order.orderNumber}`} title="Permanently delete order" onClick={() => void handleDeleteOrder(order)} className="rounded-lg p-2 text-neutral-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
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
  const [paymentUpdating, setPaymentUpdating] = useState(false);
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
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-14 text-center shadow-xs">
        <PageLoader variant="inline" delayMs={0} label="Loading order details…" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-14 text-center shadow-xs">
        <p className="text-sm text-neutral-500">{error || 'Order not found.'}</p>
        <Link
          to="/admin/orders"
          className="mt-4 inline-flex h-9 items-center rounded-full bg-black px-5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
        >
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

  const handleConfirmPayment = async () => {
    try {
      setPaymentUpdating(true);
      const updated = await adminApi.confirmOrderPayment(oid);
      setOrder(updated);
      pushToast(`COD payment for ${order.orderNumber} confirmed.`, 'olive');
    } catch (e) {
      pushToast(getErrorMessage(e, 'Could not confirm COD payment.'), 'error');
    } finally {
      setPaymentUpdating(false);
    }
  };

  const customerInitial = (order.customerName || 'C').trim().charAt(0).toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="min-w-0">
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 transition-colors hover:text-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Orders
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-black">{order.orderNumber}</h1>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold',
                statusBadgeClass(currentStatus)
              )}
            >
              {getStatusLabel(currentStatus)}
            </span>
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            Placed {formatShortDate(order.createdAt)} · Cash on Delivery
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/order-confirmation/${oid}`}
            state={{ order }}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-black px-5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
          >
            <Printer className="h-3.5 w-3.5" />
            View / Print Receipt
          </Link>
          <Link
            to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 text-xs font-medium text-black transition-colors hover:border-black"
          >
            View on Tracking Page
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
            <div>
              <h2 className="font-display text-base font-semibold text-black">Cash on Delivery Payment</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Payment status: <span className="font-semibold capitalize text-black">{order.paymentStatus || 'pending'}</span>
                {currentStatus === 'delivered' && order.paymentStatus !== 'paid' && ' · Confirm only after cash collection is verified.'}
              </p>
            </div>
            {currentStatus === 'delivered' && order.paymentStatus !== 'paid' && !isCancelled && (
              <button
                type="button"
                disabled={paymentUpdating}
                onClick={() => void handleConfirmPayment()}
                className="inline-flex h-10 items-center justify-center rounded-full bg-black px-5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-50"
              >
                {paymentUpdating ? 'Confirming…' : 'Confirm cash received'}
              </button>
            )}
          </section>

          {/* Items */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-black">Order Items</h2>
              <span className="text-[11px] text-neutral-500">{(order.items || []).length} line items</span>
            </div>
            <ul className="mt-4 divide-y divide-neutral-100">
              {(order.items || []).map((item: any, idx: number) => {
                const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
                const lineTotal = Number(item.lineTotal ?? unitPrice * (item.quantity || 1));
                return (
                  <li key={`${item.sku}-${idx}`} className="flex items-center gap-4 py-4 first:pt-0">
                    <div className="h-18 w-14 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
                      <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-black">{item.title}</p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {item.color} / {getOrderItemVariantLabel(item)} ·{' '}
                        <span className="font-mono">{item.sku}</span>
                      </p>
                      <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                        {formatPrice(unitPrice, settings)} × {item.quantity}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-black tabular-nums">
                      {formatPrice(lineTotal, settings)}
                    </p>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-5 space-y-2.5 rounded-xl bg-neutral-50 p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-neutral-500">Subtotal</dt>
                <dd className="tabular-nums text-black">{formatPrice(order.subtotal || 0, settings)}</dd>
              </div>
              {(order.discount || 0) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-neutral-500">
                    Discount{' '}
                    <span className="ml-1 rounded-full border border-neutral-300 bg-white px-2 py-0.5 font-mono text-[10px] text-black">
                      {order.coupon?.code || order.couponCode}
                    </span>
                  </dt>
                  <dd className="tabular-nums text-black">− {formatPrice(order.discount, settings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-neutral-500">Shipping</dt>
                <dd className="tabular-nums text-black">
                  {(order.shippingFee || 0) === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-3 text-base font-semibold text-black">
                <dt>Total (COD)</dt>
                <dd className="tabular-nums">{formatPrice(order.total || 0, settings)}</dd>
              </div>
            </dl>
          </section>

          {/* Pipeline */}
          <section className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-black">Fulfillment Status Pipeline</h2>
                <p className="mt-1 max-w-md text-xs text-neutral-500">
                  Select a stage to update order status in MongoDB and notify the customer via email.
                </p>
              </div>
              {!isCancelled && currentStatus !== 'delivered' && (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleStatusChange('cancelled')}
                  className="h-9 rounded-full border border-black px-4 text-xs font-medium text-black transition-colors hover:bg-black hover:text-white disabled:opacity-50"
                >
                  Cancel Order &amp; Restore Stock
                </button>
              )}
            </div>

            {isCancelled && (
              <div className="rounded-xl border border-dashed border-neutral-400 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-700">
                This order has been cancelled. Status stages are locked.
              </div>
            )}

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

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                      'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-xs transition-colors disabled:opacity-50',
                      active
                        ? 'border-black bg-black font-semibold text-white'
                        : passed
                        ? 'border-black bg-white font-medium text-black'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:border-black hover:text-black'
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold',
                          active
                            ? 'border-white/40 text-white'
                            : passed
                            ? 'border-black text-black'
                            : 'border-neutral-300 text-neutral-500'
                        )}
                      >
                        {idx + 1}
                      </span>
                      {ORDER_STATUS_META[step].label}
                    </span>
                    {passed && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <h2 className="font-display text-base font-semibold text-black">Customer</h2>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black text-sm font-semibold text-white">
                {customerInitial}
              </span>
              <p className="min-w-0 truncate text-sm font-semibold text-black">{order.customerName}</p>
            </div>
            <ul className="space-y-2.5 border-t border-neutral-100 pt-4 text-xs text-neutral-700">
              <li className="flex items-center gap-2.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                <span className="min-w-0 truncate">{order.email}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                <span>{order.phone}</span>
              </li>
            </ul>
          </div>

          <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <h2 className="font-display text-base font-semibold text-black">Delivery Address</h2>
            <div className="flex items-start gap-2.5 text-xs text-neutral-700">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <div className="space-y-0.5">
                <p className="leading-relaxed">{order.shippingAddress?.line1 || order.address}</p>
                <p className="font-medium text-black">{order.shippingAddress?.city || order.city}</p>
              </div>
            </div>
            {order.notes && (
              <p className="rounded-xl bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-600">
                <span className="font-semibold text-black">Note:</span> {order.notes}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
