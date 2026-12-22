import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, Search } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { cn, formatPrice, formatShortDate } from '../../utils/format';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'suspended', label: 'Suspended' },
];

/* Black & white account status badge (UI only) */
function statusBadgeClass(status: string) {
  if (status === 'active') return 'border-black bg-black text-white';
  if (status === 'suspended') return 'border-neutral-300 bg-neutral-100 text-neutral-500 line-through';
  return 'border-neutral-300 bg-white text-black';
}

function getInitials(name?: string) {
  return (name || 'C')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function AdminCustomersPage() {
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);

  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<any | null>(null);
  const [selectedOrders, setSelectedOrders] = useState<any[]>([]);
  const [notesDraft, setNotesDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('active');
  const [saving, setSaving] = useState(false);

  const loadCustomers = async (q?: string, status?: string) => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (q?.trim()) params.q = q.trim();
      if (status && status !== 'all') params.status = status;
      const items = await adminApi.getCustomers(params);
      setCustomers(items);
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load customers.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadCustomers(query, statusFilter);
    }, 200);
    return () => clearTimeout(t);
  }, [query, statusFilter]);

  const openCustomer = async (cust: any) => {
    setSelected(cust);
    setNotesDraft(cust.notes || '');
    setStatusDraft(cust.accountStatus || 'active');
    setSelectedOrders([]);
    try {
      const detail = await adminApi.getCustomerDetail(String(cust._id || cust.id));
      setSelectedOrders(detail.orders || []);
    } catch {}
  };

  const handleSaveCustomer = async () => {
    if (!selected) return;
    try {
      setSaving(true);
      const id = String(selected._id || selected.id);
      const updated = await adminApi.updateCustomer(id, {
        notes: notesDraft,
        accountStatus: statusDraft,
      });
      setSelected({ ...selected, ...updated });
      setCustomers((prev) => prev.map((c) => (String(c._id || c.id) === id ? { ...c, ...updated } : c)));
      pushToast('Customer record saved.', 'olive');
    } catch (e) {
      pushToast(getErrorMessage(e, 'Failed to update customer.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  /* Display-only stats (based on the customers currently loaded) */
  const totalSpend = customers.reduce((sum, c) => sum + Number(c.stats?.spend || 0), 0);
  const totalOrders = customers.reduce((sum, c) => sum + Number(c.stats?.orders || 0), 0);
  const statCards = [
    { label: 'Customers', value: String(customers.length), dark: true },
    { label: 'Total Orders', value: String(totalOrders), dark: false },
    { label: 'Total Spent', value: formatPrice(totalSpend, settings), dark: false },
  ];

  const filterTabs = [{ value: 'all', label: 'All' }, ...STATUS_OPTIONS];
  const labelCls = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-neutral-500';

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-black">Customers</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Registered customer accounts loaded from MongoDB Atlas.
          </p>
        </div>
        <span className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-medium text-black">
          {customers.length} {customers.length === 1 ? 'customer' : 'customers'} shown
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-black bg-white px-4 py-3 text-xs font-medium text-black">
          {error}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            <p className="mt-2 truncate font-display text-3xl font-semibold tabular-nums">
              {loading ? '–' : card.value}
            </p>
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
            placeholder="Search name, email, or phone..."
            className="mz-input pl-10"
          />
        </div>
        <div
          className="mz-scroll -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
          aria-label="Filter by status"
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

      {/* Customers table */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold">Phone</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Joined</th>
                <th className="px-5 py-3.5 text-right font-semibold">Orders</th>
                <th className="px-5 py-3.5 text-right font-semibold">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center">
                    <PageLoader variant="inline" delayMs={0} label="Loading customers…" />
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center text-sm text-neutral-500">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((cust) => {
                  const cid = String(cust._id || cust.id);
                  const status = cust.accountStatus || 'active';
                  return (
                    <tr
                      key={cid}
                      onClick={() => openCustomer(cust)}
                      className="cursor-pointer transition-colors hover:bg-neutral-50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black text-[11px] font-semibold text-white">
                            {getInitials(cust.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-black">{cust.name}</p>
                            <p className="truncate text-[11px] text-neutral-500">{cust.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-neutral-700">{cust.phone || '—'}</td>
                      <td className="px-5 py-4">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold capitalize whitespace-nowrap',
                            statusBadgeClass(status)
                          )}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-neutral-500">
                        {formatShortDate(cust.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-neutral-700">
                        {cust.stats?.orders || 0}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold tabular-nums text-black">
                        {formatPrice(cust.stats?.spend || 0, settings)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.email}${selected.phone ? ` · ${selected.phone}` : ''}` : ''}
      >
        {selected && (
          <div className="space-y-6">
            {/* Summary */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-black p-4 text-white">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">Total Spent</p>
                <p className="mt-1.5 truncate font-display text-xl font-semibold tabular-nums">
                  {formatPrice(selected.stats?.spend || 0, settings)}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">Orders</p>
                <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-black">
                  {selected.stats?.orders || 0}
                </p>
              </div>
              <div className="col-span-2 rounded-xl border border-neutral-200 bg-white p-4 sm:col-span-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">Joined</p>
                <p className="mt-1.5 text-sm font-semibold text-black">{formatShortDate(selected.createdAt)}</p>
              </div>
            </div>

            {/* Address */}
            <div className="flex items-start gap-3 rounded-xl bg-neutral-50 p-4 text-xs">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                  Default Address
                </p>
                <p className="mt-1.5 leading-relaxed text-black">{selected.addresses?.[0]?.line1 || '—'}</p>
                <p className="font-medium text-neutral-700">{selected.addresses?.[0]?.city || ''}</p>
              </div>
            </div>

            {/* Edit form */}
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Account Status</label>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Account status">
                  {STATUS_OPTIONS.map((opt) => {
                    const on = statusDraft === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setStatusDraft(opt.value)}
                        className={cn(
                          'h-10 rounded-xl border text-xs font-medium transition-colors',
                          on
                            ? 'border-black bg-black text-white'
                            : 'border-neutral-200 bg-white text-neutral-600 hover:border-black hover:text-black'
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className={labelCls}>Internal Notes</label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Private notes about this customer…"
                  className="mz-input resize-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveCustomer}
                  className="h-10 rounded-full bg-black px-6 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save Customer'}
                </button>
              </div>
            </div>

            {/* Order history */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-black">Order History</h3>
                <span className="text-[11px] text-neutral-500">{selectedOrders.length} orders</span>
              </div>
              <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200">
                {selectedOrders.length === 0 ? (
                  <li className="p-5 text-center text-xs text-neutral-500">No orders recorded.</li>
                ) : (
                  selectedOrders.map((ord) => {
                    const oid = String(ord._id || ord.id);
                    return (
                      <li key={oid}>
                        <Link
                          to={`/admin/orders/${oid}`}
                          className="flex items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-neutral-50"
                        >
                          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-black">
                            {ord.orderNumber}
                            <ArrowUpRight className="h-3 w-3 text-neutral-400" />
                          </span>
                          <span className="text-neutral-500">{formatShortDate(ord.createdAt)}</span>
                          <span className="font-semibold tabular-nums text-black">
                            {formatPrice(ord.total || 0, settings)}
                          </span>
                        </Link>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function AdminCustomerDetailPage() {
  return <AdminCustomersPage />;
}