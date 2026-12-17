import { Link, useParams } from 'react-router-dom';
import { Check, Printer, ShoppingBag, Truck } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import {
  ORDER_STATUS_META,
  formatPrice,
  formatShortDate,
  getOrderItemVariantLabel,
} from '../../utils/format';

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
  const orders = useShopStore((s) => s.orders);
  const settings = useCmsStore((s) => s.settings);

  const order = orders.find((o) => o.id === orderId || o.orderNumber === orderId);

  if (!order) {
    return (
      <div className="mz-container py-20 text-center">
        <h1 className="font-display text-2xl font-medium text-[#171717]">Receipt not found</h1>
        <p className="mt-2 text-sm text-[#666663]">
          No local demonstration order matches this reference in your current browser storage.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  const statusMeta = ORDER_STATUS_META[order.status];
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="bg-[#F5F5F2]/65 py-8 md:py-12 print:bg-white print:py-0">
      <div className="mz-container max-w-3xl">
        {/* Top confirmation action bar (hidden when printing) */}
        <div className="print-hide mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E8E5] bg-white px-5 py-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#343B2E] text-white">
              <Check className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#626B55]">Local Demonstration Order Recorded</p>
              <h1 className="font-display text-lg font-medium text-[#171717]">
                Receipt #{order.orderNumber}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E8E8E5] bg-white px-3.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Receipt</span>
            </button>
            <Link
              to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Track Order</span>
            </Link>
          </div>
        </div>

        {/* Printable Order Receipt Document */}
        <article className="overflow-hidden rounded-xl border border-[#E8E8E5] bg-white shadow-sm print:rounded-none print:border-[#D8D8D2] print:shadow-none">
          {/* Brand Header Strip */}
          <div className="border-b border-dashed border-[#D8D8D2] bg-[#FAFAFA] px-6 py-6 sm:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="font-display text-2xl font-semibold uppercase tracking-[0.22em] text-[#171717]">
                  {settings.brandName}
                </p>
                <p className="mt-1 text-xs text-[#666663]">{settings.tagline}</p>
                <p className="mt-2 text-xs text-[#666663]">
                  {settings.studioCity} • {settings.contactEmail} • {settings.contactPhone}
                </p>
              </div>

              <div className="sm:text-right">
                <span className="inline-block rounded-full border border-[#D7DDD0] bg-[#ECECE7] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#343B2E]">
                  Order Receipt (Demo)
                </span>
                <p className="mt-2 font-mono text-sm font-semibold text-[#171717] tabular-nums">
                  {order.orderNumber}
                </p>
                <p className="mt-0.5 text-xs text-[#666663] tabular-nums">
                  {formatShortDate(order.createdAt)}
                  {formatTime(order.createdAt) ? ` at ${formatTime(order.createdAt)}` : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Customer, Delivery & Payment Details */}
          <div className="grid grid-cols-1 gap-6 border-b border-dashed border-[#D8D8D2] px-6 py-5 text-sm sm:grid-cols-3 sm:px-8">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">
                Customer
              </p>
              <p className="mt-1.5 font-medium text-[#171717]">{order.customerName}</p>
              <p className="mt-0.5 text-xs text-[#444441] tabular-nums">{order.phone}</p>
              <p className="mt-0.5 break-all text-xs text-[#444441]">{order.email}</p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">
                Delivery Address
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#171717]">{order.address}</p>
              <p className="mt-0.5 text-xs font-medium text-[#444441]">{order.city}</p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#666663]">
                Payment &amp; Status
              </p>
              <p className="mt-1.5 text-xs font-medium text-[#171717]">Cash on Delivery (COD)</p>
              <p className="mt-1 inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium text-[#343B2E] border-[#D7DDD0] bg-[#F1F4EE]">
                {statusMeta.label}
              </p>
            </div>
          </div>

          {/* Itemized Receipt Lines */}
          <div className="px-6 py-5 sm:px-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#666663]">
                Itemized Summary ({itemCount} {itemCount === 1 ? 'item' : 'items'})
              </h2>
              <span className="font-mono text-[11px] text-[#777777]">Currency: {settings.currencyCode}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8E8E5] text-[11px] uppercase tracking-[0.08em] text-[#666663]">
                    <th className="py-2.5 pr-3 font-medium">Item</th>
                    <th className="px-2 py-2.5 text-center font-medium">Qty</th>
                    <th className="px-2 py-2.5 text-right font-medium">Unit</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0EC]">
                  {order.items.map((item, idx) => (
                    <tr key={`${item.sku}-${idx}`}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="hidden h-12 w-9 shrink-0 overflow-hidden rounded bg-[#F5F5F2] sm:block print:hidden">
                            <BrandImage
                              src={item.image}
                              alt={item.title}
                              preset={item.imagePreset ?? 'center'}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#171717]">{item.title}</p>
                            <p className="mt-0.5 text-[11px] text-[#666663]">
                              {item.color} / {getOrderItemVariantLabel(item)}{' '}
                              <span className="font-mono text-[#777777]">({item.sku})</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-center font-mono text-[#171717] tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#444441] tabular-nums whitespace-nowrap">
                        {formatPrice(item.price, settings)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-medium text-[#171717] tabular-nums whitespace-nowrap">
                        {formatPrice(item.price * item.quantity, settings)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {order.notes && (
              <div className="mt-4 rounded-lg border border-[#E8E8E5] bg-[#FAFAFA] px-3.5 py-2.5 text-xs text-[#444441]">
                <span className="font-medium text-[#171717]">Delivery Note: </span>
                {order.notes}
              </div>
            )}
          </div>

          {/* Receipt Totals */}
          <div className="border-t border-dashed border-[#D8D8D2] bg-[#FAFAFA]/70 px-6 py-5 sm:px-8">
            <dl className="ml-auto max-w-xs space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#444441]">
                <dt>Subtotal</dt>
                <dd className="font-mono tabular-nums">{formatPrice(order.subtotal, settings)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex items-center justify-between text-[#343B2E]">
                  <dt>
                    Discount{order.couponCode ? ` (${order.couponCode})` : ''}
                  </dt>
                  <dd className="font-mono tabular-nums">
                    -{formatPrice(order.discount, settings)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between text-[#444441]">
                <dt>Shipping</dt>
                <dd className="font-mono tabular-nums">
                  {order.shippingFee === 0 ? 'Free' : formatPrice(order.shippingFee, settings)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#171717] pt-2.5 text-sm font-semibold text-[#171717]">
                <dt>Total Payable (COD)</dt>
                <dd className="font-mono text-base tabular-nums">
                  {formatPrice(order.total, settings)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Receipt Footer Note */}
          <div className="border-t border-dashed border-[#D8D8D2] px-6 py-4 text-center sm:px-8">
            <p className="font-mono text-[11px] tracking-[0.08em] text-[#444441]">
              REF: {order.orderNumber} • CASH ON DELIVERY • LOCAL PROTOTYPE RECEIPT
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#666663]">
              Saved in your browser&apos;s local demonstration state only. No payment was processed
              and no courier dispatch was submitted.
            </p>
          </div>
        </article>

        {/* Bottom Continue Shopping Action */}
        <div className="print-hide mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/shop"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E8E8E5] bg-white px-5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
