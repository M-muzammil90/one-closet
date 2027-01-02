import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AtSign, Clock, Mail, MapPin, Phone, Plus } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { STUDIO_ASSETS } from '../../data/assets';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { cmToInches, cn } from '../../utils/format';
import { submitContactMessage } from '../../services/catalog.service';
import { getErrorMessage } from '../../services/api';
import { Seo, seoSiteUrl } from '../../components/common/Seo';
import { BRAND_DESCRIPTION, publicBrandName } from '../../utils/brand';

const button = 'inline-flex h-11 items-center justify-center rounded-md bg-[#171717] px-6 text-sm font-medium text-white transition-colors hover:bg-[#3A3A3A] disabled:opacity-60';
const outline = 'inline-flex h-11 items-center justify-center rounded-md border border-[#DCDCDC] px-6 text-sm font-medium text-[#171717] hover:border-[#171717]';
const field = 'mt-2 block h-11 w-full rounded-lg border border-[#D9D9D9] bg-white px-3.5 text-base font-normal placeholder:text-[#999999] focus:border-[#171717] focus:outline-none focus:ring-1 focus:ring-[#171717] sm:text-sm';
const h2 = 'font-display text-xl font-medium text-[#171717] md:text-2xl';
const wrap = 'mz-container max-w-4xl';
const page = "bg-white text-[#171717] font-['Poppins',sans-serif] [&_.font-display]:font-['Poppins',sans-serif]";

const absolute = (path: string) => `${seoSiteUrl || ''}${path}`;
const crumbs = (name: string, path: string) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: absolute('/') },
    { '@type': 'ListItem', position: 2, name, item: absolute(path) },
  ],
});
const graph = (...items: object[]) => ({ '@context': 'https://schema.org', '@graph': items });

function PageHeader({ title, text }: { title: string; text?: string }) {
  return (
    <header className={cn(wrap, 'pt-6 md:pt-10')}>
      <nav aria-label="Breadcrumb" className="text-xs text-[#77736D]">
        <Link to="/" className="hover:text-[#171717]">Home</Link>
        <span aria-hidden="true" className="mx-2">/</span>
        <span aria-current="page" className="text-[#171717]">{title}</span>
      </nav>
      <div className="mt-4 border-b border-[#EAEAEA] pb-6">
        <h1 className="font-display text-3xl font-medium tracking-[-.02em] text-[#171717] md:text-4xl">{title}</h1>
        {text && <p className="mt-2 max-w-xl text-sm leading-7 text-[#666666]">{text}</p>}
      </div>
    </header>
  );
}

function Questions({ items }: { items: string[][] }) {
  return (
    <div>
      {items.map(([question, answer]) => (
        <details key={question} className="group border-b border-[#EAEAEA]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium text-[#171717] md:text-base [&::-webkit-details-marker]:hidden">
            {question}
            <span aria-hidden="true" className="text-xl font-light group-open:rotate-45">+</span>
          </summary>
          <p className="pb-4 text-sm leading-7 text-[#666666]">{answer}</p>
        </details>
      ))}
    </div>
  );
}

