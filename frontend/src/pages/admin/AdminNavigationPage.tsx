import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { NavLinkType } from '../../types';
import { uid } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

export function AdminNavigationPage() {
  const navItems = useCmsStore((s) => s.navItems);
  const addNavItem = useCmsStore((s) => s.addNavItem);
  const updateNavItem = useCmsStore((s) => s.updateNavItem);
  const deleteNavItem = useCmsStore((s) => s.deleteNavItem);
  const moveNavItem = useCmsStore((s) => s.moveNavItem);
  const footerColumns = useCmsStore((s) => s.footerColumns);
  const updateFooterColumns = useCmsStore((s) => s.updateFooterColumns);
  const pushToast = useShopStore((s) => s.pushToast);

  const [label, setLabel] = useState('');
  const [path, setPath] = useState('');
  const [type, setType] = useState<NavLinkType>('custom');
  const [hasMegaMenu, setHasMegaMenu] = useState(false);

  const sorted = [...navItems].sort((a, b) => a.order - b.order);

  const handleAddNav = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !path.trim()) return;
    try {
      await addNavItem({
        label: label.trim(),
        path: path.trim(),
        type,
        visible: true,
        hasMegaMenu,
      });
      setLabel('');
      setPath('');
      setHasMegaMenu(false);
      pushToast('Added navigation link.', 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not add navigation link.'), 'error');
    }
  };

  const addFooterLink = (colId: string) => {
    updateFooterColumns(
      footerColumns.map((col) =>
        col.id === colId
          ? {
              ...col,
              links: [...col.links, { id: uid('fl'), label: 'New Link', path: '/shop' }],
            }
          : col
      )
    );
  };

  const updateFooterLink = (colId: string, linkId: string, patch: { label?: string; path?: string }) => {
    updateFooterColumns(
      footerColumns.map((col) =>
        col.id === colId
          ? {
              ...col,
              links: col.links.map((l) => (l.id === linkId ? { ...l, ...patch } : l)),
            }
          : col
      )
    );
  };

  const removeFooterLink = (colId: string, linkId: string) => {
    updateFooterColumns(
      footerColumns.map((col) =>
        col.id === colId
          ? { ...col, links: col.links.filter((l) => l.id !== linkId) }
          : col
      )
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Navigation Manager</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Manage primary header links and footer link columns. Dropdown category items populate
          automatically from the Categories module.
        </p>
      </div>

      {/* Header nav */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-medium text-[#171717]">Header Links</h2>
        <div className="overflow-x-auto border border-[#E8E8E5]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]">
                <th className="px-4 py-2.5 font-medium">Label</th>
                <th className="px-4 py-2.5 font-medium">Path</th>
                <th className="px-4 py-2.5 font-medium">Mega Menu</th>
                <th className="px-4 py-2.5 font-medium">Visible</th>
                <th className="px-4 py-2.5 font-medium text-right">Order / Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E8E5]">
              {sorted.map((item, idx) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5">
                    <input
                      value={item.label}
                      onChange={(e) => updateNavItem(item.id, { label: e.target.value })}
                      className="border border-[#E8E8E5] px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      value={item.path}
                      onChange={(e) => updateNavItem(item.id, { path: e.target.value })}
                      className="border border-[#E8E8E5] px-2 py-1 font-mono text-[11px]"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={Boolean(item.hasMegaMenu)}
                      onChange={(e) => updateNavItem(item.id, { hasMegaMenu: e.target.checked })}
                      className="accent-[#171717]"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(e) => updateNavItem(item.id, { visible: e.target.checked })}
                      className="accent-[#171717]"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveNavItem(item.id, 'up')}
                        className="flex h-7 w-7 items-center justify-center hover:bg-[#ECECE7] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sorted.length - 1}
                        onClick={() => moveNavItem(item.id, 'down')}
                        className="flex h-7 w-7 items-center justify-center hover:bg-[#ECECE7] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNavItem(item.id)}
                        className="flex h-7 w-7 items-center justify-center text-[#8B2E2E] hover:bg-[#FDF5F5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddNav}
          className="grid grid-cols-1 gap-3 border border-[#E8E8E5] bg-[#F5F5F2]/50 p-4 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-medium">Label</label>
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Shop" className="mz-input" />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-medium">Path</label>
            <input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/shop" className="mz-input font-mono text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as NavLinkType)} className="mz-input">
              <option value="custom">Custom</option>
              <option value="category">Category</option>
              <option value="collection">Collection</option>
              <option value="department">Department</option>
            </select>
          </div>
          <div className="sm:col-span-2 pb-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={hasMegaMenu}
                onChange={(e) => setHasMegaMenu(e.target.checked)}
                className="accent-[#171717]"
              />
              Mega menu
            </label>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-1 bg-[#171717] text-xs font-medium text-white hover:bg-[#343B2E]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </form>
      </section>

      {/* Footer columns */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-medium text-[#171717]">Footer Link Columns</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {footerColumns.map((col) => (
            <div key={col.id} className="border border-[#E8E8E5] p-4 space-y-3">
              <input
                value={col.title}
                onChange={(e) =>
                  updateFooterColumns(
                    footerColumns.map((c) => (c.id === col.id ? { ...c, title: e.target.value } : c))
                  )
                }
                className="mz-input font-medium"
                aria-label="Footer column title"
              />
              <div className="space-y-2">
                {col.links.map((link) => (
                  <div key={link.id} className="flex items-center gap-1.5">
                    <input
                      value={link.label}
                      onChange={(e) => updateFooterLink(col.id, link.id, { label: e.target.value })}
                      className="w-1/2 border border-[#E8E8E5] px-2 py-1 text-xs"
                    />
                    <input
                      value={link.path}
                      onChange={(e) => updateFooterLink(col.id, link.id, { path: e.target.value })}
                      className="w-1/2 border border-[#E8E8E5] px-2 py-1 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => removeFooterLink(col.id, link.id)}
                      className="p-1 text-[#8B2E2E]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => addFooterLink(col.id)}
                className="text-xs font-medium text-[#343B2E] underline underline-offset-4"
              >
                + Add link
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
