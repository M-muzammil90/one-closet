import { cn } from '../../utils/format';

interface ColorSwatchProps {
  hex: string;
  name: string;
  selected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  interactive?: boolean;
}

const SIZE_MAP = {
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

export function ColorSwatch({
  hex,
  name,
  selected = false,
  size = 'md',
  onClick,
  interactive = true,
}: ColorSwatchProps) {
  const safeHex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(hex) ? hex : '#171717';
  const inner = (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={cn('block', SIZE_MAP[size])}
    >
      <circle cx="10" cy="10" r="9" fill={safeHex} stroke="#D4D4CE" strokeWidth="1" />
    </svg>
  );

  if (!interactive) {
    return (
      <span
        title={name}
        aria-label={name}
        className="inline-flex items-center justify-center rounded-full"
      >
        {inner}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      title={name}
      aria-label={`Select color ${name}`}
      aria-pressed={selected}
      className={cn(
        'inline-flex items-center justify-center rounded-full p-0.5 transition-transform duration-150',
        selected
          ? 'ring-1 ring-[#171717] ring-offset-1'
          : 'ring-1 ring-transparent hover:ring-[#A8A8A0] hover:ring-offset-1'
      )}
    >
      {inner}
    </button>
  );
}
