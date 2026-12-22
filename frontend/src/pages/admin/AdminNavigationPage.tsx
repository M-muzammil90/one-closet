import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import type { NavLinkType } from '../../types';
import { uid } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

/* ---------- Design classes (black & white) ---------- */
const inputBase =
  'min-w-0 rounded-none border border-neutral-300 bg-white text-black outline-none hover:border-black focus:border-black focus:ring-1 focus:ring-black';
const field = `${inputBase} h-11 w-full px-3 text-sm`;
const cell = `${inputBase} h-9 w-full px-2.5 text-xs`;
const panelHead = 'bg-black px-5 py-3.5 font-display text-base font-semibold text-white';
const labelCls = 'mb-1.5 block text-xs font-semibold text-black';
const iconBtn =
  'flex h-9 w-9 shrink-0 items-center justify-center transition-colors hover:bg-black hover:text-white disabled:pointer-events-none disabled:opacity-25';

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
    <div className="space-y-8 text-black">
      <div className="border-b-2 border-black pb-4">
        <h1 className="font-display text-3xl font-bold tracking-tight">Navigation Manager</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          Manage primary header links and footer link columns. Dropdown category items populate
          automatically from the Categories module.
        </p>
      </div>

      {/* Header nav */}
      <section className="bg-white">
        <h2 className={panelHead}>Header Links</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-300 bg-neutral-100">
                <th className="px-4 py-3 font-semibold">Label</th>
                <th className="px-4 py-3 font-semibold">Path</th>
                <th className="px-4 py-3 text-center font-semibold">Mega Menu</th>
                <th className="px-4 py-3 text-center font-semibold">Visible</th>
                <th className="px-4 py-3 text-right font-semibold">Order / Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {sorted.map((item, idx) => (
                <tr key={item.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <input
                      value={item.label}
                      onChange={(e) => updateNavItem(item.id, { label: e.target.value })}
                      className={`${cell} font-semibold`}
                      aria-label="Link label"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      value={item.path}
                      onChange={(e) => updateNavItem(item.id, { path: e.target.value })}
                      className={`${cell} font-mono`}
                      aria-label="Link path"
                    />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(item.hasMegaMenu)}
                      onChange={(e) => updateNavItem(item.id, { hasMegaMenu: e.target.checked })}
                      className="h-4 w-4 accent-black"
                      aria-label="Mega menu"
                    />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(e) => updateNavItem(item.id, { visible: e.target.checked })}
                      className="h-4 w-4 accent-black"
                      aria-label="Visible"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveNavItem(item.id, 'up')}
                        className={iconBtn}
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sorted.length - 1}
                        onClick={() => moveNavItem(item.id, 'down')}
                        className={iconBtn}
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNavItem(item.id)}
                        className={iconBtn}
                        aria-label="Delete link"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-neutral-600">
                    No header links yet. Add one below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddNav}
          className="grid grid-cols-1 gap-3 border-t border-neutral-300 bg-neutral-100 p-5 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-3">
            <label className={labelCls}>Label</label>
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Shop" className={field} />
          </div>
          <div className="sm:col-span-3">
            <label className={labelCls}>Path</label>
            <input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/shop" className={`${field} font-mono`} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as NavLinkType)} className={field}>
              <option value="custom">Custom</option>
              <option value="category">Category</option>
              <option value="collection">Collection</option>
              <option value="department">Department</option>
            </select>
          </div>
          <div className="flex h-11 items-center sm:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={hasMegaMenu}
                onChange={(e) => setHasMegaMenu(e.target.checked)}
                className="h-4 w-4 accent-black"
              />
              Mega menu
            </label>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 border border-black bg-black text-sm font-semibold text-white hover:bg-white hover:text-black"
            >
              <Plus className="h-4 w-4" /> Add Link
            </button>
          </div>
        </form>
      </section>

      {/* Footer columns */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">Footer Link Columns</h2>
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {footerColumns.map((col) => (
            <div key={col.id} className="bg-neutral-100">
              <div className="bg-black p-3">
                <input
                  value={col.title}
                  onChange={(e) =>
                    updateFooterColumns(
                      footerColumns.map((c) => (c.id === col.id ? { ...c, title: e.target.value } : c))
                    )
                  }
                  className="h-10 w-full rounded-none border border-transparent bg-black px-2 text-sm font-semibold text-white outline-none hover:border-neutral-500 focus:border-white"
                  aria-label="Footer column title"
                />
              </div>
              <div className="space-y-3 p-3">
                {col.links.map((link) => (
                  <div key={link.id} className="flex items-start gap-1 bg-white p-2">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        value={link.label}
                        onChange={(e) => updateFooterLink(col.id, link.id, { label: e.target.value })}
                        className={`${cell} font-semibold`}
                        aria-label="Footer link label"
                      />
                      <input
                        value={link.path}
                        onChange={(e) => updateFooterLink(col.id, link.id, { path: e.target.value })}
                        className={`${cell} font-mono`}
                        aria-label="Footer link path"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFooterLink(col.id, link.id)}
                      className={iconBtn}
                      aria-label="Delete footer link"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addFooterLink(col.id)}
                  className="flex h-10 w-full items-center justify-center gap-1.5 border border-dashed border-neutral-400 bg-white text-xs font-semibold hover:border-black"
                >
                  <Plus className="h-3.5 w-3.5" /> Add link
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}