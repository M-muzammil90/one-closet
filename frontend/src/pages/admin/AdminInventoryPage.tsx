import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Inventory</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Adjust variant stock quantities. Changes reflect on the storefront immediately.
          Pages and cart limits.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#666663]">Total Variants</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{summary.totalSkus}</p>
        </div>
        <div className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#666663]">Total Stock Units</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{summary.totalUnits}</p>
        </div>
        <div className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#666663]">Low Stock (≤{threshold})</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#6B4A12] tabular-nums">{summary.low}</p>
        </div>
        <div className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs">
          <p className="text-xs text-[#666663]">Out of Stock</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#8B2E2E] tabular-nums">{summary.out}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E6E1] bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKU, product title, or color..."
            className="mz-input pl-9"
          />
        </div>
        <div className="flex rounded-full border border-[#E6E6E1] bg-[#F5F5F2] p-0.5 text-xs">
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
              className={`rounded-full px-3.5 py-1.5 whitespace-nowrap transition-colors ${
                filter === val ? 'bg-white font-medium text-[#171717] shadow-xs' : 'text-[#666663]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E6E6E1] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#ECECE7] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#666663]">
              <th className="px-4 py-3 font-medium">SKU</th>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Variant</th>
              <th className="px-4 py-3 font-medium">Availability</th>
              <th className="px-4 py-3 font-medium text-right">Stock Qty</th>
              <th className="px-4 py-3 font-medium text-right">Quick Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E5]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#666663]">
                  No variants match this filter.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.sku} className="hover:bg-[#F5F5F2]/40">
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#171717]">{row.sku}</td>
                  <td className="px-4 py-2.5">
                    <Link
                      to={`/admin/products/${row.productId}/edit`}
                      className="font-medium text-[#171717] hover:underline"
                    >
                      {row.title}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-[#444441]">
                    {row.color} / {row.size}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={
                        row.stock === 0
                          ? 'text-[#8B2E2E] font-medium'
                          : row.stock <= threshold
                          ? 'text-[#6B4A12] font-medium'
                          : 'text-[#343B2E]'
                      }
                    >
                      {row.stock === 0 ? 'Out of stock' : row.stock <= threshold ? 'Low stock' : 'In stock'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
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
                      className="w-20 border border-[#E8E8E5] px-2 py-1 text-right font-mono text-xs tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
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
                      className="border border-[#E8E8E5] px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:border-[#171717]"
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
  );
}
