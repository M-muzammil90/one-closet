import { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  DollarSign,
  ExternalLink,
  ImagePlus,
  MessageSquare,
  Package,
  Plus,
  Users,
} from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { ORDER_STATUS_FLOW } from '../../types';
import { formatPrice, formatShortDate, ORDER_STATUS_META } from '../../utils/format';
import { uploadImageFile } from '../../utils/imageUpload';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';
import { ButtonLoader, PageLoader } from '../../components/common/ZevranoLoader';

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

  return (
    <div className="space-y-6">
      {/* Executive Welcome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#F1F4EE] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#343B2E]">
              Store Overview
            </span>
            {pendingReviewCount > 0 && (
              <Link
                to="/admin/reviews"
                className="inline-flex items-center gap-1 rounded-full bg-[#FFF7E6] px-2.5 py-0.5 text-[10px] font-semibold text-[#7A510A] hover:underline"
              >
                <MessageSquare className="h-3 w-3" />
                {pendingReviewCount} pending {pendingReviewCount === 1 ? 'review' : 'reviews'}
              </Link>
            )}
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-[-0.015em] text-[#171717] sm:text-[26px]">
            Executive Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#666663] sm:text-sm">
            Real-time commerce metrics, inventory health, and fulfillment pipeline synced with MongoDB Atlas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#343B2E] bg-[#343B2E] px-4 text-xs font-medium text-white transition-colors hover:bg-[#171717] disabled:opacity-60"
          >
            <ButtonLoader loading={uploadingHero} loadingText="Uploading…">
              <span className="inline-flex items-center gap-1.5">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload Hero Banner</span>
              </span>
            </ButtonLoader>
          </button>
          <Link
            to="/admin/banners"
            className="inline-flex h-9 items-center rounded-full border border-[#E2E2DD] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
          >
            Banner Slider ({heroSlides.length})
          </Link>
          <Link
            to="/admin/products/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171717] px-4 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </Link>
          <Link
            to="/"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[#E2E2DD] bg-[#FAFAF8] px-3.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
          >
            Storefront
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
          {error}
        </div>
      )}

      {loading && !dashboard && (
        <PageLoader variant="panel" delayMs={100} label="Loading Executive Metrics" />
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total Revenue',
            value: loading ? '…' : formatPrice(stats.revenue, settings),
            sub: `${stats.orderCount} total orders · ${stats.pendingOrders} pending`,
            icon: DollarSign,
            tone: 'bg-[#F1F4EE] text-[#343B2E]',
            href: '/admin/orders',
            badge: stats.pendingOrders > 0 ? `${stats.pendingOrders} open` : 'All clear',
          },
          {
            label: 'Active Products',
            value: loading ? '…' : String(stats.productCount),
            sub: `${activeCategoryCount} enabled categories`,
            icon: Package,
            tone: 'bg-[#F5F5F2] text-[#171717]',
            href: '/admin/products',
            badge: 'Live catalog',
          },
          {
            label: 'Inventory Units',
            value: loading ? '…' : String(stats.totalUnits),
            sub: `${stats.lowStockCount} variants low (≤${adminProfile.lowStockThreshold})`,
            icon: Boxes,
            tone:
              stats.lowStockCount > 0
                ? 'bg-[#FFF7E6] text-[#7A510A]'
                : 'bg-[#F5F5F2] text-[#171717]',
            href: '/admin/inventory',
            badge: stats.lowStockCount > 0 ? `${stats.lowStockCount} low` : 'Healthy',
          },
          {
            label: 'Registered Customers',
            value: loading ? '…' : String(stats.customerCount),
            sub: `${stats.deliveredOrders} delivered orders`,
            icon: Users,
            tone: 'bg-[#F5F5F2] text-[#171717]',
            href: '/admin/customers',
            badge: 'Verified base',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.href}
              className="group rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D0D0C8] hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.tone}`}>
                  <Icon className="h-4 w-4" strokeWidth={1.85} />
                </span>
                <span className="rounded-full border border-[#ECECE7] bg-[#FAFAF8] px-2.5 py-0.5 text-[10px] font-medium text-[#666663]">
                  {kpi.badge}
                </span>
              </div>
              <p className="mt-4 text-xs font-medium text-[#666663]">{kpi.label}</p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#171717] tabular-nums sm:text-[26px]">
                {kpi.value}
              </p>
              <p className="mt-1.5 text-[11px] text-[#777772] tabular-nums">{kpi.sub}</p>
            </Link>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0EC] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#171717]">
                7-Day Revenue Trend
              </h2>
              <p className="text-xs text-[#666663]">
                Daily net order value synced from MongoDB ({settings.currencyCode})
              </p>
            </div>
            <div className="rounded-xl border border-[#ECECE7] bg-[#FAFAF8] px-3 py-1.5 text-right">
              <p className="text-[10px] uppercase tracking-wider text-[#666663]">7-Day Total</p>
              <p className="font-display text-sm font-semibold text-[#171717] tabular-nums">
                {formatPrice(sevenDayTotal, settings)}
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="mzRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#343B2E" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#343B2E" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#EFECE7" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#666663' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#666663' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [formatPrice(Number(v ?? 0), settings), 'Revenue']}
                  contentStyle={{
                    border: '1px solid #E2E2DD',
                    borderRadius: 12,
                    fontSize: 12,
                    boxShadow: '0 8px 20px -8px rgba(0,0,0,0.12)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#343B2E"
                  strokeWidth={2.25}
                  fill="url(#mzRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between gap-2 border-b border-[#F0F0EC] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#171717]">
                Fulfillment Pipeline
              </h2>
              <p className="text-xs text-[#666663]">Orders across live workflow stages</p>
            </div>
            <span className="rounded-full bg-[#F5F5F2] px-2.5 py-1 font-mono text-[11px] font-medium text-[#171717] tabular-nums">
              {stats.orderCount} total
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusSeries} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="#EFECE7" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#666663' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#666663' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    border: '1px solid #E2E2DD',
                    borderRadius: 12,
                    fontSize: 12,
                    boxShadow: '0 8px 20px -8px rgba(0,0,0,0.12)',
                  }}
                />
                <Bar dataKey="count" fill="#171717" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent orders & low stock */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#E6E6E1] bg-white shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#ECECE7] px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#171717]">Recent Orders</h2>
              <p className="text-[11px] text-[#666663]">Latest customer transactions</p>
            </div>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 rounded-full border border-[#E8E8E5] px-3 py-1 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            {recentOrders.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#666663]">No orders placed yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECECE7] bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#666663]">
                    <th className="px-5 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0EC]">
                  {recentOrders.map((order: any) => {
                    const oid = String(order._id || order.id);
                    const st = order.orderStatus || order.status;
                    const meta = (ORDER_STATUS_META as any)[st] || {
                      label: st,
                      toneClass: 'border-[#E8E8E5] bg-[#F5F5F2] text-[#171717]',
                    };
                    return (
                      <tr key={oid} className="transition-colors hover:bg-[#FAFAF8]">
                        <td className="px-5 py-3.5 font-mono">
                          <Link
                            to={`/admin/orders/${oid}`}
                            className="font-semibold text-[#171717] hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <span className="block text-[10px] text-[#777777]">
                            {formatShortDate(order.createdAt)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#171717]">{order.customerName}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${meta.toneClass || 'border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]'}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-[#171717] tabular-nums">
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

        <div className="overflow-hidden rounded-2xl border border-[#E6E6E1] bg-white shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#ECECE7] px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF7E6] text-[#7A510A]">
                <AlertTriangle className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-[#171717]">Low Stock Alerts</h2>
                <p className="text-[11px] text-[#666663]">Threshold ≤ {adminProfile.lowStockThreshold} units</p>
              </div>
            </div>
            <Link
              to="/admin/inventory"
              className="inline-flex items-center gap-1 rounded-full border border-[#E8E8E5] px-3 py-1 text-xs font-medium text-[#171717] transition-colors hover:border-[#171717]"
            >
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {lowStockItems.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#666663]">
              All variants are above the low-stock threshold.
            </p>
          ) : (
            <ul className="divide-y divide-[#F0F0EC]">
              {lowStockItems.slice(0, 7).map((item, idx) => (
                <li
                  key={`${item.sku}-${idx}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs transition-colors hover:bg-[#FAFAF8]"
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
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      item.stock === 0
                        ? 'bg-[#FDF5F5] text-[#8B2E2E]'
                        : 'bg-[#FFF7E6] text-[#7A510A]'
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
