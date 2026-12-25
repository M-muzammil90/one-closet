import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from './components/common/ScrollToTop';
import { ToastContainer } from './components/common/ToastContainer';
import { ZevranoLoader } from './components/common/ZevranoLoader';
import { useShopStore } from './store/useShopStore';
import { useCmsStore } from './store/useCmsStore';
import { useCatalogStore } from './store/useCatalogStore';
import { useConnectivityStore } from './store/useConnectivityStore';
import { checkBackendHealth } from './services/connectivity';
import { ServiceUnavailableOverlay } from './components/common/RecoveryUI';
import { StorefrontLayout } from './components/storefront/StorefrontLayout';
import { HomePage } from './pages/storefront/HomePage';
import { CatalogPage } from './pages/storefront/CatalogPage';
import { ProductDetailPage } from './pages/storefront/ProductDetailPage';

const CartPage = lazy(() => import('./pages/storefront/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('./pages/storefront/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrderConfirmationPage = lazy(() => import('./pages/storefront/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })));
const LoginPage = lazy(() => import('./pages/storefront/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/storefront/AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/storefront/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/storefront/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const AccountLayout = lazy(() => import('./pages/storefront/AccountPages').then((m) => ({ default: m.AccountLayout })));
const AccountDashboardPage = lazy(() => import('./pages/storefront/AccountPages').then((m) => ({ default: m.AccountDashboardPage })));
const AccountOrdersPage = lazy(() => import('./pages/storefront/AccountPages').then((m) => ({ default: m.AccountOrdersPage })));
const AccountOrderDetailPage = lazy(() => import('./pages/storefront/AccountPages').then((m) => ({ default: m.AccountOrderDetailPage })));
const AccountProfilePage = lazy(() => import('./pages/storefront/AccountPages').then((m) => ({ default: m.AccountProfilePage })));
const WishlistPage = lazy(() => import('./pages/storefront/WishlistPage').then((m) => ({ default: m.WishlistPage })));
const TrackOrderPage = lazy(() => import('./pages/storefront/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })));
const CollectionsPage = lazy(() => import('./pages/storefront/CollectionsPage').then((m) => ({ default: m.CollectionsPage })));
const FabricsPage = lazy(() => import('./pages/storefront/FabricsPage').then((m) => ({ default: m.FabricsPage })));
const AboutPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.ContactPage })));
const ShippingPolicyPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.ShippingPolicyPage })));
const ReturnsPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.ReturnsPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.TermsPage })));
const FAQPage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.FAQPage })));
const SizeGuidePage = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.SizeGuidePage })));
const NotFoundPage = lazy(() => import('./pages/storefront/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

const AdminLayout = lazy(() => import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })));
const AdminProductFormPage = lazy(() => import('./pages/admin/AdminProductFormPage').then((m) => ({ default: m.AdminProductFormPage })));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage').then((m) => ({ default: m.AdminCategoriesPage })));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPages').then((m) => ({ default: m.AdminOrdersPage })));
const AdminOrderDetailPage = lazy(() => import('./pages/admin/AdminOrdersPages').then((m) => ({ default: m.AdminOrderDetailPage })));
const AdminHomepageBuilderPage = lazy(() => import('./pages/admin/AdminHomepageBuilderPage').then((m) => ({ default: m.AdminHomepageBuilderPage })));
const AdminBannersPage = lazy(() => import('./pages/admin/AdminBannersPage').then((m) => ({ default: m.AdminBannersPage })));
const AdminNavigationPage = lazy(() => import('./pages/admin/AdminNavigationPage').then((m) => ({ default: m.AdminNavigationPage })));
const AdminMediaPage = lazy(() => import('./pages/admin/AdminMediaPage').then((m) => ({ default: m.AdminMediaPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPages').then((m) => ({ default: m.AdminSettingsPage })));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminSettingsPages').then((m) => ({ default: m.AdminProfilePage })));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage })));
const AdminCustomerDetailPage = lazy(() => import('./pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomerDetailPage })));
const AdminInventoryPage = lazy(() => import('./pages/admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage })));
const AdminCouponsPage = lazy(() => import('./pages/admin/AdminCouponsPage').then((m) => ({ default: m.AdminCouponsPage })));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage').then((m) => ({ default: m.AdminReviewsPage })));
const AdminSizeGuidesPage = lazy(() => import('./pages/admin/AdminSizeGuidesPage').then((m) => ({ default: m.AdminSizeGuidesPage })));
const AdminFabricsPage = lazy(() => import('./pages/admin/AdminFabricsPage').then((m) => ({ default: m.AdminFabricsPage })));
const AdminCollectionsPage = lazy(() => import('./pages/admin/AdminCollectionsPage').then((m) => ({ default: m.AdminCollectionsPage })));

function RouteFallback() {
  return <div className="mz-container py-16"><ZevranoLoader variant="inline" label="Loading page…" /></div>;
}

export default function App() {
  const bootstrap = useShopStore((s) => s.bootstrap);
  const authReady = useShopStore((s) => s.authReady);
  const bootstrapCatalog = useCatalogStore((s) => s.bootstrap);
  const catalogLoading = useCatalogStore((s) => s.loading);
  const catalogHydrated = useCatalogStore((s) => s.cacheHydrated);
  const hasCachedProducts = useCatalogStore((s) => s.hasCached.products);
  const bootstrapCms = useCmsStore((s) => s.bootstrap);
  const cmsLoading = useCmsStore((s) => s.loading);
  const cmsHydrated = useCmsStore((s) => s.cacheHydrated);
  const hasCachedSections = useCmsStore((s) => s.hasCached.homepageSections);
  const setOnline = useConnectivityStore((s) => s.setOnline);
  const serviceUnavailable = useConnectivityStore((s) => s.serviceUnavailable);
  const setServiceUnavailable = useConnectivityStore((s) => s.setServiceUnavailable);
  const [bootDismissed, setBootDismissed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryMessage, setRetryMessage] = useState('');

  useEffect(() => {
    bootstrap().catch(() => {});
    bootstrapCatalog?.().catch?.(() => {});
    bootstrapCms?.().catch?.(() => {});
  }, [bootstrap, bootstrapCatalog, bootstrapCms]);

  useEffect(() => {
    if (bootDismissed) return;
    const settled = !catalogLoading && !cmsLoading;
    const hasWarmCache = catalogHydrated && cmsHydrated && (hasCachedProducts || hasCachedSections);
    if (authReady && (settled || hasWarmCache)) {
      const t = window.setTimeout(() => setBootDismissed(true), 120);
      return () => window.clearTimeout(t);
    }
  }, [bootDismissed, authReady, catalogLoading, cmsLoading, catalogHydrated, cmsHydrated, hasCachedProducts, hasCachedSections]);

  useEffect(() => {
    const failsafe = window.setTimeout(() => setBootDismissed(true), 1800);
    return () => window.clearTimeout(failsafe);
  }, []);

  const restoreConnection = useCallback(async () => {
    setServiceUnavailable(false);
    setRetryMessage('');
    await Promise.allSettled([
      bootstrap(),
      bootstrapCatalog?.(),
      bootstrapCms?.(),
    ]);
  }, [bootstrap, bootstrapCatalog, bootstrapCms, setServiceUnavailable]);

  const handleTryAgain = useCallback(async () => {
    setRetrying(true);
    setRetryMessage('');
    try {
      const healthy = await checkBackendHealth();
      if (healthy) {
        await restoreConnection();
      } else {
        setRetryMessage('Still unable to connect. Please try again in a moment.');
      }
    } finally {
      setRetrying(false);
    }
  }, [restoreConnection]);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      void (async () => {
        const healthy = await checkBackendHealth();
        if (healthy) await restoreConnection();
      })();
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [restoreConnection, setOnline]);

  // Restore the original page automatically once the database/API recovers.
  useEffect(() => {
    if (!serviceUnavailable) return;
    let cancelled = false;
    const poll = window.setInterval(async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const healthy = await checkBackendHealth();
      if (healthy && !cancelled) await restoreConnection();
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [serviceUnavailable, restoreConnection]);

  return (
    <BrowserRouter>
      {!bootDismissed && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#F8F8F6]">
          <ZevranoLoader variant="dark" showWordmark showBar label="Preparing ZEVRANO" />
        </div>
      )}
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<CatalogPage mode="all" />} />
            <Route path="/men" element={<CatalogPage mode="men" />} />
            <Route path="/women" element={<CatalogPage mode="women" />} />
            <Route path="/category/:slug" element={<CatalogPage mode="category" />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/collections/:slug" element={<CatalogPage mode="collection" />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/track-order" element={<TrackOrderPage />} />
            <Route path="/fabrics" element={<FabricsPage />} />
            <Route path="/size-guide" element={<SizeGuidePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
            <Route path="/returns" element={<ReturnsPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/faq" element={<FAQPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/account" element={<AccountLayout />}>
              <Route index element={<AccountDashboardPage />} />
              <Route path="orders" element={<AccountOrdersPage />} />
              <Route path="orders/:orderId" element={<AccountOrderDetailPage />} />
              <Route path="profile" element={<AccountProfilePage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="products/new" element={<AdminProductFormPage />} />
            <Route path="products/:id/edit" element={<AdminProductFormPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="orders/:orderId" element={<AdminOrderDetailPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="customers/:customerId" element={<AdminCustomerDetailPage />} />
            <Route path="coupons" element={<AdminCouponsPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="homepage" element={<AdminHomepageBuilderPage />} />
            <Route path="homepage-builder" element={<AdminHomepageBuilderPage />} />
            <Route path="banners" element={<AdminBannersPage />} />
            <Route path="collections" element={<AdminCollectionsPage />} />
            <Route path="fabrics" element={<AdminFabricsPage />} />
            <Route path="size-guides" element={<AdminSizeGuidesPage />} />
            <Route path="navigation" element={<AdminNavigationPage />} />
            <Route path="media" element={<AdminMediaPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="settings/profile" element={<AdminProfilePage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </Suspense>
      <ToastContainer />
      <ServiceUnavailableOverlay
        visible={serviceUnavailable}
        onTryAgain={handleTryAgain}
        retrying={retrying}
        retryMessage={retryMessage}
      />
    </BrowserRouter>
  );
}



