import { useEffect, useId, useState } from 'react';
import { cn } from '../../utils/format';

export interface ZLoaderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'dark' | 'light' | 'inline';
  showWordmark?: boolean;
  label?: string;
  showBar?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'h-4 w-4', svg: 'h-3.5 w-3.5', wordmark: 'text-[10px]', bar: 'w-12' },
  sm: { box: 'h-7 w-7', svg: 'h-5 w-5', wordmark: 'text-xs', bar: 'w-20' },
  md: { box: 'h-12 w-12', svg: 'h-9 w-9', wordmark: 'text-sm', bar: 'w-28' },
  lg: { box: 'h-16 w-16', svg: 'h-12 w-12', wordmark: 'text-lg', bar: 'w-36' },
  xl: { box: 'h-24 w-24 sm:h-28 sm:w-28', svg: 'h-16 w-16 sm:h-20 sm:w-20', wordmark: 'text-2xl sm:text-3xl', bar: 'w-44 sm:w-52' },
} as const;

export function ZLoader({
  size = 'md',
  variant = 'dark',
  showWordmark = false,
  label,
  showBar = false,
  className,
}: ZLoaderProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `zev-gold-${uid}`;
  const curveGradId = `zev-curve-${uid}`;
  const cfg = SIZE_MAP[size];

  const isDark = variant === 'dark';
  const isInline = variant === 'inline';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading ZAVRANO'}
      className={cn(
        'inline-flex flex-col items-center justify-center select-none',
        className
      )}
    >
      {/* Emblem container */}
      <div
        className={cn(
          'relative flex items-center justify-center overflow-hidden rounded-full',
          cfg.box,
          isInline
            ? 'bg-transparent'
            : isDark
              ? 'border border-[#D4AF37]/30 bg-gradient-to-b from-[#171510] to-[#080808] shadow-[0_0_40px_-10px_rgba(212,175,55,0.45)]'
              : 'border border-[#D4AF37]/35 bg-[#0E0E0E] shadow-[0_8px_24px_-10px_rgba(23,23,23,0.45)]'
        )}
      >
        {/* Subtle rotating gold orbital ring */}
        {!isInline && (
          <span
            aria-hidden="true"
            className="zev-ring-spin pointer-events-none absolute inset-[2px] rounded-full border border-transparent border-t-[#E9CA7A]/60 border-r-[#C89F45]/25"
          />
        )}

        {/* Sweeping gold light beam */}
        {!isInline && (
          <span
            aria-hidden="true"
            className="zev-sweep-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#FBE9A6]/25 to-transparent"
          />
        )}

        {/* Architectural Z Monogram with sweeping curve & 4-point star */}
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn('relative z-10', cfg.svg)}
        >
          <defs>
            <linearGradient id={gradId} x1="15" y1="15" x2="105" y2="105" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDF0C2" />
              <stop offset="32%" stopColor="#E1BA5B" />
              <stop offset="65%" stopColor="#A97D29" />
              <stop offset="100%" stopColor="#F5DC93" />
            </linearGradient>
            <linearGradient id={curveGradId} x1="12" y1="88" x2="108" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9E7426" stopOpacity="0.85" />
              <stop offset="48%" stopColor="#FFF0BD" />
              <stop offset="100%" stopColor="#D8AF4E" />
            </linearGradient>
          </defs>

          {/* Upper serif Z stroke */}
          <path
            d="M28 24H89L58 55H46L70 30H40C33 30 29 35 28 41V24Z"
            fill={`url(#${gradId})`}
          />

          {/* Lower diagonal & base serif Z stroke */}
          <path
            d="M52 60H64L42 86H77C83 86 87 82 89 75V94H27L52 60Z"
            fill={`url(#${gradId})`}
          />

          {/* Signature sweeping ribbon arc */}
          <path
            d="M20 84C31 61 52 57 73 56C88 55 98 51 105 40C99 54 88 61 70 62C49 63 32 67 20 84Z"
            fill={`url(#${curveGradId})`}
          />

          {/* 4-point Atelier Star accent */}
          <path
            d="M95 23L97.3 30.2L104.5 32.5L97.3 34.8L95 42L92.7 34.8L85.5 32.5L92.7 30.2L95 23Z"
            fill="#FCEAB2"
            className="zev-star-twinkle"
          />
        </svg>
      </div>

      {/* ZEVRANO Wordmark + Gold Star Rule */}
      {showWordmark && (
        <div className="mt-5 flex flex-col items-center text-center">
          <span
            className={cn(
              'font-display font-medium tracking-[0.42em] pl-[0.42em]',
              cfg.wordmark,
              isDark
                ? 'bg-gradient-to-r from-[#C89F45] via-[#F9E6A7] to-[#C89F45] bg-clip-text text-transparent'
                : 'text-[#171717]'
            )}
          >
            ZAVRENO
          </span>
          <div className="mt-2.5 flex items-center gap-2.5">
            <span
              className={cn(
                'h-px w-8 sm:w-12',
                isDark
                  ? 'bg-gradient-to-r from-transparent to-[#D4AF37]/70'
                  : 'bg-gradient-to-r from-transparent to-[#D4AF37]'
              )}
            />
            <span className="text-[10px] text-[#E6C36A]">✦</span>
            <span
              className={cn(
                'h-px w-8 sm:w-12',
                isDark
                  ? 'bg-gradient-to-l from-transparent to-[#D4AF37]/70'
                  : 'bg-gradient-to-l from-transparent to-[#D4AF37]'
              )}
            />
          </div>
        </div>
      )}

      {/* Animated Gold Progress Track */}
      {showBar && (
        <div
          className={cn(
            'mt-4 h-[2px] overflow-hidden rounded-full',
            cfg.bar,
            isDark ? 'bg-white/12' : 'bg-[#E8E8E5]'
          )}
        >
          <div className="zev-line-slide h-full w-1/2 rounded-full bg-gradient-to-r from-[#9E7426] via-[#FCEAB2] to-[#C89F45]" />
        </div>
      )}

      {label && (
        <span
          className={cn(
            'mt-3 text-[11px] font-medium tracking-[0.16em] uppercase',
            isDark ? 'text-white/60' : 'text-[#666663]'
          )}
        >
          {label}
        </span>
      )}
    </div>
  );
}

