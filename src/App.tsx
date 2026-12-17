import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/admin/AdminLayout';
import { ScrollToTop } from './components/common/ScrollToTop';
import { StorefrontLayout } from './components/storefront/StorefrontLayout';

import {
  AccountLayout,
  AccountOrderDetailPage,
  AccountOrdersPage,
  AccountOverviewPage,
  AccountProfilePage,
} from './pages/storefront/AccountPages';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/storefront/AuthPages';
import { CartPage } from './pages/storefront/CartPage';
import { CatalogPage } from './pages/storefront/CatalogPage';
import { CheckoutPage } from './pages/storefront/CheckoutPage';
import { CollectionsPage } from './pages/storefront/CollectionsPage';
import { FabricsPage } from './pages/storefront/FabricsPage';
import { HomePage } from './pages/storefront/HomePage';
import { AboutPage, ContactPage, NotFoundPage, SizeGuidePage } from './pages/storefront/InfoPages';
import { OrderConfirmationPage } from './pages/storefront/OrderConfirmationPage';
import { ProductDetailPage } from './pages/storefront/ProductDetailPage';
import { TrackOrderPage } from './pages/storefront/TrackOrderPage';
import { WishlistPage } from './pages/storefront/WishlistPage';

import { AdminBannersPage } from './pages/admin/AdminBannersPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminCollectionsPage } from './pages/admin/AdminCollectionsPage';
import { AdminCouponsPage } from './pages/admin/AdminCouponsPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminFabricsPage } from './pages/admin/AdminFabricsPage';
import { AdminHomepageBuilderPage } from './pages/admin/AdminHomepageBuilderPage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import { AdminNavigationPage } from './pages/admin/AdminNavigationPage';
import { AdminOrderDetailPage, AdminOrdersPage } from './pages/admin/AdminOrdersPages';
import { AdminProductFormPage } from './pages/admin/AdminProductFormPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage';
import { AdminProfilePage, AdminSettingsPage } from './pages/admin/AdminSettingsPages';
import { AdminSizeGuidesPage } from './pages/admin/AdminSizeGuidesPage';

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* Storefront */}
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<CatalogPage mode="all" />} />
          <Route path="/products" element={<CatalogPage mode="all" />} />
          <Route path="/men" element={<CatalogPage mode="men" />} />
          <Route path="/women" element={<CatalogPage mode="women" />} />
          <Route path="/t-shirts" element={<CatalogPage mode="category" fixedSlug="t-shirts" />} />
          <Route path="/shirts" element={<CatalogPage mode="category" fixedSlug="shirts" />} />
          <Route path="/trousers" element={<CatalogPage mode="category" fixedSlug="trousers" />} />
          <Route path="/hoodies" element={<CatalogPage mode="category" fixedSlug="hoodies" />} />
          <Route path="/category/:slug" element={<CatalogPage mode="category" />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/collections/:slug" element={<CatalogPage mode="collection" />} />
          <Route path="/fabrics" element={<FabricsPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/size-guide" element={<SizeGuidePage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Customer Auth (Local Demo UI) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Customer Account (Local Demo UI) */}
          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<AccountOverviewPage />} />
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="orders" element={<AccountOrdersPage />} />
            <Route path="orders/:orderId" element={<AccountOrderDetailPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Admin Dashboard (19 Modules, Frontend-Only Prototype) */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="products/new" element={<AdminProductFormPage />} />
          <Route path="products/:id/edit" element={<AdminProductFormPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="collections" element={<AdminCollectionsPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/:id" element={<AdminOrderDetailPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="homepage-builder" element={<AdminHomepageBuilderPage />} />
          <Route path="banners" element={<AdminBannersPage />} />
          <Route path="fabrics" element={<AdminFabricsPage />} />
          <Route path="navigation" element={<AdminNavigationPage />} />
          <Route path="size-guides" element={<AdminSizeGuidesPage />} />
          <Route path="coupons" element={<AdminCouponsPage />} />
          <Route path="reviews" element={<AdminReviewsPage />} />
          <Route path="media" element={<AdminMediaPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="profile" element={<AdminProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
