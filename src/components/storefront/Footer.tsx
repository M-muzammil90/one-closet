import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { getSafeLink } from '../../utils/format';

export function Footer() {
  const settings = useCmsStore((s) => s.settings);
  const footerColumns = useCmsStore((s) => s.footerColumns);
  const categories = useCatalogStore((s) => s.categories);

  const shopCategories = useMemo(
    () =>
      categories
        .filter((c) => c.enabled && !c.archived && c.showInNav)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [categories]
  );

  return (
    <footer className="bg-[#171717] text-white">
      <div className="mz-container py-10 sm:py-12 lg:py-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:grid-cols-12 lg:gap-8">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-4 lg:col-span-4 space-y-4">
            <Link
              to="/"
              className="inline-block font-display text-lg font-semibold tracking-[0.2em] text-white sm:text-xl sm:tracking-[0.24em]"
            >
              {settings.brandName || 'MUZAVE'}
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-white/75">
              Contemporary clothing and modern streetwear shaped around clean proportion, dense
              fabrics, and a restrained neutral palette.
            </p>
            <div className="space-y-1 pt-1 text-xs text-white/65">
              <p>{settings.studioCity}</p>
              <p>{settings.contactEmail}</p>
              <p>{settings.supportHours}</p>
              {(settings.instagramHandle || settings.tiktokHandle) && (
                <p className="pt-1 text-white/55">
                  {settings.instagramHandle ? `IG ${settings.instagramHandle}` : ''}
                  {settings.instagramHandle && settings.tiktokHandle ? ' · ' : ''}
                  {settings.tiktokHandle ? `TikTok ${settings.tiktokHandle}` : ''}
                </p>
              )}
            </div>
          </div>

          {/* Dynamic categories column */}
          <div className="col-span-1 lg:col-span-2">
            <h3 className="text-xs font-medium tracking-wider text-white/60">Shop</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/shop" className="text-white/85 transition-colors hover:text-white">
                  All Products
                </Link>
              </li>
              <li>
                <Link to="/men" className="text-white/85 transition-colors hover:text-white">
                  Men
                </Link>
              </li>
              <li>
                <Link to="/women" className="text-white/85 transition-colors hover:text-white">
                  Women
                </Link>
              </li>
              {shopCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="text-white/85 transition-colors hover:text-white"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Editable footer columns */}
          {footerColumns.map((col) => (
            <div key={col.id} className="col-span-1 lg:col-span-2">
              <h3 className="text-xs font-medium tracking-wider text-white/60">{col.title}</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {col.links.map((link) => (
                  <li key={link.id}>
                    <Link
                      to={getSafeLink(link.path)}
                      className="text-white/85 transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/15 pt-6 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} {settings.brandName || 'MUZAVE'}. All rights reserved.
          </p>
          <p className="text-white/55">
            Frontend-only prototype · Catalog, orders, and accounts are stored locally in this
            browser.
          </p>
        </div>
      </div>
    </footer>
  );
}
