/**
 * Public-facing brand identity constants and helpers.
 *
 * The finalized storefront brand is ZAVRENO. Historically the codebase and CMS
 * stored legacy spellings such as ZEVRANO and ZAVRÉNO; those are normalized
 * here for public copy, metadata, and structured data only. Internal variable
 * names, asset filenames, API routes, and database identifiers stay unchanged.
 */
export const PUBLIC_BRAND_NAME = 'ZAVRENO';
export const PUBLIC_BRAND_ALTERNATE_NAME = 'Zavreno Wears';
export const CANONICAL_SITE_URL = 'https://www.zavrenowears.com';
export const OFFICIAL_LOGO_URL = `${CANONICAL_SITE_URL}/assets/brand/zavreno-logo-primary.png`;
export const HOMEPAGE_SEO_TITLE = 'ZAVRENO – Official Pakistani Clothing Brand';
export const BRAND_DESCRIPTION =
  'ZAVRENO is a contemporary Pakistani clothing brand offering modern menswear, womenswear, premium essentials and everyday streetwear.';

const LEGACY_SPELLINGS =
  /\b(?:ZEVRANO|ZAVRÉNO|ZAVRENO|MUZAVE)\b/gi;

/** Returns the canonical public brand name for legacy CMS values. */
export function publicBrandName(raw?: string | null): string {
  const value = String(raw ?? '').trim();
  if (!value) return PUBLIC_BRAND_NAME;
  const folded = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (
    folded === 'zevrano' ||
    folded === 'zavreno' ||
    folded === 'zavreno wears' ||
    folded === 'muzave'
  ) {
    return PUBLIC_BRAND_NAME;
  }
  return value;
}

/** Replaces legacy brand spellings in visible public copy / CMS-authored text. */
export function normalizePublicBrandText(text: string): string {
  return String(text ?? '').replace(LEGACY_SPELLINGS, PUBLIC_BRAND_NAME);
}

/**
 * Only genuine, well-formed social profile URLs configured by the store owner
 * are eligible for schema.org `sameAs`. Never synthesize profiles.
 */
export function getGenuineSocialProfiles(settings: {
  instagramUrl?: string;
  instagramHandle?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  tiktokHandle?: string;
  youtubeUrl?: string;
}): string[] {
  const allowedHosts = [
    'instagram.com',
    'www.instagram.com',
    'facebook.com',
    'www.facebook.com',
    'tiktok.com',
    'www.tiktok.com',
    'youtube.com',
    'www.youtube.com',
  ];
  const candidates = [
    settings.instagramUrl ?? settings.instagramHandle,
    settings.facebookUrl,
    settings.tiktokUrl ?? settings.tiktokHandle,
    settings.youtubeUrl,
  ];
  const profiles: string[] = [];
  for (const candidate of candidates) {
    const value = String(candidate ?? '').trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && allowedHosts.includes(url.hostname.toLowerCase())) {
        const clean = `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
        if (!profiles.includes(clean)) profiles.push(clean);
      }
    } catch {
      // Ignore malformed or handle-only values; never invent a profile URL.
    }
  }
  return profiles;
}
