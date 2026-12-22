import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Boxes, DollarSign, ExternalLink, ImagePlus, MessageSquare, Package, Plus, Users } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_FLOW } from '../../types';
import { formatPrice, formatShortDate, ORDER_STATUS_META } from '../../utils/format';
import { uploadImageFile } from '../../utils/imageUpload';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';
import { ButtonLoader, PageLoader } from '../../components/common/ZevranoLoader';

/* ---------- Soft neutral design ---------- */
const card = 'overflow-hidden rounded-xl border border-neutral-200 bg-white';
const softBtn =
  'inline-flex h-9 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100';
const darkBtn =
  'inline-flex h-9 items-center gap-1.5 rounded-md bg-neutral-800 px-4 text-xs font-medium text-white hover:bg-neutral-700 disabled:opacity-50';
const cardHead = 'flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4';
const title = 'font-display text-base font-semibold';
const muted = 'text-xs text-neutral-500';
const tick = { fontSize: 11, fill: '#737373' };
const tooltipStyle = { border: '1px solid #e5e5e5', borderRadius: 8, fontSize: 12 };

interface DashboardData {
  stats: {
    orderCount: number;
    pendingOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    revenue: number;
    productCount: number;
    totalUnits: number;
    lowStockCount: number;
    customerCount: number;
  };
  lowStockItems: Array<{
    productId: string;
    title: string;
    color: string;
    size: string;
    sku: string;
    stock: number;
  }>;
  recentOrders: any[];
  salesByDay: Array<{ _id: string; revenue: number; orders: number }>;
  ordersByStatus: Array<{ _id: string; count: number }>;
}

