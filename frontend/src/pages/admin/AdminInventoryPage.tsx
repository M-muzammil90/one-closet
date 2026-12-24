import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';
import { cn, formatPrice } from '../../utils/format';

interface InventoryVariant {
  id: string;
  color: string;
  size: string;
  sku: string;
  stock: number;
  active: boolean;
}

interface InventoryProduct {
  id: string;
  title: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  image: string;
  price: number;
  effectivePrice: number;
  status: string;
  lowStockThreshold: number;
  inventoryStock: number | null;
  variants: InventoryVariant[];
  totalStock: number;
}

type StockStatus = 'in' | 'low' | 'out';

function getStatus(stock: number, threshold: number): StockStatus {
  if (stock <= 0) return 'out';
  if (stock <= threshold) return 'low';
  return 'in';
}

function statusMeta(status: StockStatus) {
  if (status === 'out') {
    return { label: 'Out of Stock', cls: 'bg-neutral-900 text-white' };
  }
  if (status === 'low') {
    return { label: 'Low Stock', cls: 'border border-amber-500/50 bg-amber-50 text-amber-800' };
  }
  return { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200' };
}

export function AdminInventoryPage() {
  const storeCategories = useCatalogStore((s) => s.categories);
  const fetchCategories = useCatalogStore((s) => s.fetchCategories);
  const storeUpdateVariantStock = useCatalogStore((s) => s.updateVariantStock);
  const defaultThreshold = useCmsStore((s) => s.adminProfile.lowStockThreshold || 5);
  const settings = useCmsStore((s) => s.settings);
  const pushToast = useShopStore((s) => s.pushToast);

  const [rawItems, setRawItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatus>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [draftStock, setDraftStock] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [items] = await Promise.all([
        adminApi.getInventory(),
        fetchCategories?.().catch(() => {}),
      ]);
      setRawItems(Array.isArray(items) ? items : []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load inventory from the server.'));
    } finally {
      setLoading(false);
    }
  }, [fetchCategories]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const activeCategories = useMemo(
    () =>
      storeCategories
        .filter((c) => !c.archived)
        .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)),
    [storeCategories]
  );

  const products: InventoryProduct[] = useMemo(() => {
    return rawItems.map((p: any) => {
      const catObj = p.category && typeof p.category === 'object' ? p.category : null;
      const categoryId = String(catObj?._id || p.category || '');
      const categoryName =
        catObj?.name ||
        activeCategories.find((c) => c.id === categoryId)?.name ||
        'Uncategorized';
      const variants: InventoryVariant[] = Array.isArray(p.variants)
        ? p.variants.map((v: any) => ({
            id: String(v._id || v.id || v.sku),
            color: String(v.color || ''),
            size: String(v.size || ''),
            sku: String(v.sku || ''),
            stock: Math.max(0, Number(v.stock || 0)),
            active: v.active !== false,
          }))
        : [];
      const inventoryStock =
        p.inventoryStock == null ? null : Math.max(0, Number(p.inventoryStock || 0));
      const totalStock =
        variants.length > 0
          ? variants.reduce((sum, v) => sum + v.stock, 0)
          : (inventoryStock ?? 0);
      const price = Number(p.price || 0);
      const effectivePrice =
        typeof p.effectivePrice === 'number'
          ? Number(p.effectivePrice)
          : typeof p.salePrice === 'number' && p.salePrice >= 0 && p.salePrice < price
            ? Number(p.salePrice)
            : price;

      return {
        id: String(p._id || p.id),
        title: String(p.title || ''),
        slug: String(p.slug || ''),
        sku: String(p.sku || ''),
        categoryId,
        categoryName,
        image: String(p.images?.[0]?.url || ''),
        price,
        effectivePrice,
        status: String(p.status || 'draft'),
        lowStockThreshold: Math.max(0, Number(p.lowStockThreshold ?? defaultThreshold)),
        inventoryStock,
        variants,
        totalStock,
      };
    });
  }, [rawItems, activeCategories, defaultThreshold]);

  // Dynamic category tabs built from actual DB categories + any category referenced by products
  const categoryOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; productCount: number; stockUnits: number }>();
    for (const c of activeCategories) {
      map.set(c.id, { id: c.id, name: c.name, productCount: 0, stockUnits: 0 });
    }
    for (const p of products) {
      const key = p.categoryId || 'uncategorized';
      const entry = map.get(key) ?? { id: key, name: p.categoryName, productCount: 0, stockUnits: 0 };
      entry.productCount += 1;
      entry.stockUnits += p.totalStock;
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [activeCategories, products]);

  const categoryFiltered = useMemo(() => {
    if (selectedCategoryId === 'all') return products;
    return products.filter((p) => (p.categoryId || 'uncategorized') === selectedCategoryId);
  }, [products, selectedCategoryId]);

  const overview = useMemo(() => {
    const totalProducts = categoryFiltered.length;
    const totalStock = categoryFiltered.reduce((sum, p) => sum + p.totalStock, 0);
    const outOfStock = categoryFiltered.filter(
      (p) => getStatus(p.totalStock, p.lowStockThreshold) === 'out'
    ).length;
    const lowStock = categoryFiltered.filter(
      (p) => getStatus(p.totalStock, p.lowStockThreshold) === 'low'
    ).length;
    return { totalProducts, totalStock, outOfStock, lowStock };
  }, [categoryFiltered]);

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categoryFiltered.filter((p) => {
      const st = getStatus(p.totalStock, p.lowStockThreshold);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.variants.some(
          (v) =>
            v.sku.toLowerCase().includes(q) ||
            v.color.toLowerCase().includes(q) ||
            v.size.toLowerCase().includes(q)
        )
      );
    });
  }, [categoryFiltered, query, statusFilter]);

  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleSaveVariantStock = async (
    product: InventoryProduct,
    variant: InventoryVariant,
    nextQty: number
  ) => {
    const clean = Math.max(0, Math.floor(Number(nextQty)));
    if (!Number.isFinite(clean)) return;
    if (clean === variant.stock) return;
    if (
      !window.confirm(
        `Update stock for "${product.title}" (${variant.color} / ${variant.size}) from ${variant.stock} to ${clean}?`
      )
    ) {
      return;
    }
    const key = `${product.id}:${variant.id}`;
    setSavingKey(key);
    try {
      await storeUpdateVariantStock(product.id, variant.id, clean);
      setRawItems((prev) =>
        prev.map((item) => {
          if (String(item._id || item.id) !== product.id) return item;
          return {
            ...item,
            variants: (item.variants || []).map((v: any) =>
              String(v._id || v.id || v.sku) === variant.id ? { ...v, stock: clean } : v
            ),
          };
        })
      );
      setDraftStock((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      pushToast(`Updated ${variant.sku || product.title} stock to ${clean}.`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to update variant stock.'), 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveSimpleStock = async (product: InventoryProduct, nextQty: number) => {
    const clean = Math.max(0, Math.floor(Number(nextQty)));
    if (!Number.isFinite(clean)) return;
    if (clean === (product.inventoryStock ?? 0)) return;
    if (
      !window.confirm(
        `Update stock for "${product.title}" from ${product.inventoryStock ?? 0} to ${clean}?`
      )
    ) {
      return;
    }
    const key = `${product.id}:simple`;
    setSavingKey(key);
    try {
      await adminApi.updateProductInventoryStock(product.id, clean, 'Manual adjustment from admin inventory');
      setRawItems((prev) =>
        prev.map((item) =>
          String(item._id || item.id) === product.id ? { ...item, inventoryStock: clean } : item
        )
      );
      setDraftStock((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      pushToast(`Updated "${product.title}" stock to ${clean}.`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to update product stock.'), 'error');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6 text-neutral-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Inventory</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Dynamic category-based stock management backed by MongoDB Atlas.
          </p>
        </div>
        <button
          type="button"
          onClick={loadInventory}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Total Products', overview.totalProducts],
          ['Total Available Stock', overview.totalStock],
          ['Low Stock', overview.lowStock],
          ['Out of Stock', overview.outOfStock],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {/* Dynamic Category Tabs / Summary */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategoryId('all')}
          className={cn(
            'rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors',
            selectedCategoryId === 'all'
              ? 'border-neutral-900 bg-neutral-900 text-white'
              : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
          )}
        >
          All Categories ({products.length})
        </button>
        {categoryOptions.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategoryId(cat.id)}
            className={cn(
              'rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors',
              selectedCategoryId === cat.id
                ? 'border-neutral-900 bg-neutral-900 text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
            )}
          >
            {cat.name} ({cat.productCount} · {cat.stockUnits} pcs)
          </button>
        ))}
      </div>

      {/* Table Container */}
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-neutral-200 bg-neutral-50 p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product name, SKU, color, or size..."
              aria-label="Search inventory"
              className="h-10 w-full rounded-md border border-neutral-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200"
            />
          </div>
          <div className="flex w-fit flex-wrap gap-1 rounded-lg bg-neutral-100 p-1 text-xs">
            {(
              [
                ['all', 'All'],
                ['in', 'In Stock'],
                ['low', 'Low Stock'],
                ['out', 'Out of Stock'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                aria-pressed={statusFilter === val}
                className={cn(
                  'whitespace-nowrap rounded-md px-3 py-1.5 transition-colors',
                  statusFilter === val
                    ? 'bg-white font-medium shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-neutral-500">Loading inventory…</div>
        ) : error ? (
          <div className="p-10 text-center">
            <p className="text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={loadInventory}
              className="mt-3 rounded-md border border-neutral-300 bg-white px-4 py-2 text-xs font-medium hover:bg-neutral-50"
            >
              Retry
            </button>
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="p-12 text-center text-sm text-neutral-500">
            No products match the selected category and filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="bg-white text-neutral-500 shadow-[0_1px_0_#e5e5e5]">
                <tr>
                  <th className="w-10 px-3 py-3" />
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 text-right font-medium">Available Stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {visibleProducts.map((p) => {
                  const hasVariants = p.variants.length > 0;
                  const isOpen = Boolean(expandedIds[p.id]);
                  const pStatus = getStatus(p.totalStock, p.lowStockThreshold);
                  const badge = statusMeta(pStatus);
                  const simpleKey = `${p.id}:simple`;
                  const simpleDraft = draftStock[simpleKey] ?? String(p.inventoryStock ?? 0);

                  return (
                    <Fragment key={p.id}>
                      <tr className="hover:bg-neutral-50/70">
                        <td className="px-3 py-3">
                          {hasVariants ? (
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              aria-label={isOpen ? `Collapse ${p.title}` : `Expand ${p.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-neutral-200 text-neutral-600 hover:bg-neutral-100"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-11 w-9 shrink-0 overflow-hidden rounded bg-neutral-100">
                              <BrandImage src={p.image} alt={p.title} preset="center" />
                            </div>
                            <div className="min-w-0">
                              <Link
                                to={`/admin/products/${p.id}/edit`}
                                className="block truncate font-medium text-neutral-900 hover:underline"
                              >
                                {p.title}
                              </Link>
                              <p className="text-[11px] text-neutral-500">
                                {hasVariants
                                  ? `${p.variants.length} variant${p.variants.length === 1 ? '' : 's'}`
                                  : 'Simple product'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-neutral-500">{p.sku || '—'}</td>
                        <td className="px-4 py-3 text-neutral-700">{p.categoryName}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-neutral-800">
                          {formatPrice(p.effectivePrice, settings)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                          {p.totalStock}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium',
                              badge.cls
                            )}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {hasVariants ? (
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="whitespace-nowrap rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100"
                            >
                              {isOpen ? 'Hide Variants' : 'Manage Variants'}
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={simpleDraft}
                                onChange={(e) =>
                                  setDraftStock((prev) => ({
                                    ...prev,
                                    [simpleKey]: e.target.value,
                                  }))
                                }
                                aria-label={`Stock for ${p.title}`}
                                className="w-20 rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-neutral-400"
                              />
                              <button
                                type="button"
                                disabled={savingKey === simpleKey}
                                onClick={() => handleSaveSimpleStock(p, Number(simpleDraft))}
                                className="rounded-md bg-neutral-900 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
                              >
                                {savingKey === simpleKey ? '…' : 'Save'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>

                      {hasVariants && isOpen && (
                        <tr className="bg-neutral-50/70">
                          <td colSpan={8} className="px-6 py-3">
                            <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-neutral-50 text-neutral-500">
                                  <tr>
                                    <th className="px-3 py-2 font-medium">Variant</th>
                                    <th className="px-3 py-2 font-medium">SKU</th>
                                    <th className="px-3 py-2 font-medium">Status</th>
                                    <th className="px-3 py-2 text-right font-medium">Stock Qty</th>
                                    <th className="px-3 py-2 text-right font-medium">Update</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100">
                                  {p.variants.map((v) => {
                                    const vKey = `${p.id}:${v.id}`;
                                    const vDraft = draftStock[vKey] ?? String(v.stock);
                                    const vBadge = statusMeta(getStatus(v.stock, p.lowStockThreshold));
                                    return (
                                      <tr key={v.id}>
                                        <td className="px-3 py-2 font-medium text-neutral-800">
                                          {v.color} / {v.size}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-neutral-500">
                                          {v.sku}
                                        </td>
                                        <td className="px-3 py-2">
                                          <span
                                            className={cn(
                                              'inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium',
                                              vBadge.cls
                                            )}
                                          >
                                            {vBadge.label}
                                          </span>
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                          <input
                                            type="number"
                                            min={0}
                                            value={vDraft}
                                            onChange={(e) =>
                                              setDraftStock((prev) => ({
                                                ...prev,
                                                [vKey]: e.target.value,
                                              }))
                                            }
                                            aria-label={`Stock for ${v.sku}`}
                                            className="w-20 rounded-md border border-neutral-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums outline-none focus:border-neutral-400"
                                          />
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                          <div className="inline-flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              disabled={savingKey === vKey}
                                              onClick={() =>
                                                handleSaveVariantStock(p, v, Number(vDraft))
                                              }
                                              className="rounded-md bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
                                            >
                                              {savingKey === vKey ? '…' : 'Save'}
                                            </button>
                                            <button
                                              type="button"
                                              disabled={savingKey === vKey}
                                              onClick={() =>
                                                handleSaveVariantStock(p, v, v.stock + 5)
                                              }
                                              className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                                            >
                                              +5
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
