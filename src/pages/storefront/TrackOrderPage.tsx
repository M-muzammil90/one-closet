import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_FLOW, type Order } from '../../types';
import {
  cn,
  formatPrice,
  formatShortDate,
  normalizePhone,
  ORDER_STATUS_META,
} from '../../utils/format';

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const orders = useShopStore((s) => s.orders);
  const settings = useCmsStore((s) => s.settings);

  const [orderInput, setOrderInput] = useState(searchParams.get('order') ?? '');
  const [phoneInput, setPhoneInput] = useState(searchParams.get('phone') ?? '');
  const [matchedOrder, setMatchedOrder] = useState<Order | null>(null);
  const [searched, setSearched] = useState(false);

  const lookup = (orderRef: string, phone: string) => {
    const cleanRef = orderRef.trim().toUpperCase();
    const cleanPhone = normalizePhone(phone);
    setSearched(true);
    if (!cleanRef || !cleanPhone) {
      setMatchedOrder(null);
      return;
    }
    const found = orders.find(
      (o) =>
        o.orderNumber.toUpperCase() === cleanRef &&
        normalizePhone(o.phone) === cleanPhone
    );
    setMatchedOrder(found ?? null);
  };

  useEffect(() => {
    const qOrder = searchParams.get('order');
    const qPhone = searchParams.get('phone');
    if (qOrder && qPhone) {
      lookup(qOrder, qPhone);
    }
  }, [orders]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookup(orderInput, phoneInput);
  };

  const currentStepIndex = matchedOrder
    ? ORDER_STATUS_FLOW.indexOf(matchedOrder.status)
    : -1;

  return (
    <div className="bg-white">
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
        <div className="mz-container max-w-4xl">
          <h1 className="font-display text-3xl font-medium text-[#171717]">Track Order</h1>
          <p className="mt-1.5 text-sm text-[#444441]">
            Enter your Order ID and phone number to view demonstration order progress. Live courier
            tracking is not connected in this frontend-only build.
          </p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container max-w-4xl space-y-8">
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 gap-4 border border-[#E8E8E5] bg-white p-6 sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-5">
              <label htmlFor="track-order-id" className="mb-1.5 block text-xs font-medium text-[#171717]">
                Order ID
              </label>
              <input
                id="track-order-id"
                type="text"
                value={orderInput}
                onChange={(e) => setOrderInput(e.target.value)}
                placeholder="e.g. MZV-2026-1041"
                className="mz-input font-mono"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="track-phone" className="mb-1.5 block text-xs font-medium text-[#171717]">
                Phone Number
              </label>
              <input
                id="track-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="03001234567"
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="h-[42px] w-full bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
              >
                Track Order
              </button>
            </div>
          </form>

          {/* Sample demo references */}
          <div className="text-xs text-[#666663]">
            <span>Sample local demo orders: </span>
            {orders.slice(0, 4).map((sample, idx) => (
              <span key={sample.id}>
                {idx > 0 && <span className="mx-1.5">·</span>}
                <button
                  type="button"
                  onClick={() => {
                    setOrderInput(sample.orderNumber);
                    setPhoneInput(sample.phone);
                    lookup(sample.orderNumber, sample.phone);
                  }}
                  className="font-mono text-[#171717] underline underline-offset-4 hover:text-[#343B2E]"
                >
                  {sample.orderNumber}
                </button>
              </span>
            ))}
          </div>

          {searched && !matchedOrder && (
            <div className="border border-[#E8E8E5] bg-[#F5F5F2]/60 p-8 text-center">
              <p className="font-display text-base font-medium text-[#171717]">
                No matching local demo order found
              </p>
              <p className="mt-1 text-xs text-[#666663]">
                Confirm that both the Order ID and phone number match one of your sample or checkout
                orders.
              </p>
            </div>
          )}

          {matchedOrder && (
            <div className="border border-[#E8E8E5] p-6 md:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E8E5] pb-5">
                <div>
                  <p className="text-xs text-[#626B55]">
                    Sample Tracking Data · Updated {formatShortDate(matchedOrder.statusUpdatedAt)}
                  </p>
                  <h2 className="mt-1 font-mono text-xl font-medium text-[#171717]">
                    {matchedOrder.orderNumber}
                  </h2>
                  <p className="mt-1 text-xs text-[#666663]">
                    {matchedOrder.customerName} · {matchedOrder.city}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs text-[#666663]">Current Status</p>
                  <p className="mt-1 font-display text-base font-medium text-[#343B2E]">
                    {ORDER_STATUS_META[matchedOrder.status].label}
                  </p>
                </div>
              </div>

              {/* 7-step progress timeline */}
              <ol className="space-y-4">
                {ORDER_STATUS_FLOW.map((step, index) => {
                  const completed = index <= currentStepIndex;
                  const isCurrent = index === currentStepIndex;
                  const meta = ORDER_STATUS_META[step];
                  return (
                    <li key={step} className="flex items-start gap-4">
                      <div className="flex flex-col items-center">
                        <span
                          className={cn(
                            'flex h-7 w-7 items-center justify-center border text-xs',
                            completed
                              ? 'border-[#343B2E] bg-[#343B2E] text-white'
                              : 'border-[#D8D8D2] bg-white text-[#777777]'
                          )}
                        >
                          {completed ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <span className="font-mono text-[11px]">{index + 1}</span>
                          )}
                        </span>
                        {index < ORDER_STATUS_FLOW.length - 1 && (
                          <span
                            className={cn(
                              'mt-1 h-7 w-px',
                              index < currentStepIndex ? 'bg-[#343B2E]' : 'bg-[#E8E8E5]'
                            )}
                          />
                        )}
                      </div>
                      <div className="pt-0.5">
                        <p
                          className={cn(
                            'text-sm',
                            isCurrent
                              ? 'font-medium text-[#171717]'
                              : completed
                              ? 'text-[#171717]'
                              : 'text-[#777777]'
                          )}
                        >
                          {meta.label}
                          {isCurrent && (
                            <span className="ml-2 text-xs font-normal text-[#626B55]">
                              · Current stage
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-[#666663]">{meta.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E8E5] pt-4 text-xs text-[#666663]">
                <span>
                  {matchedOrder.items.reduce((s, i) => s + i.quantity, 0)} items · Total{' '}
                  <strong className="font-medium text-[#171717] tabular-nums">
                    {formatPrice(matchedOrder.total, settings)}
                  </strong>
                </span>
                <span>
                  Status updates made in Admin &rarr; Orders appear here immediately.
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
