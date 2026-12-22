import { sendMail } from '../config/mailer.js';
import { layout } from '../templates/email.js';

/* ---------- Design helpers (email safe: inline styles + tables) ---------- */
const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

const esc = (v: string) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const greet = (name: string) => `Hi ${esc(name || 'there')},`;

const header = (icon: string, title: string, intro: string) => `
  <div style="text-align:center;padding:8px 0 24px 0;">
    <div style="display:inline-block;width:52px;height:52px;line-height:52px;border-radius:26px;background:#f2f2f0;font-size:22px;color:#262626;">${icon}</div>
    <h1 style="margin:18px 0 10px 0;font-size:24px;line-height:1.3;font-weight:600;color:#262626;">${title}</h1>
    <p style="margin:0;font-size:14px;line-height:1.7;color:#525252;">${intro}</p>
  </div>`;

const panel = (content: string) => `
  <table ${TABLE} style="background:#f7f7f5;border-radius:10px;margin:0 0 20px 0;">
    <tr><td align="center" style="padding:20px 18px;">${content}</td></tr>
  </table>`;

const note = (content: string) => `
  <p style="margin:0;padding-top:18px;border-top:1px solid #e8e8e5;font-size:12px;line-height:1.7;color:#8a8a8a;text-align:center;">${content}</p>`;

const otpBody = (icon: string, title: string, intro: string, otp: string, minutes: number, footnote: string) =>
  header(icon, title, intro) +
  panel(`
    <div style="font-size:12px;color:#8a8a8a;">Your verification code</div>
    <div style="margin:8px 0;font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#171717;">${esc(otp)}</div>
    <div style="font-size:12px;color:#737373;">Expires in ${minutes} minutes</div>
  `) +
  note(footnote);

/* ---------- Emails ---------- */
export async function sendRegistrationOtpEmail(to: string, name: string, otp: string) {
  return sendMail({
    to,
    subject: 'Verify your ZAVRENO account',
    html: layout('Verify your email', otpBody(
      '&#9993;',
      'Verify your email',
      `${greet(name)} use the code below to verify your ZAVRENO account.`,
      otp,
      10,
      'If you did not create a ZAVRENO account, you can ignore this email.'
    )),
    text: `Your ZAVRENO account verification code is ${otp}. It expires in 10 minutes.`,
  });
}

export async function sendWelcomeEmail(to: string, name: string) {
  return sendMail({
    to,
    subject: 'Welcome to ZAVRENO',
    html: layout('Welcome to ZAVRENO',
      header('&#9733;', 'Welcome to ZAVRENO', `${greet(name)} your ZAVRENO account has been verified successfully.`) +
      panel(`<div style="font-size:14px;line-height:1.7;color:#404040;">You can now sign in, save your wishlist, and place orders with verified checkout.</div>`)
    ),
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string) {
  return sendMail({
    to,
    subject: 'Reset your ZAVRENO password',
    html: layout('Reset your password',
      header('&#128274;', 'Reset your password', `${greet(name)} we received a request to reset your ZAVRENO password.`) +
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 14px auto;">
        <tr><td style="background:#262626;border-radius:8px;">
          <a href="${esc(resetUrl)}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">Reset your password</a>
        </td></tr>
      </table>
      <p style="margin:0 0 20px 0;font-size:12px;line-height:1.7;color:#737373;text-align:center;">This link expires in 30 minutes and can be used once.<br/>Button not working? Copy this link:<br/><span style="word-break:break-all;">${esc(resetUrl)}</span></p>` +
      note('If you did not request this, you can ignore this email.')
    ),
    text: `Reset your ZAVRENO password: ${resetUrl} (expires in 30 minutes)`,
  });
}

export async function sendPasswordResetConfirmation(to: string, name: string) {
  return sendMail({
    to,
    subject: 'Your ZAVRENO password was changed',
    html: layout('Password changed',
      header('&#10003;', 'Password changed', `${greet(name)} your ZAVRENO password was changed successfully.`) +
      panel(`<div style="font-size:14px;line-height:1.7;color:#404040;">If this was not you, reset your password immediately and contact support.</div>`)
    ),
  });
}

export async function sendCheckoutOtpEmail(to: string, otp: string) {
  return sendMail({
    to,
    subject: 'Verify Your ZAVRENO Order',
    html: layout('Verify your order', otpBody(
      '&#128722;',
      'Verify your order',
      'Use the code below to confirm your ZAVRENO checkout. Your order will be placed automatically after successful verification.',
      otp,
      5,
      'Do not share this code. ZAVRENO will never ask for it by phone or message.'
    )),
    text: `Your ZAVRENO order verification code is ${otp}. It expires in 5 minutes.`,
  });
}

export async function sendOrderConfirmationEmail(to: string, name: string, orderNumber: string, total: string, itemsHtml: string) {
  const cell = (label: string, value: string, align: 'left' | 'right') => `
    <td align="${align}" style="padding:16px 18px;">
      <div style="font-size:12px;color:#8a8a8a;">${label}</div>
      <div style="margin-top:4px;font-size:16px;font-weight:600;color:#262626;">${value}</div>
    </td>`;

  return sendMail({
    to,
    subject: `ZAVRENO Order Confirmation ${orderNumber}`,
    html: layout('Order confirmed',
      header('&#10003;', 'Order confirmed', `${greet(name)} thank you for your order. We have received it successfully.`) +
      `<table ${TABLE} style="background:#f7f7f5;border-radius:10px;margin:0 0 24px 0;">
        <tr>${cell('Order number', esc(orderNumber), 'left')}${cell('Total (COD)', esc(total), 'right')}</tr>
      </table>
      <div style="padding-bottom:10px;border-bottom:1px solid #e8e8e5;font-size:14px;font-weight:600;color:#262626;">Your items</div>
      <div style="padding:12px 0;border-bottom:1px solid #e8e8e5;font-size:14px;color:#404040;">${itemsHtml}</div>
      <table ${TABLE} style="margin:14px 0 24px 0;">
        <tr>
          <td style="font-size:14px;color:#525252;">Total</td>
          <td align="right" style="font-size:18px;font-weight:700;color:#262626;">${esc(total)}</td>
        </tr>
      </table>` +
      note('Payment method: Cash on Delivery. We will contact you if needed before dispatch.')
    ),
    text: `Your ZAVRENO order ${orderNumber} was placed. Total: ${total} (COD).`,
  });
}

export async function sendOrderStatusEmail(to: string, name: string, orderNumber: string, statusLabel: string) {
  return sendMail({
    to,
    subject: `ZAVRENO Order Update ${orderNumber}`,
    html: layout('Order status update',
      header('&#128230;', 'Order status update', `${greet(name)} there is an update on your order <strong>${esc(orderNumber)}</strong>.`) +
      panel(`
        <div style="font-size:12px;color:#8a8a8a;">Current status</div>
        <div style="margin-top:6px;font-size:20px;font-weight:700;color:#262626;">${esc(statusLabel)}</div>
      `) +
      note('You can track your order from the ZAVRENO Track Order page using your order number and phone number.')
    ),
  });
}