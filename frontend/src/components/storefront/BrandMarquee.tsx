const brandMessages = [
  'Made for everyday',
  'Designed to stand out',
  'Effortless style',
  'Premium essentials',
  'Crafted for comfort',
  'The ZAVRENO edit',
];

const groupItems = [...brandMessages, ...brandMessages];

function MarqueeRow() {
  return (
    <div className="zv-track flex w-max">
      {[0, 1].map((copy) => (
        <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center">
          {groupItems.map((message, index) => (
            <li
              key={`${message}-${index}`}
              aria-hidden={index >= brandMessages.length || undefined}
              className="flex items-center"
            >
              {/* Har doosra jumla outline mein */}
              <span
                className={`whitespace-nowrap px-5 font-display text-2xl font-semibold tracking-[-0.02em] sm:px-8 sm:text-4xl ${
                  index % 2 ? 'zv-outline' : 'text-[#111111]'
                }`}
              >
                {message}
              </span>
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white sm:h-8 sm:w-8">
                <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current sm:h-4 sm:w-4">
                  <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
                </svg>
              </span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

export default function BrandMarquee() {
  return (
    <section aria-label="ZAVRENO brand highlights" className="overflow-hidden bg-white">
      <div className="zv-fade border-y border-neutral-200 py-5 sm:py-7">
        <MarqueeRow />
      </div>

      <style>{`
        @keyframes zv-marquee { to { transform: translate3d(-50%, 0, 0); } }
        .zv-track { animation: zv-marquee 90s linear infinite; }
        .zv-track:hover { animation-play-state: paused; }
        .zv-outline { color: #737373; }
        @supports (-webkit-text-stroke: 1px black) {
          .zv-outline { color: transparent; -webkit-text-stroke: 1px #111111; }
        }
        .zv-fade {
          -webkit-mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
          mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);
        }
        @media (prefers-reduced-motion: reduce) { .zv-track { animation: none; } }
      `}</style>
    </section>
  );
}