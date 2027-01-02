import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getSafeLink } from '../../../utils/format';

export interface SectionHeaderProps {
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  buttonText?: string;
  buttonLink?: string;
  previewMode?: boolean;
}

export function SectionHeader({
  eyebrow,
  heading,
  subheading,
  buttonText,
  buttonLink,
  previewMode,
}: SectionHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[#E8E8E5] pb-4 sm:flex-row sm:items-end sm:justify-between md:mb-8">
      <div className="max-w-xl">
        {eyebrow && (
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#626B55]">
            {eyebrow}
          </p>
        )}
        {heading && (
          <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.015em] text-[#171717] md:text-[30px]">
            {heading}
          </h2>
        )}
        {subheading && (
          <p className="mt-1.5 text-sm text-[#666663]">{subheading}</p>
        )}
      </div>
      {buttonText && (
        <Link
          to={previewMode ? '#' : getSafeLink(buttonLink)}
          className="group inline-flex items-center gap-1.5 self-start text-xs font-medium tracking-wide text-[#171717] transition-colors hover:text-[#343B2E] whitespace-nowrap shrink-0 sm:self-end"
        >
          <span className="border-b border-[#171717]/40 pb-0.5 transition-colors group-hover:border-[#343B2E]">
            {buttonText}
          </span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
