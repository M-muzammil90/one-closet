import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Coupon, DiscountType } from '../../types';
import { formatPrice } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

function isoToLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(localVal: string): string | null {
  const trimmed = localVal.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatLocalDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

function getCouponStatus(c: Coupon): { label: string; cls: string } {
  if (!c.active) return { label: 'Inactive', cls: 'bg-neutral-100 text-neutral-600' };
  const now = Date.now();
  if (c.startDate && new Date(c.startDate).getTime() > now) {
    return { label: 'Scheduled', cls: 'bg-amber-50 text-amber-800 border border-amber-200' };
  }
  if (c.expiresAt && new Date(c.expiresAt).getTime() < now) {
    return { label: 'Expired', cls: 'bg-red-50 text-red-700 border border-red-200' };
  }
  if (c.usageLimit > 0 && c.usageCount >= c.usageLimit) {
    return { label: 'Limit Reached', cls: 'bg-neutral-200 text-neutral-700' };
  }
  return { label: 'Active', cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200' };
}

export function AdminCouponsPage() {
  const coupons = useCatalogStore((s) => s.coupons);
  const addCoupon = useCatalogStore((s) => s.addCoupon);
  const updateCoupon = useCatalogStore((s) => s.updateCoupon);
  const deleteCoupon = useCatalogStore((s) => s.deleteCoupon);
  const settings = useCmsStore((s) => s.settings);
  const pushToast = useShopStore((s) => s.pushToast);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percentage');
  const [value, setValue] = useState('10');
  const [minOrder, setMinOrder] = useState('5000');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [startAtLocal, setStartAtLocal] = useState('');
  const [expiresAtLocal, setExpiresAtLocal] = useState('2027-12-31T23:59');
  const [usageLimit, setUsageLimit] = useState('200');
  const [perUserUsageLimit, setPerUserUsageLimit] = useState('0');
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setDescription('');
    setDiscountType('percentage');
    setValue('10');
    setMinOrder('5000');
    setMaxDiscount('');
    setStartAtLocal('');
    setExpiresAtLocal('2027-12-31T23:59');
    setUsageLimit('200');
    setPerUserUsageLimit('0');
    setActive(true);
    setFormError('');
    setOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditing(c);
    setCode(c.code);
    setDescription(c.description);
    setDiscountType(c.discountType);
    setValue(String(c.value ?? 0));
    setMinOrder(String(c.minOrder ?? 0));
    setMaxDiscount(c.maxDiscount != null ? String(c.maxDiscount) : '');
    setStartAtLocal(isoToLocalInput(c.startDate));
    setExpiresAtLocal(isoToLocalInput(c.expiresAt));
    setUsageLimit(String(c.usageLimit ?? 0));
    setPerUserUsageLimit(String(c.perUserUsageLimit ?? 0));
    setActive(c.active !== false);
    setFormError('');
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(cleanCode)) {
      setFormError('Coupon code must be 3–30 characters (letters, numbers, _ or -).');
      return;
    }

    const numValue = Number(value);
    if (!Number.isFinite(numValue) || numValue < 0) {
      setFormError('Discount value must be a non-negative number.');
      return;
    }
    if (discountType === 'percentage' && numValue > 100) {
      setFormError('Percentage discount cannot exceed 100%.');
      return;
    }

    const numMinOrder = Number(minOrder || 0);
    if (!Number.isFinite(numMinOrder) || numMinOrder < 0) {
      setFormError('Minimum order must be 0 or greater.');
      return;
    }

    const numMaxDiscount = maxDiscount.trim() === '' ? null : Number(maxDiscount);
    if (numMaxDiscount !== null && (!Number.isFinite(numMaxDiscount) || numMaxDiscount < 0)) {
      setFormError('Maximum discount must be 0 or greater.');
      return;
    }

    if (startAtLocal.trim() && !localInputToIso(startAtLocal)) {
      setFormError('Invalid start date & time.');
      return;
    }
    if (expiresAtLocal.trim() && !localInputToIso(expiresAtLocal)) {
      setFormError('Invalid expiry date & time.');
      return;
    }

    const startIso = localInputToIso(startAtLocal);
    const expiryIso = localInputToIso(expiresAtLocal);
    if (startIso && expiryIso && new Date(expiryIso).getTime() <= new Date(startIso).getTime()) {
      setFormError('Expiry date & time must be later than the start date & time.');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        code: cleanCode,
        description: description.trim() || 'Promotional code',
        discountType,
        discountValue: numValue,
        minimumOrder: numMinOrder,
        maximumDiscount: numMaxDiscount,
        startDate: startIso,
        expiryDate: expiryIso,
        usageLimit: Math.max(0, Math.floor(Number(usageLimit) || 0)),
        perUserUsageLimit: Math.max(0, Math.floor(Number(perUserUsageLimit) || 0)),
        active,
      };
      if (editing) {
        await updateCoupon(editing.id, payload as any);
        pushToast(`Updated coupon ${payload.code}.`, 'olive');
      } else {
        await addCoupon(payload);
        pushToast('Coupon code created — ready for checkout.', 'olive');
      }
      setOpen(false);
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not save coupon.');
      setFormError(msg);
      pushToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Coupons</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Active codes validate on the backend during storefront checkout. Times shown in your local timezone.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          <Plus className="h-3.5 w-3.5" /> Create Coupon
        </button>
      </div>

      <div className="overflow-x-auto border border-[#E8E8E5]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]">
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Discount</th>
              <th className="px-4 py-3 font-medium text-right">Min Order</th>
              <th className="px-4 py-3 font-medium">Starts</th>
              <th className="px-4 py-3 font-medium">Expires</th>
              <th className="px-4 py-3 font-medium text-right">Usage</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Active</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No coupons created yet.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const st = getCouponStatus(c);
                return (
                  <tr key={c.id} className="hover:bg-[#F5F5F2]/40">
                    <td className="px-4 py-3">
                      <p className="font-mono font-medium text-[#171717]">{c.code}</p>
                      <p className="text-[11px] text-[#666663]">{c.description}</p>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {c.discountType === 'percentage'
                        ? `${c.value}%${c.maxDiscount != null ? ` (max ${formatPrice(c.maxDiscount, settings)})` : ''}`
                        : formatPrice(c.value, settings)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatPrice(c.minOrder, settings)}
                    </td>
                    <td className="px-4 py-3 text-[#666663]">
                      {c.startDate ? formatLocalDateTime(c.startDate) : 'Immediate'}
                    </td>
                    <td className="px-4 py-3 text-[#666663]">
                      {c.expiresAt ? formatLocalDateTime(c.expiresAt) : 'No expiry'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {c.usageCount} / {c.usageLimit || '∞'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={c.active}
                        aria-label={`Toggle ${c.code} active`}
                        onChange={async (e) => {
                          try {
                            await updateCoupon(c.id, { active: e.target.checked });
                          } catch (err) {
                            pushToast(getErrorMessage(err, 'Could not update coupon.'), 'error');
                          }
                        }}
                        className="accent-[#171717]"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label={`Edit ${c.code}`}
                          className="inline-flex h-8 w-8 items-center justify-center hover:bg-[#ECECE7]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteCoupon(c.id);
                              pushToast(`Deleted coupon ${c.code}.`);
                            } catch (err) {
                              pushToast(getErrorMessage(err, 'Could not delete coupon.'), 'error');
                            }
                          }}
                          aria-label={`Delete ${c.code}`}
                          className="inline-flex h-8 w-8 items-center justify-center text-[#8B2E2E] hover:bg-[#FDF5F5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `Edit Coupon: ${editing.code}` : 'Create Coupon Code'}>
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SEASON15"
                className="mz-input font-mono uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                className="mz-input"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount ({settings.currencyCode})</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Discount Value {discountType === 'percentage' ? '(%)' : `(${settings.currencyCode})`}
              </label>
              <input
                type="number"
                min={0}
                max={discountType === 'percentage' ? 100 : undefined}
                step="any"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Minimum Order ({settings.currencyCode})</label>
              <input
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Max Discount Cap (optional, {settings.currencyCode})
              </label>
              <input
                type="number"
                min={0}
                placeholder="No cap"
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Usage Limit (0 = unlimited)</label>
              <input
                type="number"
                min={0}
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Start Date &amp; Time (optional, local)</label>
              <input
                type="datetime-local"
                value={startAtLocal}
                onChange={(e) => setStartAtLocal(e.target.value)}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Expiry Date &amp; Time (optional, local)</label>
              <input
                type="datetime-local"
                value={expiresAtLocal}
                onChange={(e) => setExpiresAtLocal(e.target.value)}
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Seasonal offer"
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#171717]"
                />
                <span>Active</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E8E8E5] pt-4">
            <button type="button" onClick={() => setOpen(false)} className="h-10 border border-[#E8E8E5] px-4 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="h-10 bg-[#171717] px-5 text-xs font-medium text-white disabled:opacity-60">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
