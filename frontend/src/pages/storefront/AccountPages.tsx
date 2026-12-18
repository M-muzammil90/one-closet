import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate, useParams } from 'react-router-dom';
import { BrandImage } from '../../components/common/BrandImage';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { getMyOrder } from '../../services/order.service';
import { Seo } from '../../components/common/Seo';
import {
  cn,
  formatPrice,
  formatShortDate,
  getOrderItemPath,
  getOrderItemVariantLabel,
  isFabricOrderItem,
  ORDER_STATUS_META,
} from '../../utils/format';

export function AccountLayout() {
  const user = useShopStore((s) => s.user);
  const authReady = useShopStore((s) => s.authReady);
  const logout = useShopStore((s) => s.logout);
  const pushToast = useShopStore((s) => s.pushToast);
  const navigate = useNavigate();

  if (!authReady) {
    return (
      <div className="mz-container py-20 text-center text-sm text-[#666663]">
        Loading your account…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const navLinks = [
    { to: '/account', label: 'Overview', end: true },
    { to: '/account/profile', label: 'Profile', end: false },
    { to: '/account/orders', label: 'Order History', end: false },
    { to: '/track-order', label: 'Order Tracking', end: false },
    { to: '/wishlist', label: 'Wishlist', end: false },
  ];

  return (
    <div className="bg-white">
      <Seo title="My Account" description="Your ZEVRANO account." noindex />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8">
        <div className="mz-container flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#626B55]">
              {user.role === 'admin' ? 'Administrator Account' : 'Customer Account'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-medium text-[#171717]">
              {user.name}
            </h1>
            <p className="mt-0.5 text-sm text-[#666663]">{user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="text-xs font-medium text-[#343B2E] underline underline-offset-4"
              >
                Open Admin Dashboard
              </Link>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                pushToast('Signed out.');
                navigate('/');
              }}
              className="h-9 rounded-full border border-[#E8E8E5] bg-white px-4 text-xs font-medium text-[#171717] hover:border-[#171717]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <nav aria-label="Account sections" className="mz-scroll flex gap-2 overflow-x-auto border-b border-[#E8E8E5] pb-3 lg:flex-col lg:border-b-0 lg:border-r lg:pr-6 lg:pb-0">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3.5 py-2 text-sm whitespace-nowrap transition-colors',
                      isActive
                        ? 'bg-[#171717] font-medium text-white'
                        : 'text-[#666663] hover:bg-[#F5F5F2] hover:text-[#171717]'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </aside>
          <div className="lg:col-span-9">
            <Outlet />
          </div>
        </div>
      </section>
    </div>
  );
}

export function AccountOverviewPage() {
  const user = useShopStore((s) => s.user);
  const orders = useShopStore((s) => s.orders);
  const wishlist = useShopStore((s) => s.wishlist);
  const settings = useCmsStore((s) => s.settings);

  const totalSpent = orders.reduce((s, o) => s + Number(o.total || 0), 0);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-5">
          <p className="text-xs text-[#666663]">Orders Placed</p>
          <p className="mt-2 font-display text-2xl font-medium text-[#171717] tabular-nums">
            {orders.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-5">
          <p className="text-xs text-[#666663]">Total Spend</p>
          <p className="mt-2 font-display text-2xl font-medium text-[#171717] tabular-nums">
            {formatPrice(totalSpent, settings)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-5">
          <p className="text-xs text-[#666663]">Saved Wishlist Items</p>
          <p className="mt-2 font-display text-2xl font-medium text-[#171717] tabular-nums">
            {wishlist.length}
          </p>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-medium text-[#171717]">Recent Orders</h2>
          <Link to="/account/orders" className="text-xs text-[#343B2E] underline underline-offset-4">
            View all
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-8 text-center text-sm text-[#666663]">
            No orders placed under {user?.email} yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E8E8E5]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-xs font-medium text-[#444441]">
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E5]">
                {orders.slice(0, 5).map((order) => {
                  const oid = String(order._id || order.id);
                  const st = order.orderStatus || order.status || 'order_placed';
                  return (
                    <tr key={oid} className="hover:bg-[#F5F5F2]/40">
                      <td className="px-4 py-3 font-mono text-xs">
                        <Link
                          to={`/account/orders/${oid}`}
                          className="font-medium text-[#171717] underline-offset-4 hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#666663]">
                        {formatShortDate(order.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#171717]">
                        {((ORDER_STATUS_META as any)[st] || { label: st }).label}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-medium tabular-nums">
                        {formatPrice(order.total || 0, settings)}
                      </td>
                    </tr>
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

export function AccountProfilePage() {
  const user = useShopStore((s) => s.user)!;
  const updateDemoProfile = useShopStore((s) => s.updateDemoProfile);
  const pushToast = useShopStore((s) => s.pushToast);

  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [city, setCity] = useState(user.addresses?.[0]?.city || '');
  const [address, setAddress] = useState(user.addresses?.[0]?.line1 || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await updateDemoProfile({
        name,
        phone,
        addresses: [{ label: 'Default', name, phone, line1: address, city, country: 'Pakistan', isDefault: true }],
      } as any);
      if (ok) pushToast('Profile saved.', 'olive');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-4">
      <h2 className="font-display text-xl font-medium text-[#171717]">Profile Details</h2>
      <p className="text-xs text-[#666663]">
        Update your name, contact phone, and default delivery address.
      </p>
      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-[#E8E8E5] bg-white p-5 sm:p-6">
        <div>
          <label htmlFor="p-name" className="mb-1.5 block text-xs font-medium text-[#171717]">
            Full Name
          </label>
          <input
            id="p-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mz-input"
          />
        </div>
        <div>
          <label htmlFor="p-email" className="mb-1.5 block text-xs font-medium text-[#171717]">
            Email (verified)
          </label>
          <input
            id="p-email"
            value={user.email}
            disabled
            className="mz-input bg-[#F5F5F2] text-[#666663]"
          />
        </div>
        <div>
          <label htmlFor="p-phone" className="mb-1.5 block text-xs font-medium text-[#171717]">
            Phone
          </label>
          <input
            id="p-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mz-input"
          />
        </div>
        <div>
          <label htmlFor="p-city" className="mb-1.5 block text-xs font-medium text-[#171717]">
            City
          </label>
          <input
            id="p-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mz-input"
          />
        </div>
        <div>
          <label htmlFor="p-address" className="mb-1.5 block text-xs font-medium text-[#171717]">
            Default Address
          </label>
          <input
            id="p-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mz-input"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-full bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}

export function AccountOrdersPage() {
  const user = useShopStore((s) => s.user);
  const orders = useShopStore((s) => s.orders);
  const settings = useCmsStore((s) => s.settings);

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-medium text-[#171717]">Order History</h2>
      <p className="text-xs text-[#666663]">Orders placed by {user?.email}.</p>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-10 text-center">
          <p className="text-sm text-[#666663]">No orders recorded yet.</p>
          <Link
            to="/shop"
            className="mt-4 inline-flex h-10 items-center rounded-full bg-[#171717] px-5 text-xs font-medium text-white"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const oid = String(order._id || order.id);
            const st = order.orderStatus || order.status || 'order_placed';
            return (
              <div key={oid} className="rounded-2xl border border-[#E8E8E5] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E5] pb-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-medium text-[#171717]">{order.orderNumber}</span>
                    <span className="text-[#666663]">{formatShortDate(order.createdAt)}</span>
                    <span className="font-medium text-[#343B2E]">
                      {((ORDER_STATUS_META as any)[st] || { label: st }).label}
                    </span>
                  </div>
                  <span className="font-medium text-[#171717] tabular-nums">
                    {formatPrice(order.total || 0, settings)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#666663]">
                  <span>
                    {(order.items || []).reduce((s: number, i: any) => s + (i.quantity || 0), 0)} items · Cash on Delivery
                  </span>
                  <div className="flex items-center gap-4">
                    <Link
                      to={`/order-confirmation/${oid}`}
                      state={{ order }}
                      className="text-[#343B2E] underline underline-offset-4"
                    >
                      View Receipt
                    </Link>
                    <Link
                      to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
                      className="text-[#171717] underline underline-offset-4"
                    >
                      Track
                    </Link>
                    <Link
                      to={`/account/orders/${oid}`}
                      className="font-medium text-[#171717] underline underline-offset-4"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AccountOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const orders = useShopStore((s) => s.orders);
  const addToCart = useShopStore((s) => s.addToCart);
  const pushToast = useShopStore((s) => s.pushToast);
  const products = useCatalogStore((s) => s.products);
  const fabrics = useCmsStore((s) => s.fabrics);
  const settings = useCmsStore((s) => s.settings);

  const localOrder = orders.find((o) => String(o._id || o.id) === String(orderId));
  const [fetched, setFetched] = useState<any | null>(null);
  const [loading, setLoading] = useState(!localOrder);

  useEffect(() => {
    if (localOrder || !orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getMyOrder(orderId)
      .then((item) => setFetched(item))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [localOrder, orderId]);

  const order = localOrder || fetched;

  if (loading) {
    return <div className="p-8 text-center text-sm text-[#666663]">Loading order…</div>;
  }

  if (!order) {
    return (
      <div className="border border-[#E8E8E5] p-8 text-center">
        <p className="text-sm text-[#666663]">Order not found.</p>
        <Link to="/account/orders" className="mt-3 inline-block text-xs underline">
          Back to orders
        </Link>
      </div>
    );
  }

  const oid = String(order._id || order.id);
  const st = order.orderStatus || order.status || 'order_placed';

  const handleReorder = async () => {
    let addedCount = 0;
    let skippedCount = 0;

    for (const item of order.items || []) {
      const pid = String(item.product?._id || item.product || item.productId || '');
      if (isFabricOrderItem({ slug: item.slug || '', sku: item.sku || '' })) {
        const fab = fabrics.find((f) => f.id === pid && f.visible);
        if (!fab) {
          skippedCount += 1;
          continue;
        }
        skippedCount += 1;
        continue;
      }

      const product = products.find((p) => p.id === pid && p.status === 'active');
      const variant = product?.variants.find(
        (v) => v.color === item.color && v.size === item.size && v.stock > 0
      );
      if (!product || !variant) {
        skippedCount += 1;
        continue;
      }

      const media =
        product.images[product.colors.find((c) => c.name === item.color)?.imageIndex ?? 0] ??
        product.images[0];
      const ok = await addToCart(
        {
          productId: product.id,
          variantId: variant.id,
          title: product.title,
          slug: product.slug,
          image: media?.url ?? item.image,
          imagePreset: media?.preset ?? item.imagePreset ?? 'center',
          color: item.color,
          colorHex: item.colorHex || '#171717',
          size: item.size,
          sku: variant.sku,
          price: product.salePrice ?? product.price,
          quantity: Math.min(item.quantity, variant.stock),
          maxStock: variant.stock,
        },
        false
      );
      if (ok) addedCount += 1;
      else skippedCount += 1;
    }

    if (addedCount > 0) {
      useShopStore.getState().setCartDrawerOpen(true);
      pushToast(
        skippedCount > 0
          ? `Added ${addedCount} available item(s); ${skippedCount} unavailable.`
          : `Added ${addedCount} item(s) to bag.`,
        'olive'
      );
    } else {
      pushToast('None of the items in this order are currently in stock.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E8E5] pb-4">
        <div>
          <Link to="/account/orders" className="text-xs text-[#666663] hover:text-[#171717]">
            &larr; Back to Order History
          </Link>
          <h2 className="mt-2 font-mono text-xl font-medium text-[#171717]">{order.orderNumber}</h2>
          <p className="text-xs text-[#666663]">
            Placed {formatShortDate(order.createdAt)} · Cash on Delivery
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-[#666663]">Status</p>
          <p className="text-sm font-medium text-[#343B2E]">
            {((ORDER_STATUS_META as any)[st] || { label: st }).label}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-[#E8E8E5] border-y border-[#E8E8E5]">
        {(order.items || []).map((item: any, idx: number) => {
          const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
          const lineTotal = Number(item.lineTotal ?? unitPrice * (item.quantity || 1));
          return (
            <li key={`${item.sku}-${idx}`} className="flex items-center gap-4 py-4">
              <Link
                to={getOrderItemPath({ slug: item.slug || '', sku: item.sku || '' })}
                className="h-20 w-16 shrink-0 overflow-hidden bg-[#F5F5F2]"
              >
                <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={getOrderItemPath({ slug: item.slug || '', sku: item.sku || '' })}
                  className="text-sm font-medium text-[#171717] hover:underline underline-offset-4"
                >
                  {item.title}
                </Link>
                <p className="text-xs text-[#666663]">
                  {item.color} / {getOrderItemVariantLabel(item)} × {item.quantity} ·{' '}
                  <span className="font-mono">{item.sku}</span>
                </p>
              </div>
              <p className="text-sm font-medium tabular-nums">
                {formatPrice(lineTotal, settings)}
              </p>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="border border-[#E8E8E5] p-4 text-sm">
          <h3 className="text-xs font-medium text-[#666663]">Delivery Address</h3>
          <p className="mt-1.5 font-medium text-[#171717]">{order.customerName}</p>
          <p className="text-[#444441]">{order.shippingAddress?.line1 || order.address}</p>
          <p className="text-[#444441]">{order.shippingAddress?.city || order.city}</p>
          <p className="text-[#444441]">{order.phone}</p>
        </div>
        <div className="border border-[#E8E8E5] p-4 text-sm">
          <h3 className="text-xs font-medium text-[#666663]">Summary</h3>
          <dl className="mt-2 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-[#666663]">Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(order.subtotal || 0, settings)}</dd>
            </div>
            {(order.discount || 0) > 0 && (
              <div className="flex justify-between text-[#343B2E]">
                <dt>Discount ({order.coupon?.code || order.couponCode})</dt>
                <dd className="tabular-nums">− {formatPrice(order.discount, settings)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#666663]">Shipping</dt>
              <dd className="tabular-nums">
                {(order.shippingFee || 0) === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#E8E8E5] pt-2 font-medium text-[#171717]">
              <dt>Total (COD)</dt>
              <dd className="tabular-nums">{formatPrice(order.total || 0, settings)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to={`/order-confirmation/${oid}`}
          state={{ order }}
          className="inline-flex h-10 items-center bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          View Printable Receipt
        </Link>
        <button
          type="button"
          onClick={handleReorder}
          className="inline-flex h-10 items-center border border-[#171717] bg-white px-5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white"
        >
          Reorder Available Items
        </button>
        <Link
          to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
          className="inline-flex h-10 items-center border border-[#E8E8E5] px-5 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          Open Order Tracking Timeline
        </Link>
      </div>
    </div>
  );
}
export const AccountDashboardPage = AccountOverviewPage;
