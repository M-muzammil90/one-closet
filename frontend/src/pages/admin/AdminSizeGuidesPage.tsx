import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import { ALL_SIZES } from '../../types';
import { cmToInches, cn, slugify } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Size Guide Manager</h1>
          <p className="mt-1 text-sm text-[#666663]">
            Edit XS–XXL flat garment measurements (stored in cm). Updates immediately feed the
            storefront Size Guide modal and page.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex h-10 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          <Plus className="h-3.5 w-3.5" />
          New Size Guide
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 border border-[#E8E8E5] bg-[#F5F5F2] p-0.5 text-xs">
          {sizeGuides.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedId(g.id)}
              className={cn(
                'px-3 py-1.5 transition-colors',
                g.id === active?.id ? 'bg-white font-medium text-[#171717]' : 'text-[#666663]'
              )}
            >
              {g.title}
            </button>
          ))}
        </div>
        <div className="flex border border-[#E8E8E5] bg-[#F5F5F2] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setUnit('cm')}
            className={cn('px-2.5 py-1', unit === 'cm' ? 'bg-white font-medium' : 'text-[#666663]')}
          >
            Edit (cm)
          </button>
          <button
            type="button"
            onClick={() => setUnit('in')}
            className={cn('px-2.5 py-1', unit === 'in' ? 'bg-white font-medium' : 'text-[#666663]')}
          >
            Preview (in)
          </button>
        </div>
      </div>

      {active && (
        <div className="space-y-5 border border-[#E8E8E5] p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Guide Title</label>
              <input
                value={active.title}
                onChange={(e) => updateSizeGuide(active.id, { title: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category Slug</label>
              <input
                value={active.categorySlug}
                onChange={(e) => updateSizeGuide(active.id, { categorySlug: e.target.value })}
                className="mz-input font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Fit Note</label>
              <textarea
                rows={2}
                value={active.fitNote}
                onChange={(e) => updateSizeGuide(active.id, { fitNote: e.target.value })}
                className="mz-input resize-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E8E8E5]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2]">
                  <th className="px-4 py-2.5 font-medium">Size</th>
                  {active.columns.map((col) => (
                    <th key={col.key} className="px-4 py-2.5 text-right font-medium">
                      {col.label} ({unit})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E5]">
                {active.rows.map((row) => (
                  <tr key={row.size}>
                    <td className="px-4 py-2 font-medium text-[#171717]">{row.size}</td>
                    {active.columns.map((col) => {
                      const val = row.measurements[col.key] ?? 0;
                      return (
                        <td key={col.key} className="px-4 py-2 text-right tabular-nums">
                          {unit === 'cm' ? (
                            <input
                              type="number"
                              value={val}
                              onChange={(e) =>
                                handleCellChange(row.size, col.key, Number(e.target.value) || 0)
                              }
                              className="w-20 border border-[#E8E8E5] px-2 py-1 text-right font-mono text-xs tabular-nums"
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

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                value={newColLabel}
                onChange={(e) => setNewColLabel(e.target.value)}
                placeholder="Add column (e.g. Hem)"
                className="mz-input w-48"
              />
              <button
                type="button"
                onClick={handleAddColumn}
                className="h-10 border border-[#171717] px-3 text-xs font-medium"
              >
                Add Column
              </button>
            </div>
            {sizeGuides.length > 0 && (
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
                className="inline-flex h-9 items-center gap-1 text-xs text-[#8B2E2E] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Guide
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
