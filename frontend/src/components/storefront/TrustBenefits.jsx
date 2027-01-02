import { Banknote, RefreshCw, Truck } from 'lucide-react';

const benefits = [
  {
    icon: Banknote,
    title: 'Cash on Delivery',
    description:
      'Shop with confidence and pay in cash when your order arrives at your doorstep.',
  },
  {
    icon: RefreshCw,
    title: '3-Day Size Exchange',
    description:
      'Exchange unworn items within 3 days. Courier charges both ways are paid by the customer.',
  },
  {
    icon: Truck,
    title: 'Fixed PKR 200 Delivery',
    description:
      'Enjoy one flat delivery charge across Pakistan. We cover any additional courier cost.',
  },
];

export default function TrustBenefits() {
  return (
    <section
      aria-label="Shopping benefits"
      className="bg-white px-4 py-6 sm:px-6 lg:px-8 lg:py-9"
    >
      <ul className="mx-auto grid max-w-[1200px] divide-y divide-[#000000] rounded-2xl bg-[#f5f4f4] px-5 md:grid-cols-3 md:divide-x md:divide-y-0 md:px-0 md:py-6">
        {benefits.map(({ icon: Icon, title, description }) => (
          <li key={title} className="flex items-start gap-4 py-5 md:px-6 md:py-1 lg:px-8">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#171717] text-white">
              <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
            </span>

            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold leading-6 text-[#171717]">{title}</h3>
              <p className="mt-1 text-[13px] leading-[1.6] text-[#5F5F5F]">{description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}