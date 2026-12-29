import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandImage } from '../../components/common/BrandImage';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { cmToInches, cn } from '../../utils/format';
import { submitContactMessage } from '../../services/catalog.service';
import { getErrorMessage } from '../../services/api';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { BRAND_DESCRIPTION, publicBrandName } from '../../utils/brand';

const primaryButton =
  'inline-flex h-12 items-center justify-center rounded-full bg-[#171717] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#3A3A3A] disabled:opacity-60';
const h2 = 'font-display text-2xl font-medium tracking-[-0.025em] text-[#171717] md:text-4xl';

function PageHeader({ title, text }: { title: string; text?: string }) {
  return (
    <header className="mz-container pt-10 text-center md:pt-14">
      <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#171717] md:text-5xl">{title}</h1>
      {text && <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#666666] md:text-base">{text}</p>}
    </header>
  );
}

export function AboutPage() {
  const brandName = publicBrandName(useCmsStore((s) => s.settings.brandName));
  const stories = [
    { title: 'It starts with the fabric', text: 'Carefully considered materials and comfortable textures that feel as good as they look.', image: STUDIO_ASSETS.shirtTrousers },
    { title: 'Made to move with you', text: 'Clean silhouettes and considered proportions you will reach for again and again.', image: STUDIO_ASSETS.menEditorial },
    { title: 'A little less, a lot more', text: 'Neutral everyday shades designed to work together, so getting dressed feels effortless.', image: STUDIO_ASSETS.womenEditorial },
  ];
  const steps = [
    ['Find your fit', 'Choose the size that feels right.'],
    ['Place your order', 'Add your details at checkout.'],
    ['Verify securely', 'Enter the code sent to your email.'],
    ['Delivered to you', 'Pay when your order arrives.'],
  ];
  const absolute = (path: string) => (seoSiteUrl ? `${seoSiteUrl}${path}` : path);

  return (
    <div className="bg-white text-[#171717]">
      <Seo
        title={`About ${brandName}`}
        description={BRAND_DESCRIPTION}
        canonicalPath="/about"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: absolute('/') },
            { '@type': 'ListItem', position: 2, name: 'About', item: absolute('/about') },
          ],
        }}
      />

      {/* Hero */}
      <section className="mz-container py-6 md:py-8">
        <div className="grid overflow-hidden rounded-3xl bg-[#F5F4F1] md:min-h-[500px] md:grid-cols-2">
          <div className="flex flex-col items-start justify-center px-6 py-10 sm:px-10 lg:px-16">
            <h1 className="text-balance font-display text-4xl font-medium leading-[1.08] tracking-[-0.04em] lg:text-[56px]">
              A quieter kind of everyday luxury
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-[#5F5C56] md:text-base md:leading-8">{BRAND_DESCRIPTION}</p>
            <Link to="/shop" className={cn(primaryButton, 'mt-8')}>Explore the collection</Link>
          </div>
          <div className="relative order-first aspect-[4/3] md:order-last md:aspect-auto">
            <div className="absolute inset-0">
              <BrandImage src={STUDIO_ASSETS.brandBanner} alt={`${brandName} fashion editorial`} preset="center" />
            </div>
          </div>
        </div>
      </section>

      {/* Introduction */}
      <section className="mz-container max-w-3xl py-12 text-center md:py-16">
        <h2 className={h2}>Good clothing doesn’t need to say too much</h2>
        <p className="mt-5 text-sm leading-8 text-[#66635D] md:text-base">
          At {brandName}, we believe everyday clothing deserves more thought. We bring together considered fabrics, effortless silhouettes and timeless colours to create clothing that feels right beyond the moment.
        </p>
      </section>

      {/* Values */}
      <section className="mz-container grid gap-8 pb-14 md:grid-cols-3 md:gap-5 md:pb-20">
        {stories.map((story) => (
          <article key={story.title} className="text-center">
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#F4F4F2]">
              <div className="absolute inset-0">
                <BrandImage src={story.image} alt={story.title} preset="top" />
              </div>
            </div>
            <h3 className="mt-5 font-display text-xl font-medium md:text-2xl">{story.title}</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-7 text-[#66635D]">{story.text}</p>
          </article>
        ))}
      </section>

      {/* Ordering */}
      <section className="bg-[#1D1D1B] py-14 text-white md:py-20">
        <div className="mz-container">
          <h2 className="text-center font-display text-2xl font-medium tracking-[-0.025em] md:text-4xl">How ordering works</h2>
          <ol className="mt-10 grid gap-8 text-center sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, text], index) => (
              <li key={title}>
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/30 text-sm font-semibold">{index + 1}</span>
                <h3 className="mt-4 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/65">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Benefits and contact */}
      <section className="mz-container py-12 md:py-16">
        <div className="grid divide-y divide-[#E8E6E1] border-y border-[#E8E6E1] text-center sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            ['Cash on Delivery', 'Pay when your order arrives.'],
            ['3-Day Size Exchange', 'Courier charges are paid by the customer.'],
            ['PKR 250 Delivery', 'One flat charge across Pakistan.'],
          ].map(([title, text]) => (
            <div key={title} className="px-5 py-7">
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-[#66635D]">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-[#66635D]">
          Have a question? <Link to="/contact" className="font-semibold text-[#171717] underline underline-offset-4">Get in touch</Link>
        </p>
      </section>
    </div>
  );
}

export function SizeGuidePage() {
  const sizeGuides = useCatalogStore((s) => s.sizeGuides);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');

  return (
    <div className="bg-white pb-14">
      <Seo
        title="Size Guide"
        description="Flat garment measurements in centimeters and inches to help choose the right fit."
        canonicalPath="/size-guide"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
            { '@type': 'ListItem', position: 2, name: 'Size Guide', item: seoSiteUrl ? `${seoSiteUrl}/size-guide` : '/size-guide' },
          ],
        }}
      />
      <PageHeader title="Size Guide" text="Measure a garment that fits you well, laid flat, and compare it with the chart." />

      <div className="mt-6 flex justify-center">
        <div className="flex rounded-full bg-[#F4F4F4] p-1 text-sm">
          {(['cm', 'in'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={unit === value} onClick={() => setUnit(value)} className={cn('rounded-full px-6 py-2', unit === value ? 'bg-[#171717] font-semibold text-white' : 'text-[#666666]')}>
              {value === 'cm' ? 'Centimeters' : 'Inches'}
            </button>
          ))}
        </div>
      </div>

      <div className="mz-container mt-10 max-w-4xl space-y-12">
        {sizeGuides.map((guide) => (
          <section key={guide.id}>
            <h2 className="font-display text-xl font-medium text-[#171717]">{guide.title}</h2>
            <p className="mt-1 text-sm text-[#666666]">{guide.fitNote}</p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-[#EAEAEA]">
              <table className="w-full whitespace-nowrap text-center text-sm">
                <thead className="bg-[#171717] text-white">
                  <tr>
                    <th className="px-4 py-3">Size</th>
                    {guide.columns.map((col) => (
                      <th key={col.key} className="px-4 py-3 font-medium">{col.label} ({unit})</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {guide.rows.map((row) => (
                    <tr key={row.size} className="even:bg-[#F8F8F8]">
                      <td className="px-4 py-3 font-semibold">{row.size}</td>
                      {guide.columns.map((col) => {
                        const raw = row.measurements[col.key] ?? 0;
                        return <td key={col.key} className="px-4 py-3 tabular-nums">{unit === 'cm' ? raw : cmToInches(raw)}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const settings = useCmsStore((s) => s.settings);
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const data = { name: form.name.trim(), email: form.email.trim(), message: form.message.trim() };
    if (!data.name || !data.email || !data.message) return;
    setSending(true);
    setError('');
    setSent(false);
    try {
      await submitContactMessage(data);
      setSent(true);
      setForm({ name: '', email: '', message: '' });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send message.'));
    } finally {
      setSending(false);
    }
  };

  const social = [
    settings.instagramHandle && `Instagram ${settings.instagramHandle}`,
    settings.tiktokHandle && `TikTok ${settings.tiktokHandle}`,
  ].filter(Boolean).join(', ');
  const details = [
    ['Email', settings.contactEmail],
    ['Phone', settings.contactPhone],
    ['Studio', settings.studioCity],
    ['Hours', settings.supportHours],
    ['Social', social],
  ].filter(([, value]) => value);

  return (
    <div className="bg-white pb-14">
      <Seo
        title="Contact"
        description="Contact our studio team for sizing assistance, order inquiries, or wholesale conversations."
        canonicalPath="/contact"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'ContactPage',
              name: 'Contact ZAVRENO',
              url: seoSiteUrl ? `${seoSiteUrl}/contact` : '/contact',
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
                { '@type': 'ListItem', position: 2, name: 'Contact', item: seoSiteUrl ? `${seoSiteUrl}/contact` : '/contact' },
              ],
            },
          ],
        }}
      />
      <PageHeader title="Contact us" text="Ask us about sizing, orders or wholesale. We reply by email." />

      <div className="mz-container mt-10 grid max-w-4xl gap-5 md:grid-cols-[0.8fr_1.2fr]">
        <dl className="space-y-5 rounded-3xl bg-[#171717] p-8 text-white">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-white/55">{label}</dt>
              <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl border border-[#EAEAEA] p-6 sm:p-8">
          {error && <p role="alert" className="rounded-xl bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2E2E]">{error}</p>}
          {sent && <p role="status" className="rounded-xl bg-[#F1F7F1] px-4 py-3 text-sm text-[#2F6B3A]">Thank you. Your message has been received.</p>}
          {(['name', 'email'] as const).map((key) => (
            <label key={key} className="block text-sm font-medium capitalize text-[#171717]">
              {key}
              <input type={key === 'email' ? 'email' : 'text'} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mz-input mt-1.5 normal-case" />
            </label>
          ))}
          <label className="block text-sm font-medium text-[#171717]">
            Message
            <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="mz-input mt-1.5 resize-none" />
          </label>
          <button type="submit" disabled={sending} className={cn(primaryButton, 'w-full')}>{sending ? 'Sending…' : 'Send message'}</button>
        </form>
      </div>
    </div>
  );
}

export function FAQPage() {
  const faqs = [
    ['Do you offer Cash on Delivery?', 'Yes. ZAVRENO supports Cash on Delivery across Pakistan for eligible orders.'],
    ['How do I confirm my order?', 'After entering delivery details at checkout, we send a 6-digit email OTP. Your order is placed only after successful verification.'],
    ['How much is delivery?', 'Delivery is a flat PKR 250 across Pakistan.'],
    ['How long does delivery take?', 'Delivery timelines vary by city and courier. Track your order using your order number and phone number on the Track Order page.'],
    ['Can I exchange an item?', 'Unworn items can be exchanged for size within 3 days. Courier charges both ways are paid by the customer.'],
  ];
  return (
    <div className="bg-white pb-14">
      <Seo
        title="FAQ"
        description="Answers to common ZAVRENO questions about orders, delivery, COD, and returns."
        canonicalPath="/faq"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'FAQPage',
              mainEntity: faqs.map(([question, answer]) => ({
                '@type': 'Question',
                name: question,
                acceptedAnswer: { '@type': 'Answer', text: answer },
              })),
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
                { '@type': 'ListItem', position: 2, name: 'FAQ', item: seoSiteUrl ? `${seoSiteUrl}/faq` : '/faq' },
              ],
            },
          ],
        }}
      />
      <PageHeader title="Frequently asked questions" />
      <div className="mz-container mt-8 max-w-3xl border-t border-[#EAEAEA]">
        {faqs.map(([question, answer]) => (
          <details key={question} className="group border-b border-[#EAEAEA]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium text-[#171717] [&::-webkit-details-marker]:hidden">
              {question}
              <span aria-hidden="true" className="text-2xl font-light group-open:rotate-45">+</span>
            </summary>
            <p className="pb-5 text-sm leading-7 text-[#666666]">{answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

function PolicyPage({ title, description, path, children }: { title: string; description: string; path: string; children: ReactNode }) {
  return (
    <div className="bg-white pb-14">
      <Seo
        title={title}
        description={description}
        canonicalPath={path}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: seoSiteUrl ? `${seoSiteUrl}/` : '/' },
            { '@type': 'ListItem', position: 2, name: title, item: seoSiteUrl ? `${seoSiteUrl}${path}` : path },
          ],
        }}
      />
      <PageHeader title={title} />
      <div className="mz-container mt-8 max-w-3xl space-y-5 border-t border-[#EAEAEA] pt-8 text-base leading-8 text-[#555555]">{children}</div>
    </div>
  );
}

export function ShippingPolicyPage() {
  return (
    <PolicyPage title="Shipping Policy" description="ZAVRENO shipping policy, delivery timelines, and Cash on Delivery information across Pakistan." path="/shipping-policy">
      <p>ZAVRENO ships across Pakistan for a flat delivery charge of PKR 250.</p>
      <p>Orders are processed after email OTP verification. Delivery times depend on destination and courier operations.</p>
      <p>For delivery questions, contact support with your order number.</p>
    </PolicyPage>
  );
}

export function ReturnsPage() {
  return (
    <PolicyPage title="Returns & Exchanges" description="ZAVRENO returns and exchanges policy for orders placed online." path="/returns">
      <p>Unworn and unwashed items with original tags can be exchanged for size within 3 days. Courier charges both ways are paid by the customer.</p>
      <p>If you received an incorrect or defective item, contact ZAVRENO support with your order number and photos.</p>
      <p>For assistance, use the <Link to="/contact" className="font-medium text-[#171717] underline underline-offset-4">Contact page</Link>.</p>
    </PolicyPage>
  );
}

export function TermsPage() {
  return (
    <PolicyPage title="Terms & Conditions" description="ZAVRENO terms and conditions for using our website and placing orders." path="/terms">
      <p>By using ZAVRENO, you agree to provide accurate account and order information. Product availability, pricing, and promotions may change without notice.</p>
      <p>Orders are confirmed only after successful checkout verification. ZAVRENO may cancel or limit orders in cases of suspected fraud, incorrect pricing, or stock unavailability.</p>
      <p>For questions about these terms, contact our support team.</p>
    </PolicyPage>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PolicyPage title="Privacy Policy" description="How ZAVRENO collects and uses personal information for orders, accounts, and support." path="/privacy-policy">
      <p>ZAVRENO collects information you provide when creating an account, placing an order, or contacting support, such as name, email, phone number, and delivery address.</p>
      <p>This information is used to process orders, verify checkout, provide customer support, and improve store operations. Payment is collected as Cash on Delivery; ZAVRENO does not collect card details on this website.</p>
      <p>We do not sell your personal information. Service providers used for hosting, email delivery, and media storage process data only as needed to operate the store.</p>
    </PolicyPage>
  );
}