// Apni file ke upar wale imports waise hi rehne dein, sirf AboutPage function replace karein
// Apni file ke upar wale imports waise hi rehne dein, sirf AboutPage function replace karein
// Apni file ke upar wale imports waise hi rehne dein, sirf AboutPage function replace karein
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
  const benefits = [
    ['COD', 'Cash on Delivery', 'Pay when your order arrives.'],
    ['3 days', '3-Day Size Exchange', 'Courier charges are paid by the customer.'],
    ['PKR 200', 'PKR 200 Delivery', 'One flat charge across Pakistan.'],
  ];

  const wrap = 'mz-container max-w-[1200px]';
  const title = 'text-balance font-display font-medium tracking-[-0.03em] text-[#171717]';

  return (
    <div className={cn(page, 'bg-white')}>
      <Seo title={`About ${brandName}`} description={BRAND_DESCRIPTION} canonicalPath="/about" jsonLd={graph(crumbs('About', '/about'))} />

      {/* Hero: heading center mein, neeche teen images */}
      <header className={cn(wrap, 'pt-10 text-center md:pt-16')}>
        <h1 className={cn(title, 'mx-auto max-w-3xl text-[34px] leading-[1.08] sm:text-5xl lg:text-[58px]')}>
          A quieter kind of everyday luxury
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-neutral-600 md:text-base">{BRAND_DESCRIPTION}</p>
        <Link to="/shop" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#171717] px-7 text-sm font-semibold text-white transition-colors hover:bg-black">
          Explore the collection
        </Link>
        <div className="mt-10 grid grid-cols-2 items-end gap-3 md:grid-cols-3 md:gap-5">
          {stories.map((story, i) => (
            <div
              key={story.title}
              className={cn(
                'relative overflow-hidden rounded-3xl bg-neutral-100',
                i === 1 ? 'order-first col-span-2 aspect-[4/3] md:order-none md:col-span-1 md:aspect-[3/4]' : 'aspect-[3/4] md:aspect-[4/5]'
              )}
            >
              <BrandImage src={story.image} alt={`${brandName} editorial`} preset="top" className="absolute inset-0 h-full w-full" />
            </div>
          ))}
        </div>
      </header>

      {/* Statement */}
      <section className={cn(wrap, 'py-14 text-center md:py-24')}>
        <h2 className={cn(title, 'mx-auto max-w-3xl text-[26px] leading-tight md:text-[42px]')}>
          Good clothing doesn’t need to say too much
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-8 text-neutral-600 md:text-base">
          At {brandName}, we believe everyday clothing deserves more thought. We bring together considered fabrics, effortless silhouettes and timeless colours to create clothing that feels right beyond the moment.
        </p>
      </section>

      {/* Stories */}
      <section className={cn(wrap, 'grid border-t border-neutral-200 md:grid-cols-3')}>
        {stories.map((story) => (
          <article key={story.title} className="border-b border-neutral-200 py-7 md:border-b-0 md:border-l md:px-8 md:py-10 md:first:border-l-0 md:first:pl-0">
            <h3 className="text-xl font-semibold tracking-tight text-[#171717]">{story.title}</h3>
            <p className="mt-2 text-sm leading-7 text-neutral-600">{story.text}</p>
          </article>
        ))}
      </section>

      {/* Ordering: timeline */}
      <section className={cn(wrap, 'pt-10 md:pt-16')}>
        <div className="rounded-3xl bg-[#F4F4F2] p-6 sm:p-10 lg:p-12">
          <h2 className={cn(title, 'text-center text-2xl md:text-[32px]')}>How ordering works</h2>
          <ol className="mt-9 grid gap-7 lg:grid-cols-4 lg:gap-4">
            {steps.map(([name, text], i) => (
              <li key={name} className="relative flex gap-4 lg:flex-col lg:items-center lg:text-center">
                {i < steps.length - 1 && (
                  <span aria-hidden="true" className="absolute left-[calc(50%+2rem)] top-5 hidden h-px w-[calc(100%-3rem)] bg-neutral-300 lg:block" />
                )}
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#171717] text-sm font-semibold text-white">{i + 1}</span>
                <div>
                  <h3 className="text-base font-semibold text-[#171717]">{name}</h3>
                  <p className="mt-1 text-sm leading-6 text-neutral-600">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Benefits */}
      <section className={cn(wrap, 'py-4 pb-12 md:pb-20')}>
        <div className="grid divide-y divide-white/15 rounded-3xl bg-[#171717] px-6 text-center text-white sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-0">
          {benefits.map(([figure, name, text]) => (
            <div key={name} className="px-4 py-8">
              <p aria-hidden="true" className="text-3xl font-semibold tracking-tight lg:text-4xl">{figure}</p>
              <h3 className="mt-3 text-sm font-semibold">{name}</h3>
              <p className="mt-1 text-sm leading-6 text-neutral-400">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-center text-sm text-neutral-600">
          Have a question?{' '}
          <Link to="/contact" className="font-semibold text-[#171717] underline underline-offset-4">Get in touch</Link>
        </p>
      </section>
    </div>
  );
}
export function SizeGuidePage() {
  const sizeGuides = useCatalogStore((s) => s.sizeGuides);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');

  return (
    <div className={cn(page, 'pb-14')}>
      <Seo title="Size Guide" description="Flat garment measurements in centimeters and inches to help choose the right fit." canonicalPath="/size-guide" jsonLd={graph(crumbs('Size Guide', '/size-guide'))} />
      <PageHeader title="Size Guide" text="Measure a garment that fits you well, laid flat, and compare it with the chart." />
      <div className={cn(wrap, 'mt-6 space-y-10')}>
        <div className="inline-flex rounded-md border border-[#EAEAEA] p-1 text-sm">
          {(['cm', 'in'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={unit === value} onClick={() => setUnit(value)} className={cn('rounded px-5 py-2', unit === value ? 'bg-[#171717] text-white' : 'text-[#666666]')}>
              {value === 'cm' ? 'Centimeters' : 'Inches'}
            </button>
          ))}
        </div>
        {sizeGuides.map((guide) => (
          <section key={guide.id}>
            <h2 className={h2}>{guide.title}</h2>
            <p className="mt-1 text-sm text-[#666666]">{guide.fitNote}</p>
            <div className="mt-4 overflow-x-auto rounded-lg border border-[#EAEAEA]">
              <table className="w-full whitespace-nowrap text-center text-sm">
                <thead className="bg-[#FAFAFA]">
                  <tr>
                    <th className="px-4 py-3">Size</th>
                    {guide.columns.map((col) => <th key={col.key} className="px-4 py-3 font-medium">{col.label} ({unit})</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEAEA]">
                  {guide.rows.map((row) => (
                    <tr key={row.size}>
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

// Upar ke imports mein ye line add karein (Link pehle se na ho to wo bhi):
// import { AtSign, Clock, Mail, MapPin, Phone, Plus } from 'lucide-react';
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
    { icon: Mail, label: 'Email us', value: settings.contactEmail, href: `mailto:${settings.contactEmail}` },
    { icon: Phone, label: 'Call us', value: settings.contactPhone, href: `tel:${(settings.contactPhone || '').replace(/[^\d+]/g, '')}` },
    { icon: MapPin, label: 'Studio', value: settings.studioCity, href: '' },
    { icon: Clock, label: 'Support hours', value: settings.supportHours, href: '' },
  ].filter((item) => item.value);

  const faqs = [
    ['How can I pay?', 'We offer Cash on Delivery. You pay when your order arrives.'],
    ['Can I exchange my size?', 'Yes. Unworn items can be exchanged within 3 days. Courier charges both ways are paid by the customer.'],
    ['What is the delivery charge?', `Delivery across Pakistan is a flat PKR ${settings.flatShippingFee || 250}.${settings.freeShippingThreshold > 0 ? ` Orders above PKR ${settings.freeShippingThreshold.toLocaleString()} ship free.` : ''}`],
    ['How is my order verified?', 'A code is sent to your email. Enter it at checkout to confirm your order.'],
  ];

  const input =
    'mt-2 w-full rounded-xl border border-transparent bg-[#F4F4F2] px-4 text-base text-[#171717] placeholder:text-neutral-400 focus:border-[#171717] focus:bg-white focus:outline-none sm:text-sm';
  const wrap = 'mz-container max-w-[1200px]';

  return (
    <div className={cn(page, 'bg-white pb-14')}>
      <Seo title="Contact" description="Contact our studio team for sizing assistance, order inquiries, or wholesale conversations." canonicalPath="/contact" jsonLd={graph({ '@type': 'ContactPage', name: 'Contact ZAVRENO', url: absolute('/contact') }, crumbs('Contact', '/contact'))} />

      <header className={cn(wrap, 'py-9 text-center md:py-14')}>
        <h1 className="font-display text-[34px] font-medium leading-tight tracking-[-0.03em] text-[#171717] md:text-[48px]">Contact us</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-neutral-600 md:text-base">
          Ask us about sizing, orders or wholesale. We reply by email.
        </p>
      </header>

      {/* Contact cards */}
      {details.length > 0 && (
        <ul className={cn(wrap, 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4')}>
          {details.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="flex min-w-0 items-center gap-4 rounded-2xl border border-neutral-200 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#171717] text-white">
                <Icon aria-hidden="true" size={19} strokeWidth={1.6} />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-neutral-500">{label}</p>
                {href ? (
                  <a href={href} className="mt-0.5 block break-words text-sm font-semibold text-[#171717] underline-offset-4 hover:underline">{value}</a>
                ) : (
                  <p className="mt-0.5 break-words text-sm font-semibold text-[#171717]">{value}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Form aur sawalat */}
      <div className={cn(wrap, 'mt-10 grid gap-10 md:mt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14')}>
        <form onSubmit={handleSubmit} className="h-fit rounded-3xl border border-neutral-200 p-5 sm:p-8">
          <h2 className="text-xl font-semibold tracking-tight text-[#171717]">Send us a message</h2>
          <p className="mt-1 text-sm text-neutral-500">All fields are required.</p>
          {error && <p role="alert" className="mt-4 rounded-xl bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2E2E]">{error}</p>}
          {sent && <p role="status" className="mt-4 rounded-xl bg-[#F1F7F1] px-4 py-3 text-sm text-[#2F6B3A]">Thank you. Your message has been received.</p>}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(['name', 'email'] as const).map((key) => (
              <label key={key} className="block text-sm font-medium">
                {key === 'name' ? 'Full name' : 'Email address'}
                <input type={key === 'email' ? 'email' : 'text'} autoComplete={key} placeholder={key === 'name' ? 'Your name' : 'you@example.com'} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={cn(input, 'h-12')} />
              </label>
            ))}
            <label className="block text-sm font-medium sm:col-span-2">
              Message
              <textarea required rows={6} placeholder="Tell us how we can help. Include your order number if you have one." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={cn(input, 'resize-y py-3')} />
            </label>
          </div>
          <button type="submit" disabled={sending} className="mt-5 min-h-12 w-full rounded-full bg-[#171717] text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-50">
            {sending ? 'Sending…' : 'Send message'}
          </button>
        </form>

        <section aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="font-display text-2xl font-medium tracking-[-0.02em] text-[#171717]">Common questions</h2>
          <div className="mt-3 divide-y divide-neutral-200">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[#171717] [&::-webkit-details-marker]:hidden">
                  {question}
                  <Plus aria-hidden="true" size={18} className="shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <p className="mt-2 text-sm leading-7 text-neutral-600">{answer}</p>
              </details>
            ))}
          </div>

          <div className="mt-6 rounded-3xl bg-[#171717] p-6 text-white">
            <h3 className="text-lg font-semibold">Not sure about your size?</h3>
            <p className="mt-1 text-sm leading-6 text-neutral-300">Check the measurements before you order.</p>
            <Link to="/size-guide" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-white px-6 text-sm font-semibold text-[#171717]">
              View size guide
            </Link>
          </div>

          {social && (
            <p className="mt-5 flex items-center gap-2 break-words text-sm text-neutral-600">
              <AtSign aria-hidden="true" size={16} className="shrink-0" />
              {social}
            </p>
          )}
        </section>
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
    <div className={cn(page, 'pb-14')}>
      <Seo title="FAQ" description="Answers to common ZAVRENO questions about orders, delivery, COD, and returns." canonicalPath="/faq" jsonLd={graph({ '@type': 'FAQPage', mainEntity: faqs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) }, crumbs('FAQ', '/faq'))} />
      <PageHeader title="Frequently asked questions" />
      <div className={cn(wrap, 'mt-2')}><Questions items={faqs} /></div>
    </div>
  );
}

function PolicyPage({ title, description, path, children }: { title: string; description: string; path: string; children: ReactNode }) {
  return (
    <div className={cn(page, 'pb-14')}>
      <Seo title={title} description={description} canonicalPath={path} jsonLd={graph(crumbs(title, path))} />
      <PageHeader title={title} />
      <div className={cn(wrap, 'mt-6 space-y-5 text-base leading-8 text-[#555555]')}>{children}</div>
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

function Section({ id, current, title, children }: { id: string; current: string; title: string; children: ReactNode }) {
  return (
    <section id={id} hidden={id !== current} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={h2}>{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-2 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

export function ReturnsPage() {
  const settings = useCmsStore((s) => s.settings);
  const [current, setCurrent] = useState('windows');
  const contents = [
    ['windows', 'Time limits'], ['eligibility', 'Eligibility'], ['exchange', 'Exchanges'], ['shipping', 'Courier charges'],
    ['refund', 'Refunds'], ['process', 'How to request'], ['questions', 'Questions'],
  ];
  const summary = [
    ['Return & Exchange Window', '3 Days', 'Calculated from delivery date'],
    ['Visible Damage / Wrong Item', '24 Hours', 'Report after delivery; statutory defect rights preserved'],
    ['Parcel Inspection Estimate', '2–3 Business Days', 'After ZAVRENO receives the parcel'],
    ['Refund Processing Estimate', '3–7 Business Days', 'After inspection & refund approval'],
  ];
  const windows = [
    ['Customer-requested size or colour exchange', 'Within 3 days of delivery'],
    ['General return request (eligible cases)', 'Within 3 days of delivery'],
    ['Visible delivery damage or wrong item', 'Report within 24 hours of delivery'],
    ['Inspection after receiving returned parcel', 'Estimated 2–3 business days'],
    ['Refund processing after approval', 'Estimated 3–7 business days'],
  ];
  const steps = [
    'Submit a request through our Contact page (or the official support email/phone shown below, if configured).',
    'Include your ZAVRENO order number from your confirmation email or the Track Order page.',
    'Specify whether you are requesting a Return or an Exchange, along with the garment name, current size, and preferred replacement size or colour (if applicable).',
    'Share clear photographs of the garment, original tags, and packaging when reporting a damaged, defective, or incorrect item.',
    'Wait for ZAVRENO Support to review your request and share the verified return shipping address and dispatch instructions. Please do not ship any parcel back before receiving approval.',
    'Dispatch the garment using the approved instructions so ZAVRENO can inspect the parcel upon receipt.',
    'Once inspection is completed (estimated 2–3 business days), ZAVRENO will process your approved exchange or refund and notify you by email.',
  ];
  const questions = [
    ['How long do I have to request a return or exchange?', 'Customer-requested size or colour exchanges and eligible general return requests must be submitted within 3 days of the delivery date. Visible delivery damage or wrong items should be reported within 24 hours of delivery; this reporting request does not limit your applicable statutory rights for genuine manufacturing defects discovered later.'],
    ['What condition must the garment be in?', 'Returned garments must be unused, unworn, and unwashed, with all original tags attached and original packaging retained where applicable, and free from stains, perfume, damage, or alteration.'],
    ['Are sale or discounted items eligible for return or exchange?', 'Sale and discounted products are excluded from change-of-mind returns and size or colour exchanges. However, if a sale or discounted item arrives damaged, defective, or incorrectly supplied, remedies remain available under this policy and applicable law.'],
    ['Who pays the courier charges?', 'For customer-requested size or colour exchanges, the customer pays courier charges both ways. When a product arrives wrong, damaged, or defective due to an error attributable to ZAVRENO, ZAVRENO covers the necessary return and replacement courier charges.'],
    ['How are refunds issued for Cash on Delivery orders?', 'Approved refunds for Cash on Delivery orders are issued via Bank Transfer, JazzCash, or Easypaisa after parcel inspection (estimated 2–3 business days) and refund approval (estimated 3–7 business days). Support will securely request your payout account details only after approval and will never ask for PINs, passwords, or OTPs.'],
  ];

  return (
    <div className={cn(page, 'pb-16')}>
      <Seo title="Returns & Exchanges" description="ZAVRENO Return & Exchange Policy for Cash on Delivery orders across Pakistan: 3-day window, 24-hour visible damage reporting, and COD refund guidelines." canonicalPath="/returns" jsonLd={graph(crumbs('Returns & Exchanges', '/returns'))} />
      <PageHeader title="Return & Exchange Policy" text="Clear, fair guidelines for returning or exchanging garments ordered from ZAVRENO." />

      <div className="mz-container max-w-5xl">
        <p className="mt-4 text-xs text-[#77736D]">Last Updated: 29 December 2026. Applies to Cash on Delivery orders across Pakistan.</p>
        <div className="mt-6 grid divide-y divide-[#EAEAEA] rounded-lg border border-[#EAEAEA] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {summary.map(([label, value, note]) => (
            <div key={label} className="border-[#EAEAEA] p-5 lg:border-r lg:last:border-r-0">
              <p className="font-display text-2xl font-medium">{value}</p>
              <p className="mt-2 text-sm font-medium">{label}</p>
              <p className="mt-1 text-xs leading-5 text-[#77736D]">{note}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-[#EAEAEA] md:grid md:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Policy sections" className="flex gap-2 overflow-x-auto py-4 md:sticky md:top-24 md:h-fit md:flex-col md:gap-1 md:pr-5">
            {contents.map(([id, label]) => (
              <button key={id} type="button" aria-current={current === id ? 'true' : undefined} onClick={() => setCurrent(id)} className={cn('shrink-0 rounded-lg px-3 py-2 text-left text-sm transition-colors', current === id ? 'bg-[#171717] font-medium text-white' : 'text-[#555555] hover:bg-[#F5F5F5]')}>
                {label}
              </button>
            ))}
          </nav>
          <div className="min-w-0 border-[#EAEAEA] py-6 text-sm leading-7 text-[#444441] md:min-h-[420px] md:border-l md:pl-8">
          <Section current={current} id="windows" title="1. Return & Exchange Time Limits">
            <p>All return and exchange windows are calculated from the <strong>delivery date</strong> recorded by the courier:</p>
            <dl className="divide-y divide-[#EAEAEA] rounded-lg border border-[#EAEAEA]">
              {windows.map(([stage, time]) => (
                <div key={stage} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="font-medium text-[#171717]">{stage}</dt>
                  <dd className="sm:text-right">{time}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs leading-6 text-[#666666]">The 24-hour reporting request helps us investigate courier handling and fulfilment issues promptly. It does not limit or exclude your applicable statutory rights under Pakistani consumer protection law for genuine manufacturing defects or other legally protected claims discovered later.</p>
          </Section>

          <Section current={current} id="eligibility" title="2. Return Eligibility & Product Condition">
            <h3 className="font-semibold">Eligible return conditions</h3>
            <Bullets items={['Product received damaged during delivery.', 'Incorrect product, size, or colour sent by ZAVRENO.', 'Product with a verified manufacturing defect.', 'Other eligible return cases explicitly approved by ZAVRENO Support within the 3-day window.']} />
            <h3 className="font-semibold">Required product condition</h3>
            <Bullets items={['Unused, unworn, and unwashed.', 'All original tags and labels attached, with original packaging retained where applicable.', 'Free from stains, perfume, deodorant marks, smoke, damage, or any alteration.']} />
            <h3 className="font-semibold">Non-returnable conditions and exclusions</h3>
            <Bullets items={[
              'Clothing that has been worn, washed, used, altered, or damaged by the customer.',
              'Items missing original tags or returned in an unacceptable condition.',
              'Requests submitted after the applicable 3-day return window (except where statutory defect or consumer rights apply).',
              'Change-of-mind requests: Change-of-mind and sizing requests are handled primarily through exchange rather than automatic refunds.',
              'Sale and discounted items: Sale or discounted products are excluded from change-of-mind returns and exchanges. However, remedies for defective, damaged, or incorrectly supplied sale items remain preserved where required by applicable law.',
            ]} />
          </Section>

          <Section current={current} id="exchange" title="3. Exchange Policy">
            <Bullets items={[
              'Size & Colour Exchanges: Eligible full-price garments may be exchanged for another size or available colour of the same product within 3 days of delivery, subject to stock availability.',
              'Exchange for Another Product: Exchanges for a different product are only available if explicitly approved by ZAVRENO Support.',
              'If Requested Replacement Is Out of Stock: If your requested size or colour is unavailable, ZAVRENO Support will offer an alternative available option, store credit, or an approved refund where applicable.',
              'Customer Request vs. ZAVRENO Fulfilment Mistake: On customer-requested size or colour exchanges, courier charges both ways are paid by the customer. If ZAVRENO delivered a wrong, damaged, or defective item, ZAVRENO covers the necessary return and replacement courier charges.',
            ]} />
          </Section>

          <Section current={current} id="shipping" title="4. Shipping & Courier Charges">
            <Bullets items={[
              'Customer-requested exchange: Customer pays courier charges both ways.',
              'Wrong, damaged, or defective item sent by ZAVRENO: ZAVRENO covers the necessary return and replacement courier charges.',
              'Original shipping charges: Any original delivery fee paid at checkout is non-refundable on customer-requested returns. Where a return is due to a ZAVRENO fulfilment mistake or defective product (or where required by applicable consumer law), original shipping charges paid will be refunded.',
            ]} />
          </Section>

          <Section current={current} id="refund" title="5. Refund Policy (Cash on Delivery)">
            <Bullets items={[
              'Qualifying Situations: Refunds apply to approved returns for damaged, defective, or incorrectly supplied items (when a replacement is not available or not preferred), or other return requests explicitly approved after inspection. Change-of-mind and sizing requests are primarily handled through exchange.',
              'Refund Methods: Because ZAVRENO orders use Cash on Delivery, approved refunds are issued via Bank Transfer, JazzCash, or Easypaisa.',
              'Inspection & Processing Estimates: Refunds are only approved after physical inspection of the returned parcel (estimated 2–3 business days from receipt). Once approved, transfers are estimated to take 3–7 business days.',
              'Payout Security Notice: Our support team will contact you to collect your Bank, JazzCash, or Easypaisa account details only after your refund is approved. ZAVRENO will never ask for your PIN, password, or OTP.',
              'Status Notifications: You will receive email updates when your returned parcel is inspected and when your refund is processed.',
            ]} />
          </Section>

          <Section current={current} id="process" title="6. How to Submit a Return or Exchange Request">
            <ol className="list-decimal space-y-2 pl-5">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
            <div className="rounded-lg border border-[#171717] p-5">
              <h3 className="font-display text-lg font-medium text-[#171717]">Need to start a return or exchange?</h3>
              <p className="mt-1">Reach out through our Contact page with your order number, item details, and reason. Return shipping instructions and the verified return address are shared after your request is reviewed.</p>
              {settings.contactEmail && <p className="mt-2 break-words">Support Email: <strong>{settings.contactEmail}</strong></p>}
              {settings.contactPhone && <p>Support Phone: <strong>{settings.contactPhone}</strong></p>}
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/contact" className={button}>Contact Support</Link>
                <Link to="/track-order" className={outline}>Track Order</Link>
                <Link to="/size-guide" className={outline}>Size Guide</Link>
                <Link to="/faq" className={outline}>FAQs</Link>
              </div>
            </div>
          </Section>

          <Section current={current} id="questions" title="7. Return & Exchange Questions">
            <Questions items={questions} />
          </Section>
          </div>
        </div>
      </div>
    </div>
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