const brandMessages = [
  'Made for everyday',
  'Designed to stand out',
  'Effortless style',
  'Premium essentials',
  'Crafted for comfort',
  'The ZAVRENO edit',
];

function MarqueeGroup({ duplicate = false }) {
  return (
    <ul
      aria-hidden={duplicate ? true : undefined}
      className="flex shrink-0 items-center"
    >
      {brandMessages.map((message) => (
        <li key={message} className="flex items-center">
          <span className="whitespace-nowrap px-7 font-display text-base font-medium text-[#171717] sm:px-10 sm:text-lg">
            {message}
          </span>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#171717]" />
        </li>
      ))}
    </ul>
  );
}

export default function BrandMarquee() {
  return (
    <section
      aria-label="ZAVRENO brand highlights"
      className="overflow-hidden border-y border-[#EAEAEA] bg-white py-4"
    >
      <div className="brand-marquee-track flex w-max">
        <MarqueeGroup />
        <MarqueeGroup duplicate />
      </div>

      <style>{`
        @keyframes zavreno-marquee {
          to { transform: translate3d(-50%, 0, 0); }
        }

        .brand-marquee-track {
          animation: zavreno-marquee 40s linear infinite;
        }

        .brand-marquee-track:hover {
          animation-play-state: paused;
        }

        @media (prefers-reduced-motion: reduce) {
          .brand-marquee-track { animation: none; }
        }
      `}</style>
    </section>
  );
}