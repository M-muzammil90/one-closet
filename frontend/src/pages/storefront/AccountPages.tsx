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
      <div className="mz-container py-20 text-center text-sm text-[#6B6B6B]">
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
      <section className="border-b border-[#EAEAEA] bg-[#F7F7F7] py-7 sm:py-10">
        <div className="mz-container flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6B6B6B]">
              {user.role === 'admin' ? 'Administrator Account' : 'Customer Account'}
            </p>
            <h1 className="mt-1 break-words font-display text-2xl font-medium text-[#1F1F1F] sm:text-3xl">
              {user.name}
            </h1>
            <p className="mt-0.5 break-all text-sm text-[#6B6B6B]">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {user.role === 'admin' && (
              <Link to="/admin" className="text-xs font-medium text-[#1F1F1F] underline underline-offset-4">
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
              className="h-11 w-full rounded-full border border-[#DCDCDC] bg-white px-6 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-[#1F1F1F] hover:text-white sm:w-auto"
            >
              Sign Out
            </button>
          </div>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
          <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-3 lg:self-start">
            <nav aria-label="Account sections" className="mz-scroll flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:rounded-2xl lg:border lg:border-[#EAEAEA] lg:p-3">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm transition-colors lg:rounded-xl',
                      isActive
                        ? 'bg-[#1F1F1F] font-medium text-white'
                        : 'bg-[#F7F7F7] text-[#6B6B6B] hover:bg-[#EFEFEF] hover:text-[#1F1F1F] lg:bg-transparent'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </aside>
          <div className="min-w-0 lg:col-span-9">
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
  const stats = [
    { label: 'Orders Placed', value: orders.length },
    { label: 'Total Spend', value: formatPrice(totalSpent, settings) },
    { label: 'Saved Wishlist Items', value: wishlist.length },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {stats.map((stat, i) => (
          <div key={stat.label} className={cn('rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 sm:p-5', i === 2 && 'col-span-2 sm:col-span-1')}>
            <p className="text-xs text-[#6B6B6B]">{stat.label}</p>
            <p className="mt-2 break-words font-display text-xl font-medium tabular-nums text-[#1F1F1F] sm:text-2xl">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-medium text-[#1F1F1F]">Recent Orders</h2>
          <Link to="/account/orders" className="text-xs text-[#1F1F1F] underline underline-offset-4">
            View all
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] p-8 text-center text-sm text-[#6B6B6B]">
            No orders placed under {user?.email} yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#EAEAEA]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#F7F7F7] text-[#444444]">
                  <th className="px-3 py-3 sm:px-4">Order</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Date</th>
                  <th className="px-3 py-3 sm:px-4">Status</th>
                  <th className="px-3 py-3 text-right sm:px-4">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {orders.slice(0, 5).map((order) => {
                  const oid = String(order._id || order.id);
                  const st = order.orderStatus || order.status || 'order_placed';
                  return (
                    <tr key={oid} className="hover:bg-[#FAFAFA]">
                      <td className="px-3 py-3 font-mono sm:px-4">
                        <Link to={`/account/orders/${oid}`} className="font-medium text-[#1F1F1F] underline-offset-4 hover:underline">
                          {order.orderNumber}
                        </Link>
                        <span className="mt-1 block font-sans text-[#6B6B6B] sm:hidden">
                          {formatShortDate(order.createdAt)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3 text-[#6B6B6B] sm:table-cell">
                        {formatShortDate(order.createdAt)}
                      </td>
                      <td className="px-3 py-3 text-[#1F1F1F] sm:px-4">
                        {((ORDER_STATUS_META as any)[st] || { label: st }).label}
                      </td>
                      <td className="px-3 py-3 text-right font-medium tabular-nums sm:px-4">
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

  const label = 'mb-1.5 block text-xs font-medium text-[#1F1F1F]';

  return (
    <div className="max-w-2xl space-y-4">
      <h2 className="font-display text-xl font-medium text-[#1F1F1F]">Profile Details</h2>
      <p className="text-xs text-[#6B6B6B]">
        Update your name, contact phone, and default delivery address.
      </p>
      <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EAEAEA] bg-white p-4 sm:grid-cols-2 sm:p-6">
        <div>
          <label htmlFor="p-name" className={label}>Full Name</label>
          <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} required className="mz-input w-full" />
        </div>
        <div>
          <label htmlFor="p-email" className={label}>Email (verified)</label>
          <input id="p-email" value={user.email} disabled className="mz-input w-full bg-[#F7F7F7] text-[#6B6B6B]" />
        </div>
        <div>
          <label htmlFor="p-phone" className={label}>Phone</label>
          <input id="p-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mz-input w-full" />
        </div>
        <div>
          <label htmlFor="p-city" className={label}>City</label>
          <input id="p-city" value={city} onChange={(e) => setCity(e.target.value)} className="mz-input w-full" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="p-address" className={label}>Default Address</label>
          <input id="p-address" value={address} onChange={(e) => setAddress(e.target.value)} className="mz-input w-full" />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-full bg-[#1F1F1F] px-8 text-xs font-medium text-white hover:bg-[#444444] disabled:opacity-60 sm:col-span-2 sm:w-auto sm:justify-self-start"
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

  const action = 'rounded-full border border-[#DCDCDC] px-3 py-2.5 text-center font-medium text-[#1F1F1F] hover:border-[#1F1F1F]';

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-medium text-[#1F1F1F]">Order History</h2>
      <p className="break-words text-xs text-[#6B6B6B]">Orders placed by {user?.email}.</p>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] p-8 text-center sm:p-10">
          <p className="text-sm text-[#6B6B6B]">No orders recorded yet.</p>
          <Link to="/shop" className="mt-4 inline-flex h-11 items-center rounded-full bg-[#1F1F1F] px-6 text-xs font-medium text-white">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const oid = String(order._id || order.id);
            const st = order.orderStatus || order.status || 'order_placed';
            return (
              <div key={oid} className="rounded-2xl border border-[#EAEAEA] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] pb-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-medium text-[#1F1F1F]">{order.orderNumber}</span>
                    <span className="text-[#6B6B6B]">{formatShortDate(order.createdAt)}</span>
                    <span className="rounded-full bg-[#F2F2F2] px-3 py-1 font-medium text-[#1F1F1F]">
                      {((ORDER_STATUS_META as any)[st] || { label: st }).label}
                    </span>
                  </div>
                  <span className="text-sm font-medium tabular-nums text-[#1F1F1F]">
                    {formatPrice(order.total || 0, settings)}
                  </span>
                </div>
                <div className="mt-3 flex flex-col gap-3 text-xs text-[#6B6B6B] sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    {(order.items || []).reduce((s: number, i: any) => s + (i.quantity || 0), 0)} items · Cash on Delivery
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <Link to={`/order-confirmation/${oid}`} state={{ order }} className={action}>
                      View Receipt
                    </Link>
                    <Link
                      to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
                      className={action}
                    >
                      Track
                    </Link>
                    <Link to={`/account/orders/${oid}`} className={action}>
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
    return <div className="p-8 text-center text-sm text-[#6B6B6B]">Loading order…</div>;
  }

  if (!order) {
    return (
      <div className="rounded-2xl border border-[#EAEAEA] p-8 text-center">
        <p className="text-sm text-[#6B6B6B]">Order not found.</p>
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

  const card = 'rounded-2xl border border-[#EAEAEA] p-4 text-sm sm:p-5';
  const button = 'inline-flex h-11 items-center justify-center rounded-full border px-6 text-xs font-medium transition-colors';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAEAEA] pb-4">
        <div className="min-w-0">
          <Link to="/account/orders" className="text-xs text-[#6B6B6B] hover:text-[#1F1F1F]">
            &larr; Back to Order History
          </Link>
          <h2 className="mt-2 break-all font-mono text-lg font-medium text-[#1F1F1F] sm:text-xl">{order.orderNumber}</h2>
          <p className="text-xs text-[#6B6B6B]">
            Placed {formatShortDate(order.createdAt)} · Cash on Delivery
          </p>
        </div>
        <div className="sm:text-right">
          <p className="mb-1 text-xs text-[#6B6B6B]">Status</p>
          <p className="rounded-full bg-[#F2F2F2] px-3 py-1 text-sm font-medium text-[#1F1F1F]">
            {((ORDER_STATUS_META as any)[st] || { label: st }).label}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-[#EAEAEA] rounded-2xl border border-[#EAEAEA] px-3 sm:px-5">
        {(order.items || []).map((item: any, idx: number) => {
          const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
          const lineTotal = Number(item.lineTotal ?? unitPrice * (item.quantity || 1));
          return (
            <li key={`${item.sku}-${idx}`} className="flex items-start gap-3 py-4 sm:items-center sm:gap-4">
              <Link
                to={getOrderItemPath({ slug: item.slug || '', sku: item.sku || '' })}
                className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F5F5F5]"
              >
                <BrandImage src={item.image} alt={item.title} preset={item.imagePreset ?? 'center'} />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0 break-words">
                  <Link
                    to={getOrderItemPath({ slug: item.slug || '', sku: item.sku || '' })}
                    className="text-sm font-medium text-[#1F1F1F] underline-offset-4 hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-[#6B6B6B]">
                    {item.color} / {getOrderItemVariantLabel(item)} × {item.quantity} ·{' '}
                    <span className="break-all font-mono">{item.sku}</span>
                  </p>
                </div>
                <p className="shrink-0 text-sm font-medium tabular-nums">
                  {formatPrice(lineTotal, settings)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className={cn(card, 'break-words')}>
          <h3 className="text-xs font-medium text-[#6B6B6B]">Delivery Address</h3>
          <p className="mt-1.5 font-medium text-[#1F1F1F]">{order.customerName}</p>
          <p className="text-[#444444]">{order.shippingAddress?.line1 || order.address}</p>
          <p className="text-[#444444]">{order.shippingAddress?.city || order.city}</p>
          <p className="text-[#444444]">{order.phone}</p>
        </div>
        <div className={cn(card, 'bg-[#FAFAFA]')}>
          <h3 className="text-xs font-medium text-[#6B6B6B]">Summary</h3>
          <dl className="mt-2 space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-[#6B6B6B]">Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(order.subtotal || 0, settings)}</dd>
            </div>
            {(order.discount || 0) > 0 && (
              <div className="flex justify-between text-[#1F1F1F]">
                <dt>Discount ({order.coupon?.code || order.couponCode})</dt>
                <dd className="tabular-nums">− {formatPrice(order.discount, settings)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[#6B6B6B]">Shipping</dt>
              <dd className="tabular-nums">
                {(order.shippingFee || 0) === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#EAEAEA] pt-2 font-medium text-[#1F1F1F]">
              <dt>Total (COD)</dt>
              <dd className="tabular-nums">{formatPrice(order.total || 0, settings)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link
          to={`/order-confirmation/${oid}`}
          state={{ order }}
          className={cn(button, 'border-[#1F1F1F] bg-[#1F1F1F] text-white hover:bg-[#444444]')}
        >
          View Printable Receipt
        </Link>
        <button
          type="button"
          onClick={handleReorder}
          className={cn(button, 'border-[#1F1F1F] bg-white text-[#1F1F1F] hover:bg-[#1F1F1F] hover:text-white')}
        >
          Reorder Available Items
        </button>
        <Link
          to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone || '')}`}
          className={cn(button, 'border-[#DCDCDC] text-[#1F1F1F] hover:border-[#1F1F1F]')}
        >
          Open Order Tracking Timeline
        </Link>
      </div>
    </div>
  );
}
export const AccountDashboardPage = AccountOverviewPage;