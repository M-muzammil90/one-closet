import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ExternalLink, ImagePlus, Plus } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_FLOW } from '../../types';
import { formatPrice, formatShortDate, ORDER_STATUS_META } from '../../utils/format';
import { readAndCompressImage } from '../../utils/imageUpload';

export function AdminDashboardPage() {
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const orders = useShopStore((s) => s.orders);
  const customers = useShopStore((s) => s.customers);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);
  const adminProfile = useCmsStore((s) => s.adminProfile);
  const banners = useCmsStore((s) => s.banners);
  const addBanner = useCmsStore((s) => s.addBanner);
  const updateBanner = useCmsStore((s) => s.updateBanner);
  const addMediaItem = useCmsStore((s) => s.addMediaItem);
  const homepageSections = useCmsStore((s) => s.homepageSections);
  const updateSection = useCmsStore((s) => s.updateSection);

  const heroUploadRef = useRef<HTMLInputElement>(null);
  const [uploadingHero, setUploadingHero] = useState(false);

  const handleQuickHeroUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingHero(true);
      const { dataUrl, sizeLabel } = await readAndCompressImage(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Uploaded Hero Banner';
      addMediaItem({
        name: cleanName,
        url: dataUrl,
        category: 'campaign',
        aspect: '16:9',
        source: 'local_preview',
        alt: cleanName,
        sizeLabel,
      });

      // Shift existing hero banners down so the uploaded banner appears as Slide #1
      banners
        .filter((b) => b.location === 'homepage_hero')
        .forEach((b) => updateBanner(b.id, { displayOrder: b.displayOrder + 1 }));

      const created = addBanner({
        name: cleanName,
        desktopImage: dataUrl,
        mobileImage: dataUrl,
        heading: '',
        subtitle: '',
        description: '',
        buttonText: '',
        buttonLink: '/shop',
        textAlignment: 'left',
        imagePosition: 'center',
        overlayStrength: 0,
        textTheme: 'light',
        location: 'homepage_hero',
        displayOrder: 1,
        visible: true,
      });

      const heroSection = homepageSections.find((s) => s.type === 'hero_banner');
      if (heroSection) {
        updateSection(heroSection.id, { bannerId: created.id, visible: true });
      }
      pushToast(`"${cleanName}" uploaded & set as Hero Slider #1!`, 'olive');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to upload banner image.', 'error');
    } finally {
      setUploadingHero(false);
      if (heroUploadRef.current) heroUploadRef.current.value = '';
    }
  };

  const metrics = useMemo(() => {
    const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
    const activeProducts = products.filter((p) => p.status === 'active').length;
    const totalUnits = products.reduce(
      (sum, p) => sum + p.variants.reduce((vs, v) => vs + v.stock, 0),
      0
    );
    const lowStock = products.flatMap((p) =>
      p.variants
        .filter((v) => v.stock <= adminProfile.lowStockThreshold)
        .map((v) => ({
          productId: p.id,
          title: p.title,
          color: v.color,
          size: v.size,
          sku: v.sku,
          stock: v.stock,
        }))
    );
    return { totalRevenue, activeProducts, totalUnits, lowStock };
  }, [orders, products, adminProfile.lowStockThreshold]);

  // Sample weekly demo curve paired with actual local order totals
  const revenueSeries = useMemo(() => {
    const base = [
      { label: 'Mon', revenue: 14200 },
      { label: 'Tue', revenue: 18600 },
      { label: 'Wed', revenue: 11400 },
      { label: 'Thu', revenue: 23800 },
      { label: 'Fri', revenue: 29400 },
      { label: 'Sat', revenue: 34100 },
      { label: 'Sun', revenue: Math.max(16000, metrics.totalRevenue) },
    ];
    return base;
  }, [metrics.totalRevenue]);

  const statusSeries = useMemo(
    () =>
      ORDER_STATUS_FLOW.map((status) => ({
        stage: ORDER_STATUS_META[status].shortLabel,
        count: orders.filter((o) => o.status === status).length,
      })),
    [orders]
  );

  const activeCategoryCount = categories.filter((c) => c.enabled && !c.archived).length;
  const heroSlides = banners.filter((b) => b.location === 'homepage_hero' && b.visible);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium tracking-[-0.015em] text-[#171717]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#666663]">
            Overview of MUZAVE local demonstration store data. Changes sync immediately to the
            storefront.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={heroUploadRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleQuickHeroUpload(e.target.files)}
          />
          <button
            type="button"
            disabled={uploadingHero}
            onClick={() => heroUploadRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 border border-[#343B2E] bg-[#343B2E] px-3.5 text-xs font-medium text-white hover:bg-[#171717]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {uploadingHero ? 'Uploading...' : 'Upload Hero Banner'}
          </button>
          <Link
            to="/admin/banners"
            className="inline-flex h-9 items-center border border-[#E8E8E5] px-3.5 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Banner Slider ({heroSlides.length})
          </Link>
          <Link
            to="/admin/products/new"
            className="inline-flex h-9 items-center gap-1.5 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </Link>
          <Link
            to="/"
            className="inline-flex h-9 items-center gap-1 border border-[#E8E8E5] px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            View Storefront
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: 'Demo Order Value',
            value: formatPrice(metrics.totalRevenue, settings),
            sub: `${orders.length} local orders`,
          },
          {
            label: 'Active Products',
            value: String(metrics.activeProducts),
            sub: `${activeCategoryCount} enabled categories`,
          },
          {
            label: 'Sample Stock Units',
            value: String(metrics.totalUnits),
            sub: `${metrics.lowStock.length} variants low (≤${adminProfile.lowStockThreshold})`,
          },
          {
            label: 'Demo Customers',
            value: String(customers.length),
            sub: 'Stored in localStorage',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="border border-[#E8E8E5] bg-white p-5">
            <p className="text-xs text-[#666663]">{kpi.label}</p>
            <p className="mt-2 font-display text-2xl font-medium text-[#171717] tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-[11px] text-[#666663] tabular-nums">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#E8E8E5] p-5 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-medium text-[#171717]">
                Sample Weekly Order Volume
              </h2>
              <p className="text-[11px] text-[#666663]">
                Illustrative local preview series ({settings.currencyCode})
              </p>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#ECECE7" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#666663' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#666663' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    border: '1px solid #E8E8E5',
                    borderRadius: 0,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#343B2E"
                  strokeWidth={2}
                  fill="#626B55"
                  fillOpacity={0.14}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-[#E8E8E5] p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-medium text-[#171717]">
              Orders by Fulfillment Stage
            </h2>
            <p className="text-[11px] text-[#666663]">Live count from local demo orders</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusSeries} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="#ECECE7" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#666663' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#666663' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    border: '1px solid #E8E8E5',
                    borderRadius: 0,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#171717" maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent orders & low stock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#E8E8E5] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E8E8E5] px-5 py-3.5">
            <h2 className="font-display text-sm font-medium text-[#171717]">Recent Demo Orders</h2>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 text-xs text-[#343B2E] hover:underline underline-offset-4"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2]/70 text-[#666663]">
                  <th className="px-4 py-2.5 font-medium">Order</th>
                  <th className="px-4 py-2.5 font-medium">Customer</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E5]">
                {orders.slice(0, 6).map((order) => (
                  <tr key={order.id} className="hover:bg-[#F5F5F2]/40">
                    <td className="px-4 py-3 font-mono">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="font-medium text-[#171717] hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <span className="block text-[10px] text-[#777777]">
                        {formatShortDate(order.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#171717]">{order.customerName}</td>
                    <td className="px-4 py-3 text-[#444441]">
                      {ORDER_STATUS_META[order.status].label}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#171717] tabular-nums">
                      {formatPrice(order.total, settings)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-[#E8E8E5] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E8E8E5] px-5 py-3.5">
            <h2 className="font-display text-sm font-medium text-[#171717]">Low Stock Variants</h2>
            <Link
              to="/admin/inventory"
              className="inline-flex items-center gap-1 text-xs text-[#343B2E] hover:underline underline-offset-4"
            >
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {metrics.lowStock.length === 0 ? (
            <p className="p-6 text-xs text-[#666663]">All variants are above the low-stock threshold.</p>
          ) : (
            <ul className="divide-y divide-[#E8E8E5]">
              {metrics.lowStock.slice(0, 7).map((item) => (
                <li
                  key={item.sku}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/products/${item.productId}/edit`}
                      className="block truncate font-medium text-[#171717] hover:underline"
                    >
                      {item.title}
                    </Link>
                    <p className="text-[11px] text-[#666663]">
                      {item.color} / {item.size} · <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs font-medium tabular-nums ${
                      item.stock === 0 ? 'text-[#8B2E2E]' : 'text-[#6B4A12]'
                    }`}
                  >
                    {item.stock} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
