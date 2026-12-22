import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { cn } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

export function AdminInventoryPage() {
  const products = useCatalogStore((s) => s.products);
  const updateVariantStock = useCatalogStore((s) => s.updateVariantStock);
  const threshold = useCmsStore((s) => s.adminProfile.lowStockThreshold);
  const pushToast = useShopStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.flatMap((p) =>
      p.variants
        .map((v) => ({
          productId: p.id,
          title: p.title,
          variantId: v.id,
          color: v.color,
          size: v.size,
          sku: v.sku,
          stock: v.stock,
        }))
        .filter((row) => {
          if (filter === 'out' && row.stock > 0) return false;
          if (filter === 'low' && (row.stock === 0 || row.stock > threshold)) return false;
          if (!q) return true;
          return (
            row.title.toLowerCase().includes(q) ||
            row.sku.toLowerCase().includes(q) ||
            row.color.toLowerCase().includes(q)
          );
        })
    );
  }, [products, query, filter, threshold]);

  const summary = useMemo(() => {
    const all = products.flatMap((p) => p.variants);
    return {
      totalSkus: all.length,
      totalUnits: all.reduce((s, v) => s + v.stock, 0),
      low: all.filter((v) => v.stock > 0 && v.stock <= threshold).length,
      out: all.filter((v) => v.stock === 0).length,
    };
  }, [products, threshold]);

  return (
    <div className="space-y-6 text-neutral-800">
      <div>
        <h1 className="font-display text-2xl font-semibold">Inventory</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Adjust variant stock quantities. Changes reflect on storefront pages and cart limits immediately.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Total Variants', summary.totalSkus],
          ['Total Stock Units', summary.totalUnits],
          [`Low Stock (≤${threshold})`, summary.low],
          ['Out of Stock', summary.out],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-neutral-200 bg-neutral-50 p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SKU, product title, or color..."
              aria-label="Search inventory"
              className="h-10 w-full rounded-md border border-neutral-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200"
            />
          </div>
          <div className="flex w-fit gap-1 rounded-lg bg-neutral-100 p-1 text-xs">
            {(
              [
                ['all', 'All'],
                ['low', 'Low Stock'],
                ['out', 'Out of Stock'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                aria-pressed={filter === val}
                className={cn(
                  'whitespace-nowrap rounded-md px-3 py-1.5 transition-colors',
                  filter === val ? 'bg-white font-medium shadow-sm' : 'text-neutral-500 hover:text-neutral-800'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="sticky top-0 bg-white text-neutral-500 shadow-[0_1px_0_#e5e5e5]">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Variant</th>
                <th className="px-4 py-3 font-medium">Availability</th>
                <th className="px-4 py-3 text-right font-medium">Stock Qty</th>
                <th className="px-4 py-3 text-right font-medium">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-neutral-500">
                    No variants match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.sku} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 font-mono text-neutral-500">{row.sku}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/products/${row.productId}/edit`} className="font-medium hover:underline">
                        {row.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-neutral-600">
                      {row.color} / {row.size}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium',
                          row.stock === 0
                            ? 'bg-neutral-700 text-white'
                            : row.stock <= threshold
                            ? 'border border-neutral-400 text-neutral-700'
                            : 'bg-neutral-100 text-neutral-500'
                        )}
                      >
                        {row.stock === 0 ? 'Out of stock' : row.stock <= threshold ? 'Low stock' : 'In stock'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        value={row.stock}
                        onChange={async (e) => {
                          try {
                            await updateVariantStock(
                              row.productId,
                              row.variantId,
                              Math.max(0, Number(e.target.value) || 0)
                            );
                          } catch (err) {
                            pushToast(getErrorMessage(err, 'Failed to update stock.'), 'error');
                          }
                        }}
                        aria-label={`Stock for ${row.sku}`}
                        className="w-20 rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateVariantStock(row.productId, row.variantId, row.stock + 5);
                            pushToast(`Restocked ${row.sku} (+5).`, 'olive');
                          } catch (err) {
                            pushToast(getErrorMessage(err, 'Failed to restock.'), 'error');
                          }
                        }}
                        className="whitespace-nowrap rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100"
                      >
                        +5 Restock
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}