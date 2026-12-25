import { Sparkles } from 'lucide-react';

const brandMessages = [
  'MADE FOR EVERYDAY',
  'DESIGNED TO STAND OUT',
  'EFFORTLESS STYLE',
  'PREMIUM ESSENTIALS',
  'CRAFTED FOR COMFORT',
  'THE ZAVRÉNO EDIT',
];

export default function BrandMarquee() {
  return (
    <section
      aria-label="ZAVRÉNO brand highlights"
      className="relative overflow-hidden border-y border-[#D6C7AE]/20 bg-[#171715] py-4 sm:py-5"
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#171715] via-transparent to-[#171715] z-10" />

      <div className="brand-marquee-track flex w-max items-center">
        {[0, 1].map((group) => (
          <div
            key={group}
            aria-hidden={group === 1}
            className="flex shrink-0 items-center"
          >
            {brandMessages.map((message, index) => (
              <div
                key={`${group}-${message}`}
                className="flex items-center gap-7 px-6 sm:gap-10 sm:px-9 lg:gap-14 lg:px-12"
              >
                <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F5F1E9] sm:text-xs sm:tracking-[0.24em] lg:text-[13px]">
                  {message}
                </span>

                <Sparkles
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-[#B69A72] sm:h-4 sm:w-4"
                  strokeWidth={1.4}
                />
              </div>
            ))}
          </div>
        ))}
      </div>

      <style>{`
        @keyframes zavreno-marquee {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-50%);
          }
        }

        .brand-marquee-track {
          animation: zavreno-marquee 38s linear infinite;
          will-change: transform;
        }

        .brand-marquee-track:hover {
          animation-play-state: paused;
        }

        @media (prefers-reduced-motion: reduce) {
          .brand-marquee-track {
            animation: none;
          }
        }
      `}</style>
    </section>
  );
}