export function AdminDashboardPage() {
  const categories = useCatalogStore((s) => s.categories);
  const reviews = useCatalogStore((s) => s.reviews);
  const pushToast = useShopStore((s) => s.pushToast);
  const settings = useCmsStore((s) => s.settings);
  const adminProfile = useCmsStore((s) => s.adminProfile);
  const banners = useCmsStore((s) => s.banners);
  const addBanner = useCmsStore((s) => s.addBanner);
  const updateBanner = useCmsStore((s) => s.updateBanner);
  const loadMedia = useCmsStore((s) => s.loadMedia);
  const homepageSections = useCmsStore((s) => s.homepageSections);
  const updateSection = useCmsStore((s) => s.updateSection);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const heroUploadRef = useRef<HTMLInputElement>(null);
  const [uploadingHero, setUploadingHero] = useState(false);

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.getDashboard();
      setDashboard(data);
    } catch (e) {
      setError(getErrorMessage(e, 'Failed to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleQuickHeroUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      setUploadingHero(true);
      const uploaded = await uploadImageFile(file, {
        category: 'campaign',
        folder: 'zevrano/banners',
        alt: file.name,
      });
      await loadMedia().catch(() => {});
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Uploaded Hero Banner';

      await Promise.all(
        banners
          .filter((b) => b.location === 'homepage_hero')
          .map((b) => updateBanner(b.id, { displayOrder: b.displayOrder + 1 }))
      );

      const created = await addBanner({
        name: cleanName,
        desktopImage: uploaded.url,
        mobileImage: uploaded.url,
        desktopImagePublicId: uploaded.publicId || '',
        mobileImagePublicId: uploaded.publicId || '',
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
        await updateSection(heroSection.id, { bannerId: created.id, visible: true });
      }
      pushToast(`"${cleanName}" uploaded to Cloudinary & set as Hero Slider #1!`, 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to upload banner image.'), 'error');
    } finally {
      setUploadingHero(false);
      if (heroUploadRef.current) heroUploadRef.current.value = '';
    }
  };

  const revenueSeries = useMemo(() => {
    const byDay = new Map((dashboard?.salesByDay || []).map((d) => [d._id, d.revenue]));
    const days: Array<{ label: string; revenue: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ label, revenue: Number(byDay.get(key) || 0) });
    }
    return days;
  }, [dashboard]);

  const statusSeries = useMemo(() => {
    const map = new Map((dashboard?.ordersByStatus || []).map((s) => [s._id, s.count]));
    return ORDER_STATUS_FLOW.map((status) => ({
      stage: ORDER_STATUS_META[status].shortLabel,
      count: Number(map.get(status) || 0),
    }));
  }, [dashboard]);

  const stats = dashboard?.stats ?? {
    orderCount: 0,
    pendingOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    revenue: 0,
    productCount: 0,
    totalUnits: 0,
    lowStockCount: 0,
    customerCount: 0,
  };
  const recentOrders = dashboard?.recentOrders ?? [];
  const lowStockItems = dashboard?.lowStockItems ?? [];
  const activeCategoryCount = categories.filter((c) => c.enabled && !c.archived).length;
  const heroSlides = banners.filter((b) => b.location === 'homepage_hero' && b.visible);
  const pendingReviewCount = reviews.filter((r) => r.status === 'pending').length;
  const sevenDayTotal = revenueSeries.reduce((s, d) => s + d.revenue, 0);

  const kpis = [
    { label: 'Total Revenue', value: formatPrice(stats.revenue, settings), sub: `${stats.orderCount} total orders · ${stats.pendingOrders} pending`, icon: DollarSign, href: '/admin/orders' },
    { label: 'Active Products', value: String(stats.productCount), sub: `${activeCategoryCount} enabled categories`, icon: Package, href: '/admin/products' },
    { label: 'Inventory Units', value: String(stats.totalUnits), sub: `${stats.lowStockCount} variants low (≤${adminProfile.lowStockThreshold})`, icon: Boxes, href: '/admin/inventory' },
    { label: 'Registered Customers', value: String(stats.customerCount), sub: `${stats.deliveredOrders} delivered orders`, icon: Users, href: '/admin/customers' },
  ];

  const viewLink = (to: string, text: string) => (
    <Link to={to} className={softBtn}>
      {text} <ArrowRight className="h-3 w-3" />
    </Link>
  );

  return (
    <div className="space-y-6 text-neutral-800">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Executive Dashboard</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Real-time commerce metrics, inventory health, and fulfillment pipeline synced with MongoDB Atlas.
          </p>
          {pendingReviewCount > 0 && (
            <Link
              to="/admin/reviews"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-200"
            >
              <MessageSquare className="h-3 w-3" />
              {pendingReviewCount} pending {pendingReviewCount === 1 ? 'review' : 'reviews'}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={heroUploadRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleQuickHeroUpload(e.target.files)}
          />
          <Link to="/" className={softBtn}>
            Storefront <ExternalLink className="h-3 w-3" />
          </Link>
          <Link to="/admin/banners" className={softBtn}>
            Banner Slider ({heroSlides.length})
          </Link>
          <button type="button" disabled={uploadingHero} onClick={() => heroUploadRef.current?.click()} className={softBtn}>
            <ButtonLoader loading={uploadingHero} loadingText="Uploading…">
              <span className="inline-flex items-center gap-1.5">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload Hero Banner</span>
              </span>
            </ButtonLoader>
          </button>
          <Link to="/admin/products/new" className={darkBtn}>
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-neutral-300 bg-neutral-100 px-4 py-3 text-sm font-medium">
          {error}
        </div>
      )}

      {loading && !dashboard && <PageLoader variant="panel" delayMs={100} label="Loading Executive Metrics" />}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, sub, icon: Icon, href }) => (
          <Link key={label} to={href} className={`${card} p-5 hover:border-neutral-400`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-neutral-500">{label}</p>
              <Icon className="h-4 w-4 text-neutral-400" />
            </div>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums">{loading ? '…' : value}</p>
            <p className={`mt-1 tabular-nums ${muted}`}>{sub}</p>
          </Link>
        ))}
      </div>

      {/* Charts */}
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
        <div className={`${card} min-w-0 lg:col-span-7`}>
          <div className={cardHead}>
            <div>
              <h2 className={title}>7-Day Revenue Trend</h2>
              <p className={muted}>Daily net order value synced from MongoDB ({settings.currencyCode})</p>
            </div>
            <div className="text-right">
              <p className={muted}>7-Day Total</p>
              <p className="font-display text-sm font-semibold tabular-nums">{formatPrice(sevenDayTotal, settings)}</p>
            </div>
          </div>
          <div className="h-64 w-full p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
                <YAxis tick={tick} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => [formatPrice(Number(v ?? 0), settings), 'Revenue']} contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="revenue" stroke="#525252" strokeWidth={2} fill="#525252" fillOpacity={0.08} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${card} min-w-0 lg:col-span-5`}>
          <div className={cardHead}>
            <div>
              <h2 className={title}>Fulfillment Pipeline</h2>
              <p className={muted}>Orders across live workflow stages</p>
            </div>
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium tabular-nums">
              {stats.orderCount} total
            </span>
          </div>
          <div className="h-64 w-full p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusSeries} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="stage" tick={{ ...tick, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f5f5f5' }} />
                <Bar dataKey="count" fill="#a3a3a3" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent orders & low stock */}
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className={`${card} min-w-0 lg:col-span-7`}>
          <div className={cardHead}>
            <div>
              <h2 className={title}>Recent Orders</h2>
              <p className={muted}>Latest customer transactions</p>
            </div>
            {viewLink('/admin/orders', 'View all')}
          </div>
          <div className="overflow-x-auto">
            {recentOrders.length === 0 ? (
              <p className="p-8 text-center text-sm text-neutral-500">No orders placed yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50 text-neutral-500">
                    <th className="px-5 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {recentOrders.map((order: any) => {
                    const oid = String(order._id || order.id);
                    const st = order.orderStatus || order.status;
                    const meta = (ORDER_STATUS_META as any)[st] || { label: st };
                    return (
                      <tr key={oid} className="hover:bg-neutral-50">
                        <td className="px-5 py-3.5">
                          <Link to={`/admin/orders/${oid}`} className="font-mono font-semibold hover:underline">
                            {order.orderNumber}
                          </Link>
                          <span className="block text-[11px] text-neutral-400">{formatShortDate(order.createdAt)}</span>
                        </td>
                        <td className="px-4 py-3.5 font-medium">{order.customerName}</td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex whitespace-nowrap rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-600">
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                          {formatPrice(order.total || 0, settings)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className={`${card} min-w-0 lg:col-span-5`}>
          <div className={cardHead}>
            <div>
              <h2 className={title}>Low Stock Alerts</h2>
              <p className={muted}>Threshold ≤ {adminProfile.lowStockThreshold} units</p>
            </div>
            {viewLink('/admin/inventory', 'Manage')}
          </div>
          {lowStockItems.length === 0 ? (
            <p className="p-8 text-center text-sm text-neutral-500">All variants are above the low-stock threshold.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {lowStockItems.slice(0, 7).map((item, idx) => (
                <li key={`${item.sku}-${idx}`} className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-neutral-50">
                  <div className="min-w-0">
                    <Link to={`/admin/products/${item.productId}/edit`} className="block truncate font-medium hover:underline">
                      {item.title}
                    </Link>
                    <p className="text-[11px] text-neutral-500">
                      {item.color} / {item.size} · <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium tabular-nums ${
                      item.stock === 0 ? 'bg-neutral-700 text-white' : 'border border-neutral-300 text-neutral-600'
                    }`}
                  >
                    {item.stock === 0 ? 'Out of stock' : `${item.stock} left`}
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