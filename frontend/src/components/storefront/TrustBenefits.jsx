import { Truck, RefreshCw, ShieldCheck } from 'lucide-react';

const benefits = [
  {
    icon: Truck,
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
    icon: ShieldCheck,
    title: 'Fixed PKR 250 Delivery',
    description:
      'Enjoy one flat delivery charge across Pakistan. We cover any additional courier cost.',
  },
];

export default function TrustBenefits() {
  return (
    <section
      aria-label="Shopping benefits"
      className="bg-[#F4F4F2] px-4 py-6 sm:px-6 lg:px-8 lg:py-10"
    >
      <ul className="mx-auto grid max-w-[1200px] gap-3 md:grid-cols-3 md:gap-4">
        {benefits.map(({ icon: Icon, title, description }) => (
          <li
            key={title}
            className="flex items-start gap-4 rounded-2xl bg-white p-5 lg:p-6"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#000000] text-white">
              <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
            </span>

            <div className="min-w-0">
              <h3 className="text-base font-semibold text-[#000000]">{title}</h3>
              <p className="mt-1 text-sm leading-6 text-[#666666]">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}