import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandImage } from '../../components/common/BrandImage';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { cmToInches, cn } from '../../utils/format';
import { submitContactMessage } from '../../services/catalog.service';
import { getErrorMessage } from '../../services/api';
import { Seo, seoSiteUrl } from '../../components/common/Seo';

export function AboutPage() {
  const brandName = useCmsStore((s) => s.settings.brandName) || 'ZEVRANO';
  return (
    <div className="bg-white">
      <Seo
        title={`About ${brandName}`}
        description={`Learn about ${brandName}, a contemporary Pakistani clothing brand focused on clean design and premium everyday essentials.`}
        canonicalPath="/about"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
            { '@type': 'ListItem', position: 2, name: 'About', item: seoSiteUrl ? `${seoSiteUrl}/about` : '/about' },
          ],
        }}
      />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-10 md:py-14">
        <div className="mz-container max-w-3xl">
          <p className="text-xs font-medium text-[#626B55]">About {brandName}</p>
          <h1 className="mt-2 font-display text-3xl font-medium leading-tight tracking-[-0.015em] text-[#171717] md:text-5xl">
            Contemporary clothing grounded in proportion and restraint
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#444441] md:text-base">
            {brandName} is a contemporary clothing and modern streetwear label focused on clean daily
            silhouettes. Our approach prioritizes garment weight, thoughtful tailoring, and calm,
            interchangeable neutrals over loud graphics or disposable trends.
          </p>
        </div>
      </section>

      <section className="mz-section">
        <div className="mz-container grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-[#F5F5F2] lg:col-span-8 lg:aspect-auto">
            <BrandImage
              src={STUDIO_ASSETS.brandBanner}
              alt={`${brandName} editorial silhouettes on a stone terrace`}
              preset="center"
            />
          </div>
          <div className="flex flex-col justify-between rounded-2xl border border-[#E8E8E5] bg-[#F5F5F2]/60 p-6 lg:col-span-4 lg:p-8">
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
              className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#343B2E]"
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
      <Seo
        title="Size Guide"
        description="Flat garment measurements in centimeters and inches to help choose the right fit."
        canonicalPath="/size-guide"
      />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
        <div className="mz-container flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#171717]">Size Guide</h1>
            <p className="mt-1 text-sm text-[#444441]">
              Flat garment measurements synced directly with the Admin Size Guide Manager.
            </p>
          </div>
          <div className="flex rounded-full border border-[#E8E8E5] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setUnit('cm')}
              className={cn(
                'rounded-full px-3.5 py-1.5 transition-colors',
                unit === 'cm' ? 'bg-[#171717] font-medium text-white' : 'text-[#666663]'
              )}
            >
              Centimeters (cm)
            </button>
            <button
              type="button"
              onClick={() => setUnit('in')}
              className={cn(
                'rounded-full px-3.5 py-1.5 transition-colors',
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
              <div className="overflow-x-auto rounded-2xl border border-[#E8E8E5]">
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
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSending(true);
    setError('');
    setSent(false);
    try {
      await submitContactMessage({ name: name.trim(), email: email.trim(), message: message.trim() });
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send message.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white mz-section">
      <Seo
        title="Contact"
        description="Contact our studio team for sizing assistance, order inquiries, or wholesale conversations."
        canonicalPath="/contact"
      />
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
            <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-[#E8E8E5] bg-white p-5 sm:p-6">
              <p className="text-xs text-[#666663]">
                Send us an inquiry and our team will respond by email.
              </p>
              {error && (
                <div className="rounded-lg border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
                  {error}
                </div>
              )}
              {sent && (
                <div className="rounded-lg border border-[#CBD3C2] bg-[#F1F4EE] px-4 py-3 text-xs text-[#343B2E]">
                  Thank you — your message has been received.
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
                disabled={sending}
                className="h-11 rounded-full bg-[#171717] px-6 text-xs font-medium text-white transition-colors hover:bg-[#343B2E] disabled:opacity-60"
              >
                {sending ? 'Sending…' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}


export function FAQPage() {
  const faqs = [
    ['Do you offer Cash on Delivery?', 'Yes. ZEVRANO supports Cash on Delivery across Pakistan for eligible orders.'],
    ['How do I confirm my order?', 'After entering delivery details at checkout, we send a 6-digit email OTP. Your order is placed only after successful verification.'],
    ['How long does delivery take?', 'Delivery timelines vary by city and courier. Track your order using your order number and phone number on the Track Order page.'],
    ['Can I return or exchange an item?', 'Contact support with your order number. Eligible unworn items with tags may be exchanged according to policy.'],
  ];
  return (
    <div className="bg-white">
      <Seo title="FAQ" description="Answers to common ZEVRANO questions about orders, delivery, COD, and returns." canonicalPath="/faq" />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10"><div className="mz-container"><p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">Help</p><h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Frequently Asked Questions</h1></div></section>
      <section className="mz-section"><div className="mz-container max-w-3xl space-y-4">{faqs.map(([q,a]) => (<div key={q} className="rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-5"><h2 className="text-sm font-medium text-[#171717]">{q}</h2><p className="mt-2 text-sm leading-relaxed text-[#444441]">{a}</p></div>))}</div></section>
    </div>
  );
}

export function ShippingPolicyPage() {
  return (
    <div className="bg-white">
      <Seo title="Shipping Policy" description="ZEVRANO shipping policy, delivery timelines, and Cash on Delivery information across Pakistan." canonicalPath="/shipping-policy" />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10"><div className="mz-container"><p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">Customer Care</p><h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Shipping Policy</h1></div></section>
      <section className="mz-section"><div className="mz-container max-w-3xl rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-6 text-sm leading-relaxed text-[#444441] space-y-3"><p>ZEVRANO ships across Pakistan. Shipping fees and free-shipping thresholds are shown at checkout based on current store settings.</p><p>Orders are processed after email OTP verification. Delivery times depend on destination and courier operations.</p><p>For delivery questions, contact support with your order number.</p></div></section>
    </div>
  );
}

export function ReturnsPage() {
  return (
    <div className="bg-white">
      <Seo title="Returns & Exchanges" description="ZEVRANO returns and exchanges policy for orders placed online." canonicalPath="/returns" />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10"><div className="mz-container"><p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">Customer Care</p><h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Returns &amp; Exchanges</h1></div></section>
      <section className="mz-section"><div className="mz-container max-w-3xl rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-6 text-sm leading-relaxed text-[#444441] space-y-3"><p>If you received an incorrect or defective item, contact ZEVRANO support with your order number and photos.</p><p>Exchange eligibility depends on product condition and policy. Items should be unworn, unwashed, and with original tags where applicable.</p><p>For assistance, use the <Link to="/contact" className="font-medium text-[#171717] underline underline-offset-4">Contact page</Link>.</p></div></section>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="bg-white">
      <Seo title="Terms & Conditions" description="ZEVRANO terms and conditions for using our website and placing orders." canonicalPath="/terms" />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10"><div className="mz-container"><p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">Legal</p><h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Terms &amp; Conditions</h1></div></section>
      <section className="mz-section"><div className="mz-container max-w-3xl rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-6 text-sm leading-relaxed text-[#444441] space-y-3"><p>By using ZEVRANO, you agree to provide accurate account and order information. Product availability, pricing, and promotions may change without notice.</p><p>Orders are confirmed only after successful checkout verification. ZEVRANO may cancel or limit orders in cases of suspected fraud, incorrect pricing, or stock unavailability.</p><p>For questions about these terms, contact our support team.</p></div></section>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="bg-white">
      <Seo title="Privacy Policy" description="How ZEVRANO collects and uses personal information for orders, accounts, and support." canonicalPath="/privacy-policy" />
      <section className="border-b border-[#E8E8E5] bg-[#F5F5F2]/60 py-8 md:py-10">
        <div className="mz-container">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">Legal</p>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#171717]">Privacy Policy</h1>
        </div>
      </section>
      <section className="mz-section">
        <div className="mz-container max-w-3xl rounded-2xl border border-[#E8E8E5] bg-[#FAFAF8] p-6 text-sm leading-relaxed text-[#444441] space-y-3">
          <p>ZEVRANO collects information you provide when creating an account, placing an order, or contacting support, such as name, email, phone number, and delivery address.</p>
          <p>This information is used to process orders, verify checkout, provide customer support, and improve store operations. Payment is collected as Cash on Delivery; ZEVRANO does not collect card details on this website.</p>
          <p>We do not sell your personal information. Service providers used for hosting, email delivery, and media storage process data only as needed to operate the store.</p>
        </div>
      </section>
    </div>
  );
}
