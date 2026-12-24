import { env } from '../config/env.js';

const escapeHtml = (value: string) => String(value).replace(/[&<>\"]/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
}[character] as string));

export function layout(title: string, body: string) {
  const brand = escapeHtml(env.EMAIL_FROM_NAME);
  const baseUrl = env.APP_BASE_URL || env.FRONTEND_URL.split(',')[0]?.trim() || '';
  const footerBrand = baseUrl ? `<a href="${escapeHtml(baseUrl)}" style="color:#171717;text-decoration:none;">${brand}</a>` : brand;
  const support = env.SUPPORT_EMAIL ? ` · <a href="mailto:${escapeHtml(env.SUPPORT_EMAIL)}" style="color:#77736D;text-decoration:underline;">Contact support</a>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escapeHtml(title)}</title></head>
  <body style="margin:0;background:#F6F2EB;font-family:Arial,Helvetica,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:24px 12px;background:#F6F2EB;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background:#FFFFFF;border:1px solid #E8E3DC;">
          <tr><td align="center" style="background:#171717;padding:24px 28px;border-bottom:1px solid #E8E3DC;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.2;letter-spacing:0.18em;font-weight:600;color:#FFFFFF;">${brand}</div>
          </td></tr>
          <tr><td style="padding:28px 24px;">${body}</td></tr>
          <tr><td style="padding:18px 24px;border-top:1px solid #E8E3DC;background:#F3EFE8;font-size:11px;color:#77736D;line-height:1.7;text-align:center;">
            ${footerBrand}${support}<br/>This is an automated transactional message.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`;
}

export function otpEmail(opts: { title: string; intro: string; otp: string; minutes: number; ctaNote?: string }) {
  const code = escapeHtml(opts.otp);
  const title = escapeHtml(opts.title);
  return layout(opts.title, `
    <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#171717;">${title}</h1>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.7;color:#444;">${escapeHtml(opts.intro)}</p>
    <div style="margin:22px 0;padding:18px;background:#f5f5f2;border:1px solid #e8e8e5;text-align:center;">
      <div style="font-size:11px;letter-spacing:0.14em;color:#666;text-transform:uppercase;margin-bottom:8px;">Your verification code</div>
      <div style="font-size:32px;letter-spacing:0.28em;font-weight:700;color:#171717;">${code}</div>
    </div>
    <p style="margin:0;font-size:13px;color:#666;line-height:1.7;">This code expires in <strong>${opts.minutes} minutes</strong>. ${escapeHtml(opts.ctaNote ?? 'Do not share this code with anyone.')}</p>
  `);
}

export function simpleEmail(title: string, paragraphs: string[]) {
  const body = paragraphs.map(p => `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.7;color:#444;">${escapeHtml(p)}</p>`).join('');
  return layout(title, `<h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#171717;">${escapeHtml(title)}</h1>${body}`);
}
