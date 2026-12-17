import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandImage } from '../../components/common/BrandImage';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { cmToInches, cn } from '../../utils/format';

export function AboutPage() {
  return (
    <div className="bg-white">
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-10 md:py-14">
        <div className="mz-container max-w-3xl">
          <p className="text-xs font-medium text-[#626B55]">About MUZAVE</p>
          <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-[-0.015em] text-[#171717] md:text-5xl">
            Contemporary clothing grounded in proportion and restraint
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#444441] md:text-base">
            MUZAVE is a contemporary clothing and modern streetwear label focused on clean daily
            silhouettes. Our approach prioritizes garment weight, thoughtful tailoring, and calm,
            interchangeable neutrals over loud graphics or disposable trends.
          </p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="aspect-[16/10] overflow-hidden bg-[#F5F5F2] lg:col-span-8 lg:aspect-auto">
            <BrandImage
              src={STUDIO_ASSETS.brandBanner}
              alt="MUZAVE editorial silhouettes on a stone terrace"
              preset="center"
            />
          </div>
          <div className="flex flex-col justify-between border border-[#E8E8E5] bg-[#F5F5F2]/60 p-6 lg:col-span-4 lg:p-8">
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-medium text-[#171717]">
                  01. Disciplined Palette
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444441]">
                  Every line rotates around pure white, obsidian black, warm stone, soft charcoal,
                  and muted olive so pieces pair naturally without effort.
                </p>
              </div>
              <div className="border-t border-[#E8E8E5] pt-5">
                <h2 className="font-display text-lg font-medium text-[#171717]">
                  02. Honest Structure
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444441]">
                  From dense combed jersey and brushed fleece to crisp cotton poplin and woven
                  twill, each fabric is selected to hold its silhouette through everyday wear.
                </p>
              </div>
              <div className="border-t border-[#E8E8E5] pt-5">
                <h2 className="font-display text-lg font-medium text-[#171717]">
                  03. Balanced Fit
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444441]">
                  Relaxed shoulders, clean hems, and measured trouser drapes bridge casual
                  streetwear ease with modern, tailored clarity.
                </p>
              </div>
            </div>
            <Link
              to="/shop"
              className="mt-8 inline-flex h-11 items-center justify-center bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
            >
              Explore the Catalog
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export function SizeGuidePage() {
  const sizeGuides = useCatalogStore((s) => s.sizeGuides);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');

  return (
    <div className="bg-white">
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
        <div className="mz-container flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#171717]">Size Guide</h1>
            <p className="mt-1 text-sm text-[#444441]">
              Flat garment measurements synced directly with the Admin Size Guide Manager.
            </p>
          </div>
          <div className="flex border border-[#E8E8E5] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setUnit('cm')}
              className={cn(
                'px-3 py-1.5 transition-colors',
                unit === 'cm' ? 'bg-[#171717] font-medium text-white' : 'text-[#666663]'
              )}
            >
              Centimeters (cm)
            </button>
            <button
              type="button"
              onClick={() => setUnit('in')}
              className={cn(
                'px-3 py-1.5 transition-colors',
                unit === 'in' ? 'bg-[#171717] font-medium text-white' : 'text-[#666663]'
              )}
            >
              Inches (in)
            </button>
          </div>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container space-y-10">
          {sizeGuides.map((guide) => (
            <div key={guide.id} className="space-y-3">
              <div>
                <h2 className="font-display text-xl font-medium text-[#171717]">{guide.title}</h2>
                <p className="mt-1 max-w-2xl text-sm text-[#666663]">{guide.fitNote}</p>
              </div>
              <div className="overflow-x-auto border border-[#E8E8E5]">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-xs font-medium text-[#444441]">
                      <th className="px-4 py-3">Size</th>
                      {guide.columns.map((col) => (
                        <th key={col.key} className="px-4 py-3 text-right tabular-nums">
                          {col.label} ({unit})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E8E5]">
                    {guide.rows.map((row) => (
                      <tr key={row.size} className="hover:bg-[#F5F5F2]/40">
                        <td className="px-4 py-2.5 font-medium text-[#171717]">{row.size}</td>
                        {guide.columns.map((col) => {
                          const raw = row.measurements[col.key] ?? 0;
                          return (
                            <td
                              key={col.key}
                              className="px-4 py-2.5 text-right text-[#444441] tabular-nums"
                            >
                              {unit === 'cm' ? raw : cmToInches(raw)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const settings = useCmsStore((s) => s.settings);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="bg-white mz-section">
      <div className="mz-container max-w-4xl">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <h1 className="font-display text-3xl font-medium text-[#171717]">Contact</h1>
            <p className="text-sm leading-relaxed text-[#444441]">
              Reach out for sizing assistance, order inquiries, or wholesale conversations.
            </p>
            <dl className="space-y-3 border-t border-[#E8E8E5] pt-4 text-sm">
              <div>
                <dt className="text-xs text-[#666663]">Email</dt>
                <dd className="text-[#171717]">{settings.contactEmail}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#666663]">Phone</dt>
                <dd className="text-[#171717]">{settings.contactPhone}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#666663]">Studio</dt>
                <dd className="text-[#171717]">{settings.studioCity}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#666663]">Hours</dt>
                <dd className="text-[#171717]">{settings.supportHours}</dd>
              </div>
              {(settings.instagramHandle || settings.tiktokHandle) && (
                <div>
                  <dt className="text-xs text-[#666663]">Social</dt>
                  <dd className="text-[#171717]">
                    {settings.instagramHandle ? `Instagram ${settings.instagramHandle}` : ''}
                    {settings.instagramHandle && settings.tiktokHandle ? ' · ' : ''}
                    {settings.tiktokHandle ? `TikTok ${settings.tiktokHandle}` : ''}
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <div className="md:col-span-7">
            <form onSubmit={handleSubmit} className="space-y-4 border border-[#E8E8E5] p-6">
              <p className="text-xs text-[#666663]">
                Frontend prototype form — messages are not sent to a mail server.
              </p>
              {sent && (
                <div className="border border-[#CBD3C2] bg-[#F1F4EE] px-4 py-3 text-xs text-[#343B2E]">
                  Your message was captured locally for demonstration.
                </div>
              )}
              <div>
                <label htmlFor="c-name" className="mb-1.5 block text-xs font-medium text-[#171717]">
                  Name
                </label>
                <input
                  id="c-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mz-input"
                />
              </div>
              <div>
                <label htmlFor="c-email" className="mb-1.5 block text-xs font-medium text-[#171717]">
                  Email
                </label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mz-input"
                />
              </div>
              <div>
                <label htmlFor="c-msg" className="mb-1.5 block text-xs font-medium text-[#171717]">
                  Message
                </label>
                <textarea
                  id="c-msg"
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mz-input resize-none"
                />
              </div>
              <button
                type="submit"
                className="h-11 bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
              >
                Send Demo Message
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mz-container py-24 text-center">
      <p className="font-mono text-xs text-[#666663]">404</p>
      <h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Page not found</h1>
      <p className="mt-2 text-sm text-[#666663]">
        The page you requested does not exist in this storefront.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex h-10 items-center bg-[#171717] px-5 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          Back to Home
        </Link>
        <Link
          to="/shop"
          className="inline-flex h-10 items-center border border-[#E8E8E5] px-5 text-xs font-medium text-[#171717] hover:border-[#171717]"
        >
          Shop All
        </Link>
      </div>
    </div>
  );
}
