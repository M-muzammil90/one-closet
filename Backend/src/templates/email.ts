import { env } from '../config/env.js';

/* -------------------------------------------------------------------------- */
/*  ZAVRENO transactional email design system (black & white)                 */
/*  Table-based, inline CSS, no JavaScript, Gmail / Outlook / mobile safe.     */
/* -------------------------------------------------------------------------- */

export const OFFICIAL_SITE_URL = 'https://www.zavrenowears.com';
export const BRAND_LOGO_WHITE_URL = `${OFFICIAL_SITE_URL}/assets/brand/zavreno-logo-white.png`;

const FONT_SANS = 'Arial, Helvetica, sans-serif';
const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";
const COLOR_INK = '#171717';
const COLOR_BODY = '#444444';
const COLOR_MUTED = '#707070';
const COLOR_BORDER = '#EAEAEA';
const COLOR_PANEL = '#F7F7F7';
const COLOR_PAGE = '#F2F2F2';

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
 * (unescaped) URL string when safe, or '' otherwise.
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
  return 'ZAVRENO';
}

export function supportEmail(): string {
  const candidate = String(env.SUPPORT_EMAIL || env.EMAIL_REPLY_TO || 'zavrenosupport@gmail.com').trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(candidate) ? candidate : 'zavrenosupport@gmail.com';
}

/**
 * Public storefront origin for all email links: APP_BASE_URL, then FRONTEND_URL,
 * then OFFICIAL_SITE_URL. Never localhost, private IPs or http://.
 */
