import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { ProductCard } from '../../components/storefront/ProductCard';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import { Seo } from '../../components/common/Seo';

export function WishlistPage() {
  const wishlist = useShopStore((s) => s.wishlist);
  const user = useShopStore((s) => s.user);
  const clearWishlist = useShopStore((s) => s.clearWishlist);
  const products = useCatalogStore((s) => s.products);

  const savedProducts = wishlist
    .map((id) => products.find((p) => p.id === id && p.status === 'active'))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="bg-white">
      <Seo title="Wishlist" description="Your saved ZEVRANO items." canonicalPath="/wishlist" noindex />
      <section className="border-b border-[#E8E3DC] bg-[#F5F5F5]/60 py-8 md:py-10">
        <div className="mz-container flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#171717]">Wishlist</h1>
            <p className="mt-1 text-sm text-[#77736D] tabular-nums">
              {user
                ? `${savedProducts.length} saved ${savedProducts.length === 1 ? 'item' : 'items'} · Synced to your account`
                : 'Sign in to save and sync your wishlist across devices'}
            </p>
          </div>
          {savedProducts.length > 0 && (
            <button
              type="button"
              onClick={() => clearWishlist()}
              className="text-xs font-medium text-[#77736D] underline underline-offset-4 hover:text-[#171717]"
            >
              Clear wishlist
            </button>
          )}
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container">
          {savedProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-[#F5F5F5]/40 py-16 text-center px-4">
              <Heart className="mx-auto h-8 w-8 text-[#777777]" strokeWidth={1.5} />
              <h2 className="mt-4 font-display text-lg font-medium text-[#171717]">
                No saved garments yet
              </h2>
              <p className="mt-1.5 text-sm text-[#1F1F1F]">
                Select the heart icon on any piece to keep it here for later.
              </p>
              <Link
                to="/shop"
                className="mt-6 inline-flex h-10 items-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#8C7258]"
              >
                Explore Products
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-4 sm:gap-y-6 md:grid-cols-4 lg:gap-x-5">
              {savedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
