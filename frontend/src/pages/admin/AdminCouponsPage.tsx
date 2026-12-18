import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { Coupon, DiscountType } from '../../types';
import { formatPrice, formatShortDate } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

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
  const [value, setValue] = useState(10);
  const [minOrder, setMinOrder] = useState(5000);
  const [expiresAt, setExpiresAt] = useState('2027-12-31');
  const [usageLimit, setUsageLimit] = useState(200);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setDescription('');
    setDiscountType('percentage');
    setValue(10);
    setMinOrder(5000);
    setExpiresAt('2027-12-31');
    setUsageLimit(200);
    setOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditing(c);
    setCode(c.code);
    setDescription(c.description);
    setDiscountType(c.discountType);
    setValue(c.value);
    setMinOrder(c.minOrder);
    setExpiresAt(c.expiresAt ? String(c.expiresAt).slice(0, 10) : '');
    setUsageLimit(c.usageLimit);
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      setSaving(true);
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim() || 'Promotional code',
        discountType,
        value: Number(value) || 0,
        minOrder: Number(minOrder) || 0,
        expiresAt: expiresAt || '',
        usageLimit: Number(usageLimit) || 0,
        active: editing ? editing.active : true,
      };
      if (editing) {
        await updateCoupon(editing.id, payload);
        pushToast(`Updated coupon ${payload.code}.`, 'olive');
      } else {
        await addCoupon(payload);
        pushToast('Coupon code created — ready for checkout.', 'olive');
      }
      setOpen(false);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not save coupon.'), 'error');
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
            Active codes validate on the backend during storefront checkout.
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
              <th className="px-4 py-3 font-medium">Expires</th>
              <th className="px-4 py-3 font-medium text-right">Usage</th>
              <th className="px-4 py-3 font-medium">Active</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No coupons created yet.
                </td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.id} className="hover:bg-[#F5F5F2]/40">
                  <td className="px-4 py-3">
                    <p className="font-mono font-medium text-[#171717]">{c.code}</p>
                    <p className="text-[11px] text-[#666663]">{c.description}</p>
                  </td>
                  <td className="px-4 py-3 font-medium tabular-nums">
                    {c.discountType === 'percentage'
                      ? `${c.value}%`
                      : formatPrice(c.value, settings)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatPrice(c.minOrder, settings)}
                  </td>
                  <td className="px-4 py-3 text-[#666663]">{c.expiresAt ? formatShortDate(c.expiresAt) : 'No expiry'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {c.usageCount} / {c.usageLimit || '∞'}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={c.active}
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
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `Edit Coupon: ${editing.code}` : 'Create Coupon Code'}>
        <form onSubmit={handleSave} className="space-y-4">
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
              <label className="mb-1 block text-xs font-medium">Type</label>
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
              <label className="mb-1 block text-xs font-medium">Value</label>
              <input
                type="number"
                min={1}
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Minimum Order</label>
              <input
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(Number(e.target.value))}
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Expiry Date</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Usage Limit (0 = unlimited)</label>
              <input
                type="number"
                min={0}
                value={usageLimit}
                onChange={(e) => setUsageLimit(Number(e.target.value))}
                className="mz-input tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mz-input"
              />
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
