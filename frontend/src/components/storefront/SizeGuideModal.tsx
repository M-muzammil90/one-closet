import { useEffect, useState } from 'react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { cmToInches, cn } from '../../utils/format';
import { Modal } from '../common/Modal';

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
  initialGuideId?: string;
}

export function SizeGuideModal({ open, onClose, initialGuideId }: SizeGuideModalProps) {
  const sizeGuides = useCatalogStore((s) => s.sizeGuides);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [activeId, setActiveId] = useState<string>(initialGuideId ?? sizeGuides[0]?.id ?? '');

  useEffect(() => {
    if (open) {
      if (initialGuideId && sizeGuides.some((g) => g.id === initialGuideId)) {
        setActiveId(initialGuideId);
      } else if (sizeGuides[0]) {
        setActiveId(sizeGuides[0].id);
      }
    }
  }, [open, initialGuideId, sizeGuides]);

  const activeGuide = sizeGuides.find((g) => g.id === activeId) ?? sizeGuides[0];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Size Guide"
      subtitle="Garment measurements taken flat across each silhouette."
      maxWidthClass="max-w-2xl"
    >
      {sizeGuides.length === 0 ? (
        <p className="text-sm text-[#1F1F1F]">No size guides configured yet.</p>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1 border border-[#E8E3DC] bg-[#F6F2EB] p-0.5">
              {sizeGuides.map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => setActiveId(guide.id)}
                  className={cn(
                    'px-3 py-1.5 text-xs whitespace-nowrap transition-colors',
                    guide.id === activeGuide?.id
                      ? 'bg-white font-medium text-[#171717]'
                      : 'text-[#77736D] hover:text-[#171717]'
                  )}
                >
                  {guide.title}
                </button>
              ))}
            </div>
            <div className="flex border border-[#E8E3DC] bg-[#F6F2EB] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setUnit('cm')}
                className={cn(
                  'px-2.5 py-1 transition-colors',
                  unit === 'cm' ? 'bg-white font-medium text-[#171717]' : 'text-[#77736D]'
                )}
              >
                cm
              </button>
              <button
                type="button"
                onClick={() => setUnit('in')}
                className={cn(
                  'px-2.5 py-1 transition-colors',
                  unit === 'in' ? 'bg-white font-medium text-[#171717]' : 'text-[#77736D]'
                )}
              >
                in
              </button>
            </div>
          </div>

          {activeGuide && (
            <>
              <p className="text-sm leading-relaxed text-[#444441]">{activeGuide.fitNote}</p>
              <div className="overflow-x-auto border border-[#E8E3DC]">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8E3DC] bg-[#F6F2EB] text-xs font-medium text-[#444441]">
                      <th className="px-4 py-2.5">Size</th>
                      {activeGuide.columns.map((col) => (
                        <th key={col.key} className="px-4 py-2.5 text-right tabular-nums">
                          {col.label} ({unit})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E3DC]">
                    {activeGuide.rows.map((row) => (
                      <tr key={row.size} className="hover:bg-[#F6F2EB]/50">
                        <td className="px-4 py-2.5 font-medium text-[#171717]">{row.size}</td>
                        {activeGuide.columns.map((col) => {
                          const raw = row.measurements[col.key] ?? 0;
                          return (
                            <td
                              key={col.key}
                              className="px-4 py-2.5 text-right text-[#444441] tabular-nums"
                            >
                              {unit === 'cm' ? raw : cmToInches(raw)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-[#1F1F1F]">
                Allow a tolerance of &plusmn;1.5 cm due to fabric washing and finishing.
              </p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
