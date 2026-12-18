import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { PageLoader } from '../../components/common/ZevranoLoader';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { formatPrice, formatShortDate } from '../../utils/format';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Customers</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Registered customer accounts loaded from MongoDB Atlas.
        </p>
      </div>

      {error && (
        <div className="border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E6E1] bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, or phone..."
            className="mz-input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="mz-input sm:w-44"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E6E6E1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#ECECE7] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#666663]">
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium text-right">Orders</th>
              <th className="px-4 py-3 font-medium text-right">Total Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center">
                  <PageLoader variant="inline" delayMs={0} label="Loading customers…" />
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No customers found.
                </td>
              </tr>
            ) : (
              customers.map((cust) => {
                const cid = String(cust._id || cust.id);
                return (
                  <tr
                    key={cid}
                    onClick={() => openCustomer(cust)}
                    className="cursor-pointer hover:bg-[#F5F5F2]/50"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#171717]">{cust.name}</p>
                      <p className="text-[11px] text-[#666663]">{cust.email}</p>
                    </td>
                    <td className="px-4 py-3 text-[#444441]">{cust.phone || '—'}</td>
                    <td className="px-4 py-3 capitalize text-[#444441]">{cust.accountStatus || 'active'}</td>
                    <td className="px-4 py-3 text-[#666663]">{formatShortDate(cust.createdAt)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{cust.stats?.orders || 0}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatPrice(cust.stats?.spend || 0, settings)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.email}${selected.phone ? ` · ${selected.phone}` : ''}` : ''}
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#666663]">Default Address</p>
                <p className="mt-1 text-[#171717]">{selected.addresses?.[0]?.line1 || '—'}</p>
                <p className="text-[#444441]">{selected.addresses?.[0]?.city || ''}</p>
              </div>
              <div>
                <p className="text-[#666663]">Joined</p>
                <p className="mt-1 text-[#171717]">{formatShortDate(selected.createdAt)}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#171717]">Account Status</label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value)}
                  className="mz-input"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#171717]">
                  Internal Notes
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="mz-input resize-none"
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCustomer}
                className="h-9 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save Customer'}
              </button>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-[#171717]">Order History</h3>
              <ul className="divide-y divide-[#E8E8E5] border border-[#E8E8E5]">
                {selectedOrders.length === 0 ? (
                  <li className="p-4 text-xs text-[#666663]">No orders recorded.</li>
                ) : (
                  selectedOrders.map((ord) => {
                    const oid = String(ord._id || ord.id);
                    return (
                      <li
                        key={oid}
                        className="flex items-center justify-between px-3 py-2.5 text-xs"
                      >
                        <Link
                          to={`/admin/orders/${oid}`}
                          className="font-mono font-medium text-[#171717] underline-offset-4 hover:underline"
                        >
                          {ord.orderNumber}
                        </Link>
                        <span className="text-[#666663]">{formatShortDate(ord.createdAt)}</span>
                        <span className="font-medium tabular-nums">
                          {formatPrice(ord.total || 0, settings)}
                        </span>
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