interface FullScreenLoaderProps {
  visible: boolean;
  label?: string;
}

export function FullScreenLoader({
  visible,
  label = 'Preparing Atelier',
}: FullScreenLoaderProps) {
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), 360);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!mounted) return null;

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        'fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#070707] px-6 transition-opacity duration-350 ease-[cubic-bezier(0.16,1,0.3,1)]',
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      )}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(212, 175, 55, 0.09) 0%, rgba(7, 7, 7, 0.98) 62%, #050505 100%)',
      }}
    >
      <ZLoader size="xl" variant="dark" showWordmark showBar label={label} />
    </div>
  );
}

interface PageLoaderProps {
  active?: boolean;
  variant?: 'top-bar' | 'panel' | 'inline';
  label?: string;
  delayMs?: number;
  className?: string;
}

export function PageLoader({
  active = true,
  variant = 'panel',
  label = 'Loading…',
  delayMs = 120,
  className,
}: PageLoaderProps) {
  const [shown, setShown] = useState(delayMs === 0 ? active : false);

  useEffect(() => {
    if (!active) {
      setShown(false);
      return;
    }
    if (delayMs <= 0) {
      setShown(true);
      return;
    }
    const timer = window.setTimeout(() => setShown(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);

  if (!shown) return null;

  if (variant === 'top-bar') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={label}
        className={cn('pointer-events-none fixed inset-x-0 top-0 z-50', className)}
      >
        <div className="h-[2.5px] w-full overflow-hidden bg-[#171717]/15">
          <div className="zev-line-slide h-full w-2/5 bg-gradient-to-r from-[#8E6920] via-[#F7DF94] to-[#C89F45]" />
        </div>
        <div className="mr-3 mt-2.5 flex justify-end sm:mr-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#0D0D0D]/92 px-3 py-1 shadow-md backdrop-blur-sm">
            <ZLoader size="xs" variant="inline" />
            <span className="text-[10px] font-medium tracking-[0.14em] text-[#F5DC93] uppercase">
              {label}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className={cn('inline-flex items-center gap-2.5 py-1', className)}>
        <ZLoader size="sm" variant="light" />
        <span className="text-xs font-medium text-[#444441]">{label}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-[#242422] bg-[#0B0B0B] px-6 py-12 text-center shadow-sm',
        className
      )}
    >
      <ZLoader size="lg" variant="dark" showWordmark showBar label={label} />
    </div>
  );
}

interface ButtonLoaderProps {
  loading?: boolean;
  loadingText?: string;
  children: React.ReactNode;
  className?: string;
}

export function ButtonLoader({
  loading = false,
  loadingText,
  children,
  className,
}: ButtonLoaderProps) {
  if (!loading) {
    return <>{children}</>;
  }

  return (
    <span className={cn('inline-flex items-center justify-center gap-2', className)}>
      <ZLoader size="xs" variant="inline" />
      <span>{loadingText || 'Processing…'}</span>
    </span>
  );
}

export const ZevranoLoader = ZLoader;
export default ZevranoLoader;
