import { Link } from 'react-router-dom';
import { Seo } from '../../components/common/Seo';

export function NotFoundPage() {
  return (
    <div className="mz-container py-20 text-center">
      <Seo title="Page Not Found" description="The page you requested could not be found on ZEVRANO." noindex />
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#626B55]">404</p>
      <h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Page not found</h1>
      <p className="mt-3 text-sm text-[#666663]">The page may have moved, been removed, or the URL may be incorrect.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="inline-flex h-10 items-center rounded-full bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]">Go Home</Link>
        <Link to="/shop" className="inline-flex h-10 items-center rounded-full border border-[#171717] px-5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F2]">Shop</Link>
      </div>
    </div>
  );
}
