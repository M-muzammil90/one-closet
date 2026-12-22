export function layout(title: string, body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${title}</title></head>
  <body style="margin:0;background:#f5f5f2;font-family:Arial,Helvetica,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #e8e8e5;overflow:hidden;">
          <tr><td align="center" style="background:#000000;padding:22px 28px 18px 28px;border-bottom:1px solid #262624;">
            <img src="cid:zavreno-email-logo" alt="ZAVRENO" width="210" style="display:block;max-width:210px;width:100%;height:auto;margin:0 auto;border:0;" />
            <div style="font-size:10px;color:#b8b5ad;margin-top:8px;letter-spacing:0.14em;text-transform:uppercase;">Contemporary Pakistani Menswear &amp; Womenswear</div>
          </td></tr>
          <tr><td style="padding:28px;">${body}</td></tr>
          <tr><td style="padding:18px 28px;border-top:1px solid #e8e8e5;font-size:11px;color:#666;line-height:1.6;">
            This is an automated message from ZAVRENO. If you did not request this, you can ignore this email.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`;
}

export function otpEmail(opts: { title: string; intro: string; otp: string; minutes: number; ctaNote?: string }) {
  return layout(opts.title, `
    <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#171717;">${opts.title}</h1>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.7;color:#444;">${opts.intro}</p>
    <div style="margin:22px 0;padding:18px;background:#f5f5f2;border:1px solid #e8e8e5;text-align:center;">
      <div style="font-size:11px;letter-spacing:0.14em;color:#666;text-transform:uppercase;margin-bottom:8px;">Your verification code</div>
      <div style="font-size:32px;letter-spacing:0.28em;font-weight:700;color:#171717;">${opts.otp}</div>
    </div>
    <p style="margin:0;font-size:13px;color:#666;line-height:1.7;">This code expires in <strong>${opts.minutes} minutes</strong>. ${opts.ctaNote ?? 'Do not share this code with anyone.'}</p>
  `);
}

export function simpleEmail(title: string, paragraphs: string[]) {
  const body = paragraphs.map(p => `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.7;color:#444;">${p}</p>`).join('');
  return layout(title, `<h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#171717;">${title}</h1>${body}`);
}
