import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from './components/common/ScrollToTop';
import { ToastContainer } from './components/common/ToastContainer';
import { FullScreenLoader } from './components/common/ZevranoLoader';
import { AdminLayout } from './components/admin/AdminLayout';
import { StorefrontLayout } from './components/storefront/StorefrontLayout';
import { useShopStore } from './store/useShopStore';
import { useCmsStore } from './store/useCmsStore';
import { useCatalogStore } from './store/useCatalogStore';
import { useConnectivityStore } from './store/useConnectivityStore';

// Storefront pages
import { HomePage } from './pages/storefront/HomePage';
import { CatalogPage } from './pages/storefront/CatalogPage';
import { ProductDetailPage } from './pages/storefront/ProductDetailPage';
import { CartPage } from './pages/storefront/CartPage';
import { CheckoutPage } from './pages/storefront/CheckoutPage';
import { OrderConfirmationPage } from './pages/storefront/OrderConfirmationPage';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from './pages/storefront/AuthPages';
import { AccountLayout, AccountDashboardPage, AccountOrdersPage, AccountOrderDetailPage, AccountProfilePage } from './pages/storefront/AccountPages';
import { WishlistPage } from './pages/storefront/WishlistPage';
import { TrackOrderPage } from './pages/storefront/TrackOrderPage';
import { CollectionsPage } from './pages/storefront/CollectionsPage';
import { FabricsPage } from './pages/storefront/FabricsPage';
import { AboutPage, ContactPage, ShippingReturnsPage, PrivacyPolicyPage, SizeGuidePage, NotFoundPage } from './pages/storefront/InfoPages';

// Admin pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminProductFormPage } from './pages/admin/AdminProductFormPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminOrdersPage, AdminOrderDetailPage } from './pages/admin/AdminOrdersPages';
import { AdminHomepageBuilderPage } from './pages/admin/AdminHomepageBuilderPage';
import { AdminBannersPage } from './pages/admin/AdminBannersPage';
import { AdminNavigationPage } from './pages/admin/AdminNavigationPage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import { AdminSettingsPage, AdminFooterSettingsPage, AdminProfileSettingsPage } from './pages/admin/AdminSettingsPages';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminCouponsPage } from './pages/admin/AdminCouponsPage';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage';
import { AdminSizeGuidesPage } from './pages/admin/AdminSizeGuidesPage';
import { AdminFabricsPage } from './pages/admin/AdminFabricsPage';
import { AdminCollectionsPage } from './pages/admin/AdminCollectionsPage';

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

  const [bootDismissed, setBootDismissed] = useState(false);

  useEffect(() => {
    bootstrap().catch(() => {});
    bootstrapCatalog?.().catch?.(() => {});
    bootstrapCms?.().catch?.(() => {});
  }, [bootstrap, bootstrapCatalog, bootstrapCms]);

  // Dismiss initial full-screen ZEVRANO loader once hydrated/ready or failsafe ceiling reached
  useEffect(() => {
    if (bootDismissed) return;
    const settled = !catalogLoading && !cmsLoading;
    const hasWarmCache = catalogHydrated && cmsHydrated && (hasCachedProducts || hasCachedSections);
    if (authReady && (settled || hasWarmCache)) {
      const t = window.setTimeout(() => setBootDismissed(true), 120);
      return () => window.clearTimeout(t);
    }
  }, [
    bootDismissed,
    authReady,
    catalogLoading,
    cmsLoading,
    catalogHydrated,
    cmsHydrated,
    hasCachedProducts,
    hasCachedSections,
  ]);

  useEffect(() => {
    const failsafe = window.setTimeout(() => setBootDismissed(true), 1800);
    return () => window.clearTimeout(failsafe);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      bootstrap().catch(() => {});
      bootstrapCatalog?.().catch?.(() => {});
      bootstrapCms?.().catch?.(() => {});
    };
    const handleOffline = () => {
      setOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [bootstrap, bootstrapCatalog, bootstrapCms, setOnline]);

  return (
    <BrowserRouter>
      <FullScreenLoader visible={!bootDismissed} label="Preparing ZEVRANO Atelier" />
      <ScrollToTop />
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
          <Route path="/shipping-returns" element={<ShippingReturnsPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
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
          <Route path="settings/footer" element={<AdminFooterSettingsPage />} />
          <Route path="settings/profile" element={<AdminProfileSettingsPage />} />
          <Route path="profile" element={<AdminProfileSettingsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}

