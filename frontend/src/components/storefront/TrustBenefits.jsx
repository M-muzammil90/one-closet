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
      className="bg-white px-4 py-12 sm:px-6 lg:px-8 lg:py-16"
    >
      <div className="mx-auto max-w-[1200px]">
        <h2 className="text-center font-display text-2xl font-medium tracking-tight text-[#171717] sm:text-3xl">
          Shopping, made better.
        </h2>

        <ul className="mt-8 grid grid-cols-1 divide-y divide-[#E8E8E8] border-y border-[#E8E8E8] md:mt-10 md:grid-cols-3 md:divide-x md:divide-y-0">
          {benefits.map(({ icon: Icon, title, description }) => (
            <li
              key={title}
              className="flex flex-col items-center px-6 py-8 text-center lg:px-10 lg:py-10"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F3] text-[#171717]">
                <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
              </div>

              <h3 className="mt-5 text-base font-semibold text-[#171717]">
                {title}
              </h3>

              <p className="mt-2 max-w-[300px] text-sm leading-6 text-[#666666]">
                {description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}