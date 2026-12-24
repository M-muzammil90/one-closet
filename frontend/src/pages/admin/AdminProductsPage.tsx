import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { Modal } from '../../components/common/Modal';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { cn, formatPrice } from '../../utils/format';
import { getErrorMessage } from '../../services/api';
import { PageLoader, ZLoader } from '../../components/common/ZevranoLoader';

/* Black & white toggle switch (UI only, still a real checkbox underneath) */
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <span className="relative inline-flex items-center">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="peer sr-only"
      />
      <span
        className={cn(
          'relative h-5 w-9 rounded-full bg-neutral-300 transition-colors',
          'peer-checked:bg-black peer-focus-visible:ring-2 peer-focus-visible:ring-black peer-focus-visible:ring-offset-2',
          "after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:content-['']",
          'peer-checked:after:translate-x-4'
        )}
      />
    </span>
  );
}

const STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
];

export function AdminProductsPage() {
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const updateProduct = useCatalogStore((s) => s.updateProduct);
  const deleteProduct = useCatalogStore((s) => s.deleteProduct);
  const duplicateProduct = useCatalogStore((s) => s.duplicateProduct);
  const settings = useCmsStore((s) => s.settings);
  const catalogLoading = useCatalogStore((s) => s.loading);
  const pushToast = useShopStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [productToDelete, setProductToDelete] = useState<{ id: string; title: string } | null>(null);

  const confirmDelete = async () => {
    if (!productToDelete) return;
    try {
      setBusyProductId(productToDelete.id);
      await deleteProduct(productToDelete.id);
      pushToast(`Permanently deleted ${productToDelete.title}.`);
      setProductToDelete(null);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not delete product.'), 'error');
    } finally {
      setBusyProductId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => {
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.skuPrefix.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [products, query, categoryFilter, statusFilter]);

  const getCategoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? '—';

  /* Display-only counts */
  const activeCount = products.filter((p) => p.status === 'active').length;
  const draftCount = products.filter((p) => p.status === 'draft').length;
  const outOfStockCount = products.filter(
    (p) => p.variants.reduce((s, v) => s + v.stock, 0) === 0
  ).length;
  const statCards = [
    { label: 'Total Products', value: products.length, dark: true },
    { label: 'Active', value: activeCount, dark: false },
    { label: 'Draft', value: draftCount, dark: false },
    { label: 'Out of Stock', value: outOfStockCount, dark: false },
  ];

  return (
    <>
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-black">Products</h1>
          <p className="mt-1 text-sm text-neutral-500 tabular-nums">
            {products.length} total garments · Manage local catalog entries, variants, and visibility.
          </p>
        </div>
        <Link
          to="/admin/products/new"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-black px-5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Product
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, SKU prefix, or department..."
              className="mz-input pl-10"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="mz-input sm:w-52"
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {categories
              .filter((c) => !c.archived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>
        <div
          className="mz-scroll -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
          aria-label="Filter by status"
        >
          {STATUS_TABS.map((tab) => {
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
          <span className="ml-auto shrink-0 self-center pl-3 text-[11px] text-neutral-500">
            {filtered.length} shown
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                <th className="px-5 py-3.5 font-semibold">Product</th>
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Price</th>
                <th className="px-5 py-3.5 text-right font-semibold">Stock</th>
                <th className="px-5 py-3.5 font-semibold">Flags</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {catalogLoading && products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center">
                    <PageLoader variant="inline" delayMs={0} label="Loading products…" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center text-sm text-neutral-500">
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((product) => {
                  const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
                  const busy = busyProductId === product.id;
                  return (
                    <tr
                      key={product.id}
                      className={cn('transition-colors hover:bg-neutral-50', product.status === 'archived' && 'opacity-60')}
                    >
                      {/* Product */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3.5">
                          <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
                            <BrandImage
                              src={product.images[0]?.url}
                              alt={product.title}
                              preset={product.images[0]?.preset ?? 'center'}
                            />
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/admin/products/${product.id}/edit`}
                              className="block max-w-[240px] truncate text-[13px] font-semibold text-black underline-offset-4 hover:underline"
                            >
                              {product.title}
                            </Link>
                            <p className="mt-0.5 font-mono text-[11px] text-neutral-500">
                              {product.skuPrefix} ·{' '}
                              <span className="font-sans capitalize">{product.department}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-5 py-4">
                        <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap text-black">
                          {getCategoryName(product.categoryId)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        <select
                          value={product.status}
                          onChange={async (e) => {
                            try {
                              await updateProduct(product.id, {
                                status: e.target.value as typeof product.status,
                              });
                              pushToast(`Updated status for ${product.title}.`);
                            } catch (err) {
                              pushToast(getErrorMessage(err, 'Could not update product status.'), 'error');
                            }
                          }}
                          aria-label={`Status for ${product.title}`}
                          className={cn(
                            'h-8 cursor-pointer rounded-full border px-3 text-[11px] font-semibold capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-1',
                            product.status === 'active'
                              ? 'border-black bg-black text-white'
                              : 'border-neutral-300 bg-white text-black'
                          )}
                        >
                          <option value="active">Active</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                      </td>

                      {/* Price */}
                      <td className="px-5 py-4 text-right tabular-nums">
                        <span className="font-semibold text-black">
                          {formatPrice(product.salePrice ?? product.price, settings)}
                        </span>
                        {product.salePrice && product.salePrice < product.price && (
                          <span className="block text-[10px] text-neutral-400 line-through">
                            {formatPrice(product.price, settings)}
                          </span>
                        )}
                      </td>

                      {/* Stock */}
                      <td className="px-5 py-4 text-right tabular-nums">
                        {totalStock === 0 ? (
                          <span className="inline-flex rounded-full border border-black px-2.5 py-0.5 text-[10px] font-semibold text-black">
                            Out of stock
                          </span>
                        ) : (
                          <span className="font-semibold text-black">{totalStock}</span>
                        )}
                      </td>

                      {/* Flags */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-4">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-neutral-700">
                            <Toggle
                              checked={product.featured}
                              onChange={async (v) => {
                                try {
                                  await updateProduct(product.id, { featured: v });
                                } catch (err) {
                                  pushToast(getErrorMessage(err, 'Could not update featured flag.'), 'error');
                                }
                              }}
                              label={`Featured: ${product.title}`}
                            />
                            Featured
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-neutral-700">
                            <Toggle
                              checked={product.newArrival}
                              onChange={async (v) => {
                                try {
                                  await updateProduct(product.id, { newArrival: v });
                                } catch (err) {
                                  pushToast(getErrorMessage(err, 'Could not update new arrival flag.'), 'error');
                                }
                              }}
                              label={`New arrival: ${product.title}`}
                            />
                            New
                          </label>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          {busy && <ZLoader size="xs" variant="inline" className="mr-1" />}
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            aria-label={`Edit ${product.title}`}
                            title="Edit"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              try {
                                setBusyProductId(product.id);
                                const copy = await duplicateProduct(product.id);
                                if (copy) pushToast(`Duplicated as "${copy.title}".`);
                              } catch (err) {
                                pushToast(getErrorMessage(err, 'Could not duplicate product.'), 'error');
                              } finally {
                                setBusyProductId(null);
                              }
                            }}
                            aria-label={`Duplicate ${product.title}`}
                            title="Duplicate"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-black hover:text-white disabled:opacity-50"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setProductToDelete({ id: product.id, title: product.title })}
                            aria-label={`Delete ${product.title}`}
                            title="Delete"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-black hover:text-white disabled:opacity-50"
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
      </div>
    </div>
      <Modal
        open={Boolean(productToDelete)}
        onClose={() => busyProductId ? undefined : setProductToDelete(null)}
        title="Permanently delete product?"
        subtitle="This action cannot be undone."
        maxWidthClass="max-w-lg"
        footer={(
          <>
            <button
              type="button"
              disabled={busyProductId !== null}
              onClick={() => setProductToDelete(null)}
              className="h-10 border border-neutral-300 bg-white px-4 text-xs font-semibold text-black hover:border-black disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyProductId !== null}
              onClick={confirmDelete}
              className="h-10 bg-black px-4 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {busyProductId ? 'Deleting…' : 'Delete permanently'}
            </button>
          </>
        )}
      >
        <p className="text-sm text-neutral-700">
          {productToDelete && <strong className="text-black">{productToDelete.title}</strong>} will be removed from the product catalog and inventory.
        </p>
        <p className="mt-3 text-sm font-semibold text-red-700">
          This cannot be undone. Product images in media storage will not be deleted.
        </p>
      </Modal>
    </>
  );
}