export function storeBaseUrl(): string {
  const rawAppBase = process.env.APP_BASE_URL ?? env.APP_BASE_URL ?? '';
  const rawFrontend = process.env.FRONTEND_URL ?? env.FRONTEND_URL ?? '';
  const candidates = [...String(rawAppBase).split(','), ...String(rawFrontend).split(',')];
  for (const candidate of candidates) {
    const safe = isSafePublicUrl(candidate);
    if (!safe) continue;
    try {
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
const label = `font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${COLOR_MUTED};`;
const box = `margin:0 0 22px 0;background:${COLOR_PANEL};border:1px solid ${COLOR_BORDER};border-radius:12px;border-collapse:separate;`;

export function plainTextFooter(): string {
  const lines = ['ZAVRENO', `Official website: ${storeBaseUrl()}`];
  if (supportEmail()) lines.push(`Support: ${supportEmail()}`);
  lines.push(`© ${currentYear()} ZAVRENO. All rights reserved.`);
  return lines.join('\n');
}

export function layout(title: string, body: string, preheader?: string) {
  const brand = escapeHtml(brandName());
  const baseUrl = storeBaseUrl();
  const siteUrl = safeUrl(baseUrl) || OFFICIAL_SITE_URL;
  const support = supportEmail();
  const hiddenPreheader = preheader
    ? `<div style="display:none;font-size:1px;color:${COLOR_PAGE};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}${'&nbsp;&zwnj;'.repeat(40)}</div>`
    : '';
  const navLink = (path: string, text: string) =>
    `<a href="${safeUrl(storePageUrl(path))}" target="_blank" style="display:inline-block;padding:4px 14px;color:${COLOR_INK};font-weight:700;text-decoration:none;">${text}</a>`;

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
      .mz-outer { padding: 0 !important; }
      .mz-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .mz-body-pad { padding: 30px 22px 28px !important; }
      .mz-header-pad { padding: 24px 22px !important; }
      .mz-footer-pad { padding: 24px 22px !important; }
      .mz-title { font-size: 24px !important; line-height: 1.3 !important; }
      .mz-btn { display: block !important; text-align: center !important; }
      .mz-btn-table, .mz-btn-cell { width: 100% !important; }
      .mz-stack { display: block !important; width: 100% !important; text-align: left !important; }
      .mz-label { border-bottom: 0 !important; padding-bottom: 0 !important; }
      .mz-value { padding-top: 4px !important; }
      .mz-otp { font-size: 28px !important; letter-spacing: 6px !important; }
      .mz-product-cell { padding-left: 0 !important; padding-right: 0 !important; }
      .mz-product-img { width: 48px !important; height: 60px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${COLOR_PAGE};color:${COLOR_INK};font-family:${FONT_SANS};">
  ${hiddenPreheader}
  <table ${TABLE} bgcolor="${COLOR_PAGE}" style="background:${COLOR_PAGE};">
    <tr><td class="mz-outer" align="center" style="padding:32px 12px;">
      <!--[if mso]><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table ${TABLE} class="mz-wrapper" bgcolor="#FFFFFF" style="max-width:600px;background:#FFFFFF;border-radius:16px;border-collapse:separate;">
        <tr>
          <td class="mz-header-pad" align="center" bgcolor="#000000" style="background:#000000;padding:30px 44px;border-radius:16px 16px 0 0;">
            <a href="${siteUrl}" target="_blank" style="text-decoration:none;display:inline-block;">
              <img src="${BRAND_LOGO_WHITE_URL}" alt="${brand}" width="180" style="display:block;width:180px;max-width:100%;height:auto;border:0;color:#FFFFFF;font-family:${FONT_DISPLAY};font-size:24px;letter-spacing:0.2em;text-align:center;"/>
            </a>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:12px 16px;border-bottom:1px solid ${COLOR_BORDER};font-size:12px;">
            ${navLink('/shop', 'Shop')}${navLink('/track-order', 'Track order')}${navLink('/account', 'My account')}
          </td>
        </tr>
        <tr>
          <td class="mz-body-pad" bgcolor="#FFFFFF" style="padding:40px 44px 36px;background:#FFFFFF;">
            ${body}
          </td>
        </tr>
        ${support ? `<tr>
          <td class="mz-footer-pad" style="padding:0 44px 32px;">
            <table ${TABLE} style="${box}margin:0;"><tr><td align="center" style="padding:22px 20px;font-size:13px;line-height:1.7;color:${COLOR_BODY};">
              <strong style="display:block;font-size:15px;color:${COLOR_INK};">Need help?</strong>
              Our team is happy to assist you.<br/>
              <a href="mailto:${escapeHtml(support)}" style="color:${COLOR_INK};font-weight:700;text-decoration:underline;">${escapeHtml(support)}</a>
            </td></tr></table>
          </td>
        </tr>` : ''}
        <tr>
          <td class="mz-footer-pad" align="center" bgcolor="#000000" style="background:#000000;padding:30px 44px;border-radius:0 0 16px 16px;font-size:11px;line-height:1.9;color:#B5B5B5;">
            <div style="font-family:${FONT_DISPLAY};font-size:16px;letter-spacing:0.28em;color:#FFFFFF;margin-bottom:10px;">${brand}</div>
            <div><a href="${siteUrl}" target="_blank" style="color:#FFFFFF;text-decoration:underline;">${escapeHtml(baseUrl)}</a></div>
            <div style="margin-top:10px;">© ${currentYear()} ${brand}. All rights reserved.<br/>This is an automated transactional message from ${brand}.</div>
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
  return `<div style="margin:0 0 16px 0;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${COLOR_INK};color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(text)}</span></div>`;
}

export function heading(text: string) {
  return `<h1 class="mz-title" style="margin:0 0 16px 0;font-family:${FONT_SANS};font-size:28px;line-height:1.3;font-weight:700;color:${COLOR_INK};">${escapeHtml(text)}</h1>`;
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
  return `<table ${TABLE} style="${box}"><tr><td class="mz-pad" style="padding:22px 24px;">${content}</td></tr></table>`;
}

export function keyValueRows(rows: Array<{ label: string; value: string }>) {
  return rows.map((row, index) => {
    const border = index === rows.length - 1 ? '' : `border-bottom:1px solid ${COLOR_BORDER};`;
    return `<tr><td class="mz-stack mz-label" valign="top" style="padding:12px 12px 12px 0;${border}${label}">${escapeHtml(row.label)}</td><td class="mz-stack mz-value" align="right" valign="top" style="padding:12px 0;${border}font-size:14px;line-height:1.5;color:${COLOR_INK};">${row.value}</td></tr>`;
  }).join('');
}

export function keyValueTable(rows: Array<{ label: string; value: string }>) {
  return `<table ${TABLE}>${keyValueRows(rows)}</table>`;
}

export function ctaButton(url: string, text: string) {
  const href = safeUrl(url);
  if (!href) return '';
  return `<table class="mz-btn-table" role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:24px auto 8px auto;border-collapse:separate;">
    <tr><td class="mz-btn-cell" align="center" bgcolor="${COLOR_INK}" style="background:${COLOR_INK};border-radius:8px;mso-padding-alt:15px 34px;">
      <a class="mz-btn" href="${href}" target="_blank" style="display:inline-block;padding:15px 34px;font-family:${FONT_SANS};font-size:13px;font-weight:700;letter-spacing:0.06em;color:#FFFFFF;text-decoration:none;">${escapeHtml(text)}</a>
    </td></tr>
  </table>`;
}

export function inlineLink(url: string, text: string) {
  const href = safeUrl(url);
  if (!href) return escapeHtml(text);
  return `<a href="${href}" target="_blank" style="color:${COLOR_INK};text-decoration:underline;text-underline-offset:2px;">${escapeHtml(text)}</a>`;
}

export function keyFigure(title: string, value: string, caption?: string) {
  return `<table ${TABLE} style="${box}">
    <tr><td class="mz-pad" align="center" style="padding:24px 20px;">
      <div style="${label}margin-bottom:10px;">${escapeHtml(title)}</div>
      <div style="font-family:${FONT_DISPLAY};font-size:26px;font-weight:600;letter-spacing:0.04em;line-height:1.3;color:${COLOR_INK};">${escapeHtml(value)}</div>
      ${caption ? `<div style="margin-top:10px;font-size:12px;line-height:1.6;color:${COLOR_MUTED};">${escapeHtml(caption)}</div>` : ''}
    </td></tr>
  </table>`;
}

export function otpPanel(otp: string, minutes: number, title = 'Your verification code') {
  return `<table ${TABLE} style="margin:26px 0 22px 0;background:#000000;border-radius:12px;border-collapse:separate;">
    <tr><td class="mz-pad" align="center" bgcolor="#000000" style="padding:30px 20px;border-radius:12px;">
      <div style="${label}color:#B5B5B5;margin-bottom:14px;">${escapeHtml(title)}</div>
      <div class="mz-otp" style="font-family:${FONT_SANS};font-size:38px;font-weight:700;letter-spacing:0.24em;line-height:1.3;color:#FFFFFF;white-space:nowrap;">${escapeHtml(otp)}</div>
      <div style="margin-top:14px;font-size:12px;color:#B5B5B5;">Valid for ${escapeHtml(minutes)} minutes</div>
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
    eyebrow('Account security'),
    heading(opts.title),
    paragraph(opts.intro),
    otpPanel(opts.otp, opts.minutes),
    paragraph(`This code expires in ${opts.minutes} minutes. ${opts.ctaNote ?? 'Do not share this code with anyone.'}`, { muted: true }),
  ].join('');
  return layout(opts.title, body, `Your ${brandName()} verification code expires in ${opts.minutes} minutes.`);
}

export function simpleEmail(title: string, paragraphs: string[]) {
  const body = [heading(title), ...paragraphs.map((p) => paragraph(p))].join('');
  return layout(title, body, paragraphs[0] || title);
}