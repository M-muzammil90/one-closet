
import { Truck, RefreshCw, ShieldCheck, ArrowUpRight } from 'lucide-react';

const benefits = [
  {
    icon: Truck,
    number: '01',
    title: 'Cash on Delivery',
    description:
      'Shop with confidence and pay in cash when your order arrives at your doorstep.',
    detail: 'PAY WHEN YOU RECEIVE',
  },
  {
    icon: RefreshCw,
    number: '02',
    title: '3-Day Size Exchange',
    description:
      'Exchange unworn items within 3 days. Courier charges both ways are paid by the customer.',
    detail: 'EASY SIZE EXCHANGE',
  },
  {
    icon: ShieldCheck,
    number: '03',
    title: 'Fixed PKR 250 Delivery',
    description:
      'Enjoy one flat delivery charge across Pakistan. We cover any additional courier cost.',
    detail: 'DELIVERY ACROSS PAKISTAN',
  },
];

export default function TrustBenefits() {
  return (
    <section
      aria-label="Shopping benefits"
      className="bg-white px-4 py-8 sm:px-6 lg:px-8 lg:py-12"
    >
      <div className="mx-auto max-w-[1400px]">

        {/* SECTION HEADING */}

        <div className="mb-7 flex flex-col gap-2 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#000000]">
                THE ZEVRANO PROMISE
              </p>
            </div>

            <h2 className="mt-2 font-display text-2xl font-medium tracking-tight text-[#171717] sm:text-3xl">
              Shopping, made better.
            </h2>
          </div>

          <p className="max-w-[330px] text-xs leading-6 text-[#000000]">
            Thoughtful service and a seamless shopping experience,
            from checkout to your doorstep.
          </p>
        </div>

        {/* BENEFIT CARDS */}

        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">

          {benefits.map(({ icon: Icon, number, title, description, detail }) => (
            <li
              key={number}
              className="group relative flex min-h-[190px] flex-col justify-between overflow-hidden border border-[#000000] bg-[#ffffff] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#000000] hover:bg-white hover:shadow-[0_12px_35px_-20px_rgba(35,30,23,0.22)] sm:p-6 lg:min-h-[205px] lg:p-7"
            >

              {/* TOP ROW */}

              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center border border-[#000000] bg-white text-[#000000] transition-all duration-300 group-hover:border-[#25241F] group-hover:bg-[#25241F] group-hover:text-white">
                  <Icon
                    size={20}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </div>

                <span className="font-display text-sm text-[#454343]">
                  {number}
                </span>
              </div>

              {/* CARD CONTENT */}

              <div className="mt-6">
                <h3 className="font-display text-lg font-medium tracking-tight text-[#25241F] sm:text-xl">
                  {title}
                </h3>

                <p className="mt-2 max-w-[340px] text-[12px] leading-[1.8] text-[#4f4f4f]">
                  {description}
                </p>
              </div>

              {/* BOTTOM DETAIL */}

              <div className="mt-5 flex items-center justify-between border-t border-[#000000] pt-4">
                <span className="text-[8px] font-semibold tracking-[0.17em] text-[#515151]">
                  {detail}
                </span>

                <ArrowUpRight
                  size={15}
                  strokeWidth={1.5}
                  className="text-[#AAA49B] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#25241F]"
                />
              </div>

            </li>
          ))}

        </ul>
      </div>
    </section>
  );
}
