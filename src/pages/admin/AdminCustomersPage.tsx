import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Customer } from '../../types';
import { formatPrice, formatShortDate } from '../../utils/format';

export function AdminCustomersPage() {
  const customers = useShopStore((s) => s.customers);
  const orders = useShopStore((s) => s.orders);
  const updateCustomerNotes = useShopStore((s) => s.updateCustomerNotes);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [customers, query]);

  const getCustomerOrders = (cust: Customer) =>
    orders.filter(
      (o) =>
        o.customerId === cust.id || o.email.toLowerCase() === cust.email.toLowerCase()
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Customers</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Local demo customer directory populated from sample records, demo registrations, and
          checkout submissions.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, email, phone, or city..."
          className="mz-input pl-9"
        />
      </div>

      <div className="overflow-x-auto border border-[#E8E8E5]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]">
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">City</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium text-right">Orders</th>
              <th className="px-4 py-3 font-medium text-right">Total Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {filtered.map((cust) => {
              const custOrders = getCustomerOrders(cust);
              const spent = custOrders.reduce((s, o) => s + o.total, 0);
              return (
                <tr
                  key={cust.id}
                  onClick={() => {
                    setSelected(cust);
                    setNotesDraft(cust.notes);
                  }}
                  className="cursor-pointer hover:bg-[#F5F5F2]/50"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{cust.name}</p>
                    <p className="text-[11px] text-[#666663]">{cust.email}</p>
                  </td>
                  <td className="px-4 py-3 text-[#444441]">{cust.phone}</td>
                  <td className="px-4 py-3 text-[#444441]">{cust.city}</td>
                  <td className="px-4 py-3 text-[#666663]">{formatShortDate(cust.joinedAt)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{custOrders.length}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formatPrice(spent, settings)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.email} · ${selected.phone} · Local demo record` : ''}
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#666663]">Address</p>
                <p className="mt-1 text-[#171717]">{selected.address}</p>
                <p className="text-[#444441]">{selected.city}</p>
              </div>
              <div>
                <p className="text-[#666663]">Joined</p>
                <p className="mt-1 text-[#171717]">{formatShortDate(selected.joinedAt)}</p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#171717]">
                Internal Notes (local only)
              </label>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="mz-input resize-none"
              />
              <button
                type="button"
                onClick={() => {
                  updateCustomerNotes(selected.id, notesDraft);
                  setSelected({ ...selected, notes: notesDraft });
                  pushToast('Customer note saved.');
                }}
                className="mt-2 h-9 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
              >
                Save Note
              </button>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-[#171717]">Order History</h3>
              <ul className="divide-y divide-[#E8E8E5] border border-[#E8E8E5]">
                {getCustomerOrders(selected).length === 0 ? (
                  <li className="p-4 text-xs text-[#666663]">No orders recorded.</li>
                ) : (
                  getCustomerOrders(selected).map((ord) => (
                    <li
                      key={ord.id}
                      className="flex items-center justify-between px-3 py-2.5 text-xs"
                    >
                      <Link
                        to={`/admin/orders/${ord.id}`}
                        className="font-mono font-medium text-[#171717] underline-offset-4 hover:underline"
                      >
                        {ord.orderNumber}
                      </Link>
                      <span className="text-[#666663]">{formatShortDate(ord.createdAt)}</span>
                      <span className="font-medium tabular-nums">
                        {formatPrice(ord.total, settings)}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
