import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import { ALL_SIZES } from '../../types';
import { cmToInches, cn, slugify } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

/* ---------- Soft neutral design classes ---------- */
const field =
  'w-full rounded-md border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-800 outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200';
const labelCls = 'mb-1.5 block text-xs font-medium text-neutral-600';
const card = 'overflow-hidden rounded-xl border border-neutral-200 bg-white';
const softBtn =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40';
const tab = 'rounded-md px-3 py-1.5 text-xs transition-colors';
const tabOn = 'bg-white font-medium text-neutral-800 shadow-sm';
const tabOff = 'text-neutral-500 hover:text-neutral-800';

export function AdminSizeGuidesPage() {
  const sizeGuides = useCatalogStore((s) => s.sizeGuides);
  const addSizeGuide = useCatalogStore((s) => s.addSizeGuide);
  const updateSizeGuide = useCatalogStore((s) => s.updateSizeGuide);
  const deleteSizeGuide = useCatalogStore((s) => s.deleteSizeGuide);
  const pushToast = useShopStore((s) => s.pushToast);

  const [selectedId, setSelectedId] = useState(sizeGuides[0]?.id ?? '');
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [newColLabel, setNewColLabel] = useState('');

  useEffect(() => {
    if (!selectedId && sizeGuides.length > 0) {
      setSelectedId(sizeGuides[0].id);
    }
  }, [selectedId, sizeGuides]);

  const active = sizeGuides.find((g) => g.id === selectedId) ?? sizeGuides[0] ?? null;

  const handleCreate = async () => {
    try {
      const created = await addSizeGuide({
        title: 'New Size Guide',
        categorySlug: 'general',
        fitNote: 'Flat garment measurements in centimeters.',
        columns: [
          { key: 'chest', label: 'Chest' },
          { key: 'length', label: 'Length' },
        ],
        rows: ALL_SIZES.map((size, idx) => ({
          size,
          measurements: { chest: 100 + idx * 6, length: 65 + idx * 2 },
        })),
      });
      setSelectedId(created.id);
      pushToast('Created new size guide.', 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not create size guide.'), 'error');
    }
  };

  const handleCellChange = (size: string, colKey: string, val: number) => {
    if (!active) return;
    updateSizeGuide(active.id, {
      rows: active.rows.map((r) =>
        r.size === size
          ? { ...r, measurements: { ...r.measurements, [colKey]: Math.max(0, val) } }
          : r
      ),
    });
  };

  const handleAddColumn = () => {
    if (!active || !newColLabel.trim()) return;
    const key = slugify(newColLabel).replace(/-/g, '_');
    if (active.columns.some((c) => c.key === key)) return;
    updateSizeGuide(active.id, {
      columns: [...active.columns, { key, label: newColLabel.trim() }],
      rows: active.rows.map((r) => ({ ...r, measurements: { ...r.measurements, [key]: 0 } })),
    });
    setNewColLabel('');
  };

  return (
    <div className="space-y-6 text-neutral-800">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Size Guide Manager</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">
            Edit XS–XXL flat garment measurements (stored in cm). Updates immediately feed the
            storefront Size Guide modal and page.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-neutral-800 px-4 text-xs font-medium text-white hover:bg-neutral-700"
        >
          <Plus className="h-3.5 w-3.5" />
          New Size Guide
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {sizeGuides.length > 0 && (
          <div className="flex flex-wrap gap-1 rounded-lg bg-neutral-100 p-1">
            {sizeGuides.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedId(g.id)}
                className={cn(tab, g.id === active?.id ? tabOn : tabOff)}
              >
                {g.title}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-1 rounded-lg bg-neutral-100 p-1">
          <button type="button" onClick={() => setUnit('cm')} className={cn(tab, unit === 'cm' ? tabOn : tabOff)}>
            Edit (cm)
          </button>
          <button type="button" onClick={() => setUnit('in')} className={cn(tab, unit === 'in' ? tabOn : tabOff)}>
            Preview (in)
          </button>
        </div>
      </div>

      {!active && (
        <p className="rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          No size guides yet. Use “New Size Guide” to create one.
        </p>
      )}

      {active && (
        <div className="space-y-5">
          <div className={cn(card, 'grid grid-cols-1 gap-4 p-5 sm:grid-cols-2')}>
            <div>
              <label className={labelCls}>Guide Title</label>
              <input
                value={active.title}
                onChange={(e) => updateSizeGuide(active.id, { title: e.target.value })}
                className={field}
              />
            </div>
            <div>
              <label className={labelCls}>Category Slug</label>
              <input
                value={active.categorySlug}
                onChange={(e) => updateSizeGuide(active.id, { categorySlug: e.target.value })}
                className={cn(field, 'font-mono')}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Fit Note</label>
              <textarea
                rows={2}
                value={active.fitNote}
                onChange={(e) => updateSizeGuide(active.id, { fitNote: e.target.value })}
                className={cn(field, 'resize-none')}
              />
            </div>
          </div>

          <div className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-3">
              <h2 className="font-display text-sm font-medium">Measurements</h2>
              <div className="flex items-center gap-2">
                <input
                  value={newColLabel}
                  onChange={(e) => setNewColLabel(e.target.value)}
                  placeholder="Add column (e.g. Hem)"
                  aria-label="New column name"
                  className={cn(field, 'h-9 w-48 py-1 text-xs')}
                />
                <button type="button" onClick={handleAddColumn} className={softBtn}>
                  Add Column
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="px-4 py-3 font-medium">Size</th>
                    {active.columns.map((col) => (
                      <th key={col.key} className="px-4 py-3 text-right font-medium">
                        {col.label} ({unit})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {active.rows.map((row) => (
                    <tr key={row.size} className="hover:bg-neutral-50">
                      <td className="px-4 py-2.5 font-semibold">{row.size}</td>
                      {active.columns.map((col) => {
                        const val = row.measurements[col.key] ?? 0;
                        return (
                          <td key={col.key} className="px-4 py-2.5 text-right tabular-nums">
                            {unit === 'cm' ? (
                              <input
                                type="number"
                                value={val}
                                onChange={(e) =>
                                  handleCellChange(row.size, col.key, Number(e.target.value) || 0)
                                }
                                aria-label={`${row.size} ${col.label}`}
                                className="w-24 rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200"
                              />
                            ) : (
                              cmToInches(val)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {sizeGuides.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteSizeGuide(active.id);
                    setSelectedId(sizeGuides.find((g) => g.id !== active.id)?.id ?? '');
                    pushToast('Deleted size guide.');
                  } catch (err) {
                    pushToast(getErrorMessage(err, 'Could not delete size guide.'), 'error');
                  }
                }}
                className={softBtn}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Guide
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}