import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Search } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_FLOW, type OrderStatus } from '../../types';
import {
  cn,
  formatPrice,
  formatShortDate,
  getOrderItemVariantLabel,
  ORDER_STATUS_META,
} from '../../utils/format';

export function AdminOrdersPage() {
  const orders = useShopStore((s) => s.orders);
  const settings = useCmsStore((s) => s.settings);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Orders</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Local demonstration orders including seeded samples and orders created via checkout.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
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
        </select>
      </div>

      <div className="overflow-x-auto border border-[#E8E8E5]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]">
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
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No orders found.
                </td>
              </tr>
            ) : (
              filtered.map((order) => (
                <tr key={order.id} className="hover:bg-[#F5F5F2]/40">
                  <td className="px-4 py-3 font-mono">
                    <Link
                      to={`/admin/orders/${order.id}`}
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
                  <td className="px-4 py-3 text-[#444441]">{order.city}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-block border px-2 py-0.5 text-[11px] font-medium',
                        ORDER_STATUS_META[order.status].toneClass
                      )}
                    >
                      {ORDER_STATUS_META[order.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {order.items.reduce((s, i) => s + i.quantity, 0)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-[#171717] tabular-nums">
                    {formatPrice(order.total, settings)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orders = useShopStore((s) => s.orders);
  const updateOrderStatus = useShopStore((s) => s.updateOrderStatus);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const order = orders.find((o) => o.id === id);

  if (!order) {
    return (
      <div className="border border-[#E8E8E5] p-10 text-center">
        <p className="text-sm text-[#666663]">Order not found in local demo state.</p>
        <Link to="/admin/orders" className="mt-3 inline-block text-xs underline">
          Back to Orders
        </Link>
      </div>
    );
  }

  const currentIdx = ORDER_STATUS_FLOW.indexOf(order.status);

  const handleStatusChange = (status: OrderStatus) => {
    updateOrderStatus(order.id, status);
    pushToast(`Updated ${order.orderNumber} to ${ORDER_STATUS_META[status].label}.`, 'olive');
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
            Placed {formatShortDate(order.createdAt)} · Local demonstration order · Cash on Delivery
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/order-confirmation/${order.id}`}
            className="inline-flex h-9 items-center bg-[#171717] px-3.5 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            View / Print Receipt
          </Link>
          <Link
            to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone)}`}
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
              {order.items.map((item, idx) => (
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
                      {formatPrice(item.price, settings)} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-[#171717] tabular-nums">
                    {formatPrice(item.price * item.quantity, settings)}
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-[#E8E8E5] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#666663]">Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(order.subtotal, settings)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[#343B2E]">
                  <dt>Discount ({order.couponCode})</dt>
                  <dd className="tabular-nums">− {formatPrice(order.discount, settings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#666663]">Shipping</dt>
                <dd className="tabular-nums">
                  {order.shippingFee === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E8E8E5] pt-2.5 text-base font-medium text-[#171717]">
                <dt>Total (COD)</dt>
                <dd className="tabular-nums">{formatPrice(order.total, settings)}</dd>
              </div>
            </dl>
          </section>

          <section className="border border-[#E8E8E5] p-5">
            <h2 className="font-display text-sm font-medium text-[#171717]">
              Fulfillment Status Pipeline
            </h2>
            <p className="mt-1 text-xs text-[#666663]">
              Select a stage to update local demo tracking immediately.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ORDER_STATUS_FLOW.map((step, idx) => {
                const active = step === order.status;
                const passed = idx <= currentIdx;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => handleStatusChange(step)}
                    className={cn(
                      'flex items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors',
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
            <p className="text-xs leading-relaxed text-[#444441]">{order.address}</p>
            <p className="text-xs text-[#444441]">{order.city}</p>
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
