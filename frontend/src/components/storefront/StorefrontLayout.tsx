import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { ConnectionStatus } from '../common/RecoveryUI';
import { ToastContainer } from '../common/ToastContainer';
import { PageLoader } from '../common/ZevranoLoader';
import { CartDrawer } from './CartDrawer';
import { Footer } from './Footer';
import { Header } from './Header';

export function StorefrontLayout() {
  const { pathname } = useLocation();
  const prevPathRef = useRef(pathname);
  const [routeTransitioning, setRouteTransitioning] = useState(false);

  const catalogStatus = useCatalogStore((s) => s.resourceStatus);
  const catalogLoading = useCatalogStore((s) => s.loading);
  const bootstrapCatalog = useCatalogStore((s) => s.bootstrap);

  const cmsStatus = useCmsStore((s) => s.resourceStatus);
  const cmsLoading = useCmsStore((s) => s.loading);
  const bootstrapCms = useCmsStore((s) => s.bootstrap);

  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setRouteTransitioning(true);
      const t = window.setTimeout(() => setRouteTransitioning(false), 320);
      return () => window.clearTimeout(t);
    }
  }, [pathname]);

  const hasDegraded =
    Object.values(catalogStatus).some((s) => s === 'error') ||
    Object.values(cmsStatus).some((s) => s === 'error');

  const handleRetryAll = () => {
    if (catalogLoading || cmsLoading) return;
    bootstrapCatalog().catch(() => {});
    bootstrapCms().catch(() => {});
  };

  const showTopLoader = routeTransitioning || catalogLoading || cmsLoading;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#171717]">
      <PageLoader
        active={showTopLoader}
        variant="top-bar"
        label={routeTransitioning ? 'Loading Page' : 'Updating Catalog'}
        delayMs={140}
      />
      <Header />
      <ConnectionStatus
        degraded={hasDegraded}
        onRetryAll={handleRetryAll}
        retrying={catalogLoading || cmsLoading}
      />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <ToastContainer />
    </div>
  );
}
