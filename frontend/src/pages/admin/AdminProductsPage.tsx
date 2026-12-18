import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { formatPrice } from '../../utils/format';
import { getErrorMessage } from '../../services/api';
import { PageLoader, ZLoader } from '../../components/common/ZevranoLoader';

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[#171717]">Products</h1>
          <p className="mt-1 text-sm text-[#666663] tabular-nums">
            {products.length} total garments · Manage local catalog entries, variants, and visibility.
          </p>
        </div>
        <Link
          to="/admin/products/new"
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#171717] px-5 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Product
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E6E1] bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, SKU prefix, or department..."
            className="mz-input pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="mz-input sm:w-44"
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
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="mz-input sm:w-36"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E6E6E1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#ECECE7] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#666663]">
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Price</th>
              <th className="px-4 py-3 font-medium text-right">Stock</th>
              <th className="px-4 py-3 font-medium">Flags</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {catalogLoading && products.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <PageLoader variant="inline" delayMs={0} label="Loading products…" />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No products match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((product) => {
                const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
                return (
                  <tr key={product.id} className="hover:bg-[#F5F5F2]/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-9 shrink-0 overflow-hidden bg-[#F5F5F2]">
                          <BrandImage
                            src={product.images[0]?.url}
                            alt={product.title}
                            preset={product.images[0]?.preset ?? 'center'}
                          />
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            className="block max-w-[220px] truncate font-medium text-[#171717] hover:underline"
                          >
                            {product.title}
                          </Link>
                          <p className="font-mono text-[11px] text-[#666663]">
                            {product.skuPrefix} · <span className="capitalize font-sans">{product.department}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#444441]">{getCategoryName(product.categoryId)}</td>
                    <td className="px-4 py-3">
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
                        className="border border-[#E8E8E5] bg-white px-2 py-1 text-xs capitalize text-[#171717]"
                      >
                        <option value="active">Active</option>
                        <option value="draft">Draft</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className="font-medium text-[#171717]">
                        {formatPrice(product.salePrice ?? product.price, settings)}
                      </span>
                      {product.salePrice && product.salePrice < product.price && (
                        <span className="block text-[10px] text-[#777777] line-through">
                          {formatPrice(product.price, settings)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#171717]">
                      {totalStock}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#444441]">
                          <input
                            type="checkbox"
                            checked={product.featured}
                            onChange={async (e) => {
                              try {
                                await updateProduct(product.id, { featured: e.target.checked });
                              } catch (err) {
                                pushToast(getErrorMessage(err, 'Could not update featured flag.'), 'error');
                              }
                            }}
                            className="accent-[#171717]"
                          />
                          Featured
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#444441]">
                          <input
                            type="checkbox"
                            checked={product.newArrival}
                            onChange={async (e) => {
                              try {
                                await updateProduct(product.id, { newArrival: e.target.checked });
                              } catch (err) {
                                pushToast(getErrorMessage(err, 'Could not update new arrival flag.'), 'error');
                              }
                            }}
                            className="accent-[#171717]"
                          />
                          New
                        </label>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {busyProductId === product.id && (
                          <ZLoader size="xs" variant="inline" className="mr-1" />
                        )}
                        <Link
                          to={`/admin/products/${product.id}/edit`}
                          aria-label={`Edit ${product.title}`}
                          className="flex h-8 w-8 items-center justify-center text-[#444441] hover:bg-[#ECECE7] hover:text-[#171717]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          disabled={busyProductId === product.id}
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
                          className="flex h-8 w-8 items-center justify-center text-[#444441] hover:bg-[#ECECE7] hover:text-[#171717] disabled:opacity-50"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyProductId === product.id}
                          onClick={async () => {
                            try {
                              setBusyProductId(product.id);
                              await deleteProduct(product.id);
                              pushToast(`Deleted ${product.title}.`);
                            } catch (err) {
                              pushToast(getErrorMessage(err, 'Could not delete product.'), 'error');
                            } finally {
                              setBusyProductId(null);
                            }
                          }}
                          aria-label={`Delete ${product.title}`}
                          className="flex h-8 w-8 items-center justify-center text-[#666663] hover:bg-[#FDF5F5] hover:text-[#8B2E2E] disabled:opacity-50"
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
  );
}
