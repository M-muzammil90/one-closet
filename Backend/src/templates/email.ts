import { env } from '../config/env.js';

/* -------------------------------------------------------------------------- */
/*  ZAVRENO transactional email design system                                 */
/*  Table-based, inline CSS, no JavaScript, Gmail / Outlook / mobile safe.     */
/* -------------------------------------------------------------------------- */

export const OFFICIAL_SITE_URL = 'https://www.zavrenowears.com';
export const BRAND_LOGO_WHITE_URL = `${OFFICIAL_SITE_URL}/assets/brand/zavreno-logo-white.png`;

const FONT_SANS = "Arial, Helvetica, sans-serif";
const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";
const COLOR_INK = '#171717';
const COLOR_BODY = '#3F3F3C';
const COLOR_MUTED = '#77736D';
const COLOR_BORDER = '#E8E8E5';
const COLOR_PANEL = '#FAFAF8';

export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * True for localhost, loopback, RFC1918/link-local private IPs, .local/.internal
 * mDNS names, and .test/.invalid/example.* reserved placeholder domains.
 * Expects the normalized hostname from `new URL(...).hostname`.
 */
export function isNonPublicHostname(hostname: string): boolean {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  if (h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.test') || h.endsWith('.invalid')) return true;
  if (h === '0.0.0.0' || h.startsWith('::')) return true;
  if (h.startsWith('127.') || h.startsWith('10.') || h.startsWith('192.168.') || h.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (/^(fc|fd|fe80):/i.test(h)) return true;
  if (h === 'example.com' || h.endsWith('.example.com') || h === 'example.net' || h.endsWith('.example.net') || h === 'example.org' || h.endsWith('.example.org')) return true;
  return false;
}

/**
 * Validate an absolute HTTPS public URL for links/images. Returns the raw
 * (unescaped) URL string when safe, or '' otherwise. Localhost, 127.0.0.1,
 * private IPs, cleartext http://, credentials-in-URL, and control characters
 * are never accepted in any environment.
 */
export function isSafePublicUrl(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw || /[\u0000-\u0020\u007F<>"'`\\]/.test(raw)) return '';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return '';
  }
  if (url.protocol !== 'https:') return '';
  if (url.username || url.password) return '';
  if (isNonPublicHostname(url.hostname)) return '';
  return raw;
}

/** Only absolute HTTPS public links are ever emitted into href/src attributes. */
export function safeUrl(url: unknown): string {
  const raw = isSafePublicUrl(url);
  return raw ? escapeHtml(raw) : '';
}

export function brandName(): string {
  // Brand identity is independent of the sender label (EMAIL_FROM_NAME defaults
  // to "ZAVRENO Support", which should not appear inside every subject/heading).
  return 'ZAVRENO';
}

export function supportEmail(): string {
  const candidate = String(env.SUPPORT_EMAIL || env.EMAIL_REPLY_TO || 'zavrenosupport@gmail.com').trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(candidate) ? candidate : 'zavrenosupport@gmail.com';
}

/**
 * Single source of truth for the public storefront base URL used in all emails
 * and email links (tracking, sign-in, admin orders, password reset).
 * Priority: first valid HTTPS public APP_BASE_URL -> first valid HTTPS public
 * entry in comma-separated FRONTEND_URL -> canonical OFFICIAL_SITE_URL
 * (https://www.zavrenowears.com). Returns a normalized origin with no trailing
 * slash or path. Never returns localhost, loopback, private IPs, or http:// in
 * any environment, so a local/dev value can never leak into an email link.
 */
export function storeBaseUrl(): string {
  const rawAppBase = process.env.APP_BASE_URL ?? env.APP_BASE_URL ?? '';
  const rawFrontend = process.env.FRONTEND_URL ?? env.FRONTEND_URL ?? '';
  const candidates = [
    ...String(rawAppBase).split(','),
    ...String(rawFrontend).split(','),
  ];
  for (const candidate of candidates) {
    const safe = isSafePublicUrl(candidate);
    if (!safe) continue;
    try {
      // Normalize to origin (scheme + hostname [+ port]) so paths like
      // `${base}/track-order` are always clean and never double-nested.
      const origin = new URL(safe).origin;
      if (isSafePublicUrl(origin)) return origin;
    } catch {
      // Continue to next candidate.
    }
  }
  return OFFICIAL_SITE_URL;
}

/** Build an absolute HTTPS storefront page URL from a relative route path. */
export function storePageUrl(path: string): string {
  const cleanPath = `/${String(path || '').replace(/^\/+/, '')}`;
  return `${storeBaseUrl()}${cleanPath}`;
}

const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const currentYear = () => String(new Date().getFullYear());

export function plainTextFooter(): string {
  const lines = [
    'ZAVRENO',
    `Official website: ${storeBaseUrl()}`,
  ];
  if (supportEmail()) lines.push(`Support: ${supportEmail()}`);
  lines.push(`© ${currentYear()} ZAVRENO. All rights reserved.`);
  return lines.join('\n');
}

export function layout(title: string, body: string, preheader?: string) {
  const brand = escapeHtml(brandName());
  const baseUrl = storeBaseUrl();
  const siteUrl = safeUrl(baseUrl) || OFFICIAL_SITE_URL;
  const support = supportEmail();
  const supportLink = support
    ? ` &nbsp;&middot;&nbsp; <a href="mailto:${escapeHtml(support)}" style="color:${COLOR_MUTED};text-decoration:underline;">${escapeHtml(support)}</a>`
    : '';
  const hiddenPreheader = preheader
    ? `<span style="display:none;font-size:1px;color:#FFFFFF;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</span>`
    : '';

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="color-scheme" content="light"/>
  <meta name="supported-color-schemes" content="light"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <title>${escapeHtml(title)}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, p, a, li, blockquote { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    a { color: ${COLOR_INK}; }
    @media only screen and (max-width: 620px) {
      .mz-pad { padding-left: 24px !important; padding-right: 24px !important; }
      .mz-body-pad { padding: 32px 24px 28px !important; }
      .mz-header-pad { padding: 28px 24px !important; }
      .mz-footer-pad { padding: 26px 24px !important; }
      .mz-title { font-size: 24px !important; line-height: 1.3 !important; }
      .mz-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
      .mz-btn-cell { width: 100% !important; }
      .mz-stack { display: block !important; width: 100% !important; }
      .mz-otp { font-size: 28px !important; letter-spacing: 6px !important; }
      .mz-product-cell { padding-left: 0 !important; padding-right: 0 !important; }
      .mz-product-img { width: 48px !important; height: 60px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#FFFFFF;color:${COLOR_INK};font-family:${FONT_SANS};">
  ${hiddenPreheader}
  <table ${TABLE} style="background:#FFFFFF;">
    <tr><td align="center" style="padding:0;">
      <!--[if mso]><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" class="mz-wrapper" align="center" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid ${COLOR_BORDER};">
        <tr>
          <td class="mz-header-pad" align="center" style="background:#111111;padding:30px 44px;border-bottom:1px solid #111111;">
            <a href="${siteUrl}" target="_blank" style="text-decoration:none;display:inline-block;">
              <img src="${BRAND_LOGO_WHITE_URL}" alt="ZAVRENO" width="180" height="38" border="0" style="display:block;width:180px;height:auto;max-width:100%;border:0;outline:none;text-decoration:none;" />
            </a>
          </td>
        </tr>
        <tr>
          <td class="mz-body-pad" style="padding:42px 44px 36px 44px;background:#FFFFFF;">
            ${body}
          </td>
        </tr>
        <tr>
          <td class="mz-footer-pad" align="center" style="padding:28px 44px 30px 44px;border-top:1px solid ${COLOR_BORDER};background:#FFFFFF;font-size:11px;line-height:1.8;color:${COLOR_MUTED};">
            <div style="font-family:${FONT_DISPLAY};font-size:15px;letter-spacing:0.22em;font-weight:600;color:${COLOR_INK};margin-bottom:10px;">ZAVRENO</div>
            <div>Official website: <a href="${siteUrl}" target="_blank" style="color:${COLOR_INK};text-decoration:none;">${escapeHtml(baseUrl)}</a>${supportLink}</div>
            <div style="margin-top:8px;">© ${currentYear()} ZAVRENO. All rights reserved.</div>
            <div style="margin-top:4px;color:#99958F;">This is an automated transactional message from ${brand}.</div>
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/*  Reusable inline-CSS presentation blocks                                   */
/* -------------------------------------------------------------------------- */

export function divider() {
  return `<table ${TABLE} style="margin:26px 0;"><tr><td style="height:1px;line-height:1px;font-size:0;border-top:1px solid ${COLOR_BORDER};">&nbsp;</td></tr></table>`;
}

export function eyebrow(text: string) {
  return `<div style="font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${COLOR_MUTED};margin:0 0 12px 0;">${escapeHtml(text)}</div>`;
}

export function heading(text: string) {
  return `<h1 class="mz-title" style="margin:0 0 16px 0;font-family:${FONT_DISPLAY};font-size:28px;line-height:1.3;font-weight:400;letter-spacing:0.01em;color:${COLOR_INK};">${escapeHtml(text)}</h1>`;
}

export function subheading(text: string) {
  return `<h2 style="margin:0 0 14px 0;font-family:${FONT_DISPLAY};font-size:18px;line-height:1.35;font-weight:400;color:${COLOR_INK};">${escapeHtml(text)}</h2>`;
}

export function paragraph(text: string, opts: { align?: 'left' | 'center'; muted?: boolean } = {}) {
  const align = opts.align || 'left';
  const color = opts.muted ? COLOR_MUTED : COLOR_BODY;
  return `<p style="margin:0 0 16px 0;font-size:14px;line-height:1.75;color:${color};text-align:${align};">${escapeHtml(text)}</p>`;
}

export function panel(content: string) {
  return `<table ${TABLE} style="margin:0 0 22px 0;background:${COLOR_PANEL};border:1px solid ${COLOR_BORDER};"><tr><td class="mz-pad" style="padding:22px 24px;">${content}</td></tr></table>`;
}

export function keyValueRows(rows: Array<{ label: string; value: string }>) {
  return rows.map((row, index) => {
    const border = index === rows.length - 1 ? '' : 'border-bottom:1px solid #ECECE7;';
    return `<tr><td class="mz-stack" style="padding:10px 0;${border}font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${COLOR_MUTED};">${escapeHtml(row.label)}</td><td class="mz-stack" align="right" style="padding:10px 0;${border}font-size:14px;line-height:1.5;color:${COLOR_INK};">${row.value}</td></tr>`;
  }).join('');
}

export function keyValueTable(rows: Array<{ label: string; value: string }>) {
  return `<table ${TABLE}>${keyValueRows(rows)}</table>`;
}

export function ctaButton(url: string, label: string) {
  const href = safeUrl(url);
  if (!href) return '';
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:24px auto 8px auto;">
    <tr><td class="mz-btn-cell" align="center" bgcolor="${COLOR_INK}" style="background:${COLOR_INK};">
      <a class="mz-btn" href="${href}" target="_blank" style="display:inline-block;padding:15px 34px;font-family:${FONT_SANS};font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">${escapeHtml(label)}</a>
    </td></tr>
  </table>`;
}

export function inlineLink(url: string, label: string) {
  const href = safeUrl(url);
  if (!href) return escapeHtml(label);
  return `<a href="${href}" target="_blank" style="color:${COLOR_INK};text-decoration:underline;text-underline-offset:2px;">${escapeHtml(label)}</a>`;
}

export function keyFigure(label: string, value: string, caption?: string) {
  return `<table ${TABLE} style="margin:0 0 22px 0;background:${COLOR_PANEL};border:1px solid ${COLOR_BORDER};">
    <tr><td class="mz-pad" align="center" style="padding:24px 20px;">
      <div style="font-size:10px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:${COLOR_MUTED};margin-bottom:10px;">${escapeHtml(label)}</div>
      <div style="font-family:${FONT_DISPLAY};font-size:26px;font-weight:600;letter-spacing:0.04em;line-height:1.3;color:${COLOR_INK};">${escapeHtml(value)}</div>
      ${caption ? `<div style="margin-top:10px;font-size:12px;line-height:1.6;color:${COLOR_MUTED};">${escapeHtml(caption)}</div>` : ''}
    </td></tr>
  </table>`;
}

export function otpPanel(otp: string, minutes: number, label = 'Your verification code') {
  return `<table ${TABLE} style="margin:26px 0;background:${COLOR_PANEL};border:1px solid ${COLOR_INK};">
    <tr><td class="mz-pad" align="center" style="padding:26px 20px;">
      <div style="font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:${COLOR_MUTED};margin-bottom:12px;">${escapeHtml(label)}</div>
      <div class="mz-otp" style="font-family:${FONT_SANS};font-size:34px;font-weight:700;letter-spacing:0.24em;line-height:1.3;color:${COLOR_INK};white-space:nowrap;">${escapeHtml(otp)}</div>
      <div style="margin-top:14px;font-size:12px;color:${COLOR_MUTED};">Valid for ${escapeHtml(minutes)} minutes</div>
    </td></tr>
  </table>`;
}

export function notice(text: string) {
  return `<p style="margin:18px 0 0 0;padding-top:18px;border-top:1px solid ${COLOR_BORDER};font-size:12px;line-height:1.7;color:${COLOR_MUTED};text-align:center;">${escapeHtml(text)}</p>`;
}

export function signatureNote(text: string) {
  return `<p style="margin:20px 0 0 0;font-size:12px;line-height:1.7;color:${COLOR_MUTED};">${escapeHtml(text)}</p>`;
}

/* -------------------------------------------------------------------------- */
/*  Generic templates retained for compatibility                              */
/* -------------------------------------------------------------------------- */

export function otpEmail(opts: { title: string; intro: string; otp: string; minutes: number; ctaNote?: string }) {
  const body = [
    eyebrow('ZAVRENO · Account security'),
    heading(opts.title),
    paragraph(opts.intro),
    otpPanel(opts.otp, opts.minutes),
    paragraph(`This code expires in ${opts.minutes} minutes. ${opts.ctaNote ?? 'Do not share this code with anyone.'}`, { muted: true }),
  ].join('');
  return layout(opts.title, body, `Your ${brandName()} verification code expires in ${opts.minutes} minutes.`);
}

export function simpleEmail(title: string, paragraphs: string[]) {
  const body = [
    eyebrow('ZAVRENO'),
    heading(title),
    ...paragraphs.map((p) => paragraph(p)),
  ].join('');
  return layout(title, body, paragraphs[0] || title);
}
