
import { Link } from 'react-router-dom';
import { useCmsStore } from '../../store/useCmsStore';
import { cn } from '../../utils/format';

export const DEFAULT_BRAND_LOGO = '/assets/brand/zavreno-logo-black.png';
export const DEFAULT_BRAND_LOGO_DARK = '/assets/brand/zavreno-logo-white.png';
export const DEFAULT_BRAND_ICON = '/assets/brand/zavreno-logo-black.png';
export const DEFAULT_BRAND_ICON_DARK = '/assets/brand/zavreno-logo-white.png';
export const DEFAULT_BRAND_MARK = '/assets/zavreno-mark.png';

const LEGACY_LOGO_RE =
  /\/assets\/(?:muzave-logo|zevrano-logo|zavreno-logo|zavreno-wordmark|zavreno-wordmarrk)\.(?:png|jpe?g|webp)/i;

type BrandLogoSize = 'sm' | 'md' | 'lg';
type BrandLogoTone = 'light' | 'dark';

/* Bigger sizes. Height drives everything; width follows the image ratio. */
const WORDMARK_HEIGHT: Record<BrandLogoSize, string> = {
  sm: 'h-6',
  md: 'h-8 sm:h-9',
  lg: 'h-8 sm:h-9 lg:h-11',
};

const ICON_SIZE: Record<BrandLogoSize, string> = {
  sm: 'h-8 w-auto max-w-[160px]',
  md: 'h-10 w-auto max-w-[200px]',
  lg: 'h-11 w-auto max-w-[220px] sm:h-12 lg:h-14 lg:max-w-[165px]',
};

interface BrandLogoProps {
  to?: string;
  size?: BrandLogoSize;
  tone?: BrandLogoTone;
  iconOnly?: boolean;
  responsive?: boolean;
  className?: string;
  link?: boolean;
}

function resolveLogoSrc(customLogo: string) {
  if (customLogo && !LEGACY_LOGO_RE.test(customLogo)) {
    return customLogo;
  }

  return DEFAULT_BRAND_LOGO;
}

export function BrandLogo({
  to = '/',
  size = 'md',
  tone = 'light',
  iconOnly = false,
  responsive = false,
  className,
  link = true,
}: BrandLogoProps) {
  const settings = useCmsStore((s) => s.settings);

  const brandName = (settings.brandName || 'ZEVRANO').trim();
  const isDark = tone === 'dark';
  const customLogo = settings.logo?.trim() || '';

  const wordmarkSrc = resolveLogoSrc(customLogo);

  // Dark surfaces always use the white logo.
  const effectiveWordmarkSrc = isDark
    ? DEFAULT_BRAND_LOGO_DARK
    : wordmarkSrc;

  const iconSrc = isDark
    ? DEFAULT_BRAND_ICON_DARK
    : DEFAULT_BRAND_ICON;

  const wordmark = (extraClass?: string) => (
    <img
      src={effectiveWordmarkSrc}
      alt={brandName}
      decoding="async"
      className={cn(
        'block w-auto max-w-full object-contain object-center',
        WORDMARK_HEIGHT[size],
        extraClass
      )}
    />
  );

  const icon = (extraClass?: string) => (
    <img
      src={iconSrc}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={cn(
        'block shrink-0 object-contain object-center',
        ICON_SIZE[size],
        extraClass
      )}
    />
  );

  const content = iconOnly ? (
    icon()
  ) : responsive ? (
    <>
      {icon('lg:hidden')}
      {wordmark('hidden lg:block')}
    </>
  ) : (
    wordmark()
  );

  // Prevent nested anchor tags when BrandLogo is inside another Link.
  if (!link) {
    return (
      <span
        className={cn(
          'inline-flex min-w-0 shrink-0 items-center',
          className
        )}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      to={to}
      aria-label={`${brandName} home`}
      className={cn(
        'inline-flex min-w-0 shrink-0 items-center',
        className
      )}
    >
      {content}
    </Link>
  );
}
