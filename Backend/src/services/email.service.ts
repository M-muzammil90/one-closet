import { sendMail } from '../config/mailer.js';
import { env } from '../config/env.js';
import { layout } from '../templates/email.js';

/* ---------- Design helpers (email safe: inline styles + tables) ---------- */
const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

const esc = (v: string) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const greet = (name: string) => `Hi ${esc(name || 'there')},`;
const brand = () => env.EMAIL_FROM_NAME;

export type OrderEmailData = {
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  shippingAddress: { line1: string; line2?: string; city: string; state?: string; postalCode?: string; country?: string };
  items: Array<{ title: string; color?: string; size?: string; quantity: number; unitPrice: number; lineTotal: number }>;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  courierName?: string;
  trackingNumber?: string;
  createdAt?: Date | string;
};

function money(value: number) {
  const amount = Number(value);
  const formatted = Number.isFinite(amount)
    ? new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
    : '0.00';
  return `PKR ${formatted}`;
}

function orderItemRows(order: OrderEmailData) {
  return order.items.map((item) => {
    const variant = [item.color, item.size].filter((part): part is string => Boolean(part)).map(esc).join(' / ');
    const detail = variant ? ` &middot; ${variant}` : '';
    return `<tr><td style="padding:13px 0;border-bottom:1px solid #E8E3DC;font-size:13px;line-height:1.5;color:#171717;"><strong>${esc(item.title)}</strong><br/><span style="color:#77736D;">${item.quantity} &times; ${money(item.unitPrice)}${detail}</span></td><td align="right" valign="middle" style="padding:13px 0;border-bottom:1px solid #E8E3DC;font-size:13px;color:#171717;">${money(item.lineTotal)}</td></tr>`;
  }).join('');
}

function orderTotals(order: OrderEmailData) {
  return `<table ${TABLE} style="margin:15px 0 22px 0;">
    <tr><td style="padding:5px 0;font-size:13px;color:#77736D;">Subtotal</td><td align="right" style="padding:5px 0;font-size:13px;color:#171717;">${money(order.subtotal)}</td></tr>
    <tr><td style="padding:5px 0;font-size:13px;color:#77736D;">Discount</td><td align="right" style="padding:5px 0;font-size:13px;color:#171717;">&#8722;${money(order.discount)}</td></tr>
    <tr><td style="padding:5px 0;font-size:13px;color:#77736D;">Shipping</td><td align="right" style="padding:5px 0;font-size:13px;color:#171717;">${money(order.shippingFee)}</td></tr>
    <tr><td style="padding:12px 0 0;border-top:1px solid #E8E3DC;font-size:15px;font-weight:700;color:#171717;">Total</td><td align="right" style="padding:12px 0 0;border-top:1px solid #E8E3DC;font-size:15px;font-weight:700;color:#171717;">${money(order.total)}</td></tr>
  </table>`;
}

function shippingAddress(order: OrderEmailData) {
  const address = order.shippingAddress;
  return [address.line1, address.line2, address.city, address.state, address.postalCode, address.country].filter((part): part is string => Boolean(part)).map(esc).join('<br/>');
}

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
export async function sendRegistrationOtpEmail(to: string, name: string, otp: string, idempotencyKey?: string) {
  return sendMail({
    to,
    subject: `Verify your ${brand()} account`,
    html: layout('Verify your email', otpBody(
      '&#9993;',
      'Verify your email',
      `${greet(name)} use the code below to verify your ${esc(brand())} account.`,
      otp,
      10,
      `If you did not create a ${brand()} account, you can ignore this email.`
    )),
    text: `Your ${brand()} account verification code is ${otp}. It expires in 10 minutes.`,
    idempotencyKey,
  });
}

export async function sendWelcomeEmail(to: string, name: string) {
  return sendMail({
    to,
    subject: `Welcome to ${brand()}`,
    html: layout(`Welcome to ${brand()}`,
      header('&#9733;', `Welcome to ${esc(brand())}`, `${greet(name)} your ${esc(brand())} account has been verified successfully.`) +
      panel(`<div style="font-size:14px;line-height:1.7;color:#404040;">You can now sign in, save your wishlist, and place orders with verified checkout.</div>`)
    ),
    text: `Welcome to ${brand()}, ${name}. Your account is verified and ready to use.`,
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string, idempotencyKey?: string) {
  return sendMail({
    to,
    subject: `Reset your ${brand()} password`,
    html: layout('Reset your password',
      header('&#128274;', 'Reset your password', `${greet(name)} we received a request to reset your ${esc(brand())} password.`) +
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 14px auto;">
        <tr><td style="background:#262626;border-radius:8px;">
          <a href="${esc(resetUrl)}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">Reset your password</a>
        </td></tr>
      </table>
      <p style="margin:0 0 20px 0;font-size:12px;line-height:1.7;color:#737373;text-align:center;">This link expires in 30 minutes and can be used once.<br/>Button not working? Copy this link:<br/><span style="word-break:break-all;">${esc(resetUrl)}</span></p>` +
      note('If you did not request this, you can ignore this email.')
    ),
    text: `Reset your ${brand()} password: ${resetUrl} (expires in 30 minutes)`,
    idempotencyKey,
  });
}

export async function sendPasswordResetConfirmation(to: string, name: string) {
  return sendMail({
    to,
    subject: `Your ${brand()} password was changed`,
    html: layout('Password changed',
      header('&#10003;', 'Password changed', `${greet(name)} your ${esc(brand())} password was changed successfully.`) +
      panel(`<div style="font-size:14px;line-height:1.7;color:#404040;">If this was not you, reset your password immediately and contact support.</div>`)
    ),
    text: `Hi ${name || 'there'}, your ${brand()} password was changed. If this was not you, contact support immediately.`,
  });
}

export async function sendCheckoutOtpEmail(to: string, otp: string, idempotencyKey?: string) {
  return sendMail({
    to,
    subject: `Verify your ${brand()} order`,
    html: layout('Verify your order', otpBody(
      '&#128722;',
      'Verify your order',
      `Use the code below to confirm your ${brand()} checkout. Your order will be placed automatically after successful verification.`,
      otp,
      5,
      `Do not share this code. ${brand()} will never ask for it by phone or message.`
    )),
    text: `Your ${brand()} order verification code is ${otp}. It expires in 5 minutes. Do not share this code.`,
    idempotencyKey,
  });
}

export async function sendOrderConfirmationEmail(order: OrderEmailData, idempotencyKey?: string) {
  const addressText = [order.shippingAddress.line1, order.shippingAddress.line2, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postalCode, order.shippingAddress.country].filter(Boolean).join(', ');
  const itemsText = order.items.map((item) => `- ${item.title}${item.color || item.size ? ` (${[item.color, item.size].filter(Boolean).join(' / ')})` : ''} x${item.quantity}: ${money(item.lineTotal)}`).join('\n');
  const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
  return sendMail({
    to: order.email,
    subject: `${brand()} order confirmation ${order.orderNumber}`,
    html: layout('Order confirmed',
      header('&#10003;', 'Order confirmed', `${greet(order.customerName)} thank you. Your order has been received.`) +
      `<table ${TABLE} style="margin:0 0 18px 0;background:#F3EFE8;"><tr><td style="padding:14px;font-size:13px;color:#77736D;">Order number<br/><strong style="display:inline-block;padding-top:4px;font-size:16px;color:#171717;">${esc(order.orderNumber)}</strong></td><td align="right" style="padding:14px;font-size:13px;color:#77736D;">${orderDate ? `Order date<br/><strong style="display:inline-block;padding-top:4px;color:#171717;">${esc(orderDate)}</strong>` : `Status<br/><strong style="display:inline-block;padding-top:4px;color:#171717;">${esc(order.orderStatus)}</strong>`}</td></tr></table>
      <h2 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:500;color:#171717;">Your items</h2>
      <table ${TABLE}>${orderItemRows(order)}</table>${orderTotals(order)}
      <table ${TABLE} style="margin:20px 0 0;background:#F3EFE8;"><tr><td style="padding:15px;font-size:13px;line-height:1.7;color:#171717;"><strong>Payment</strong><br/>${esc(order.paymentMethod)} | ${esc(order.paymentStatus)}<br/><br/><strong>Delivery address</strong><br/>${shippingAddress(order)}</td></tr></table>` +
      note('We will send another update when your order status changes.')
    ),
    text: `Hi ${order.customerName || 'there'}, your order ${order.orderNumber} was confirmed${orderDate ? ` on ${orderDate}` : ''}.\n\n${itemsText}\n\nSubtotal: ${money(order.subtotal)}\nDiscount: ${money(order.discount)}\nShipping: ${money(order.shippingFee)}\nTotal: ${money(order.total)}\nPayment: ${order.paymentMethod} (${order.paymentStatus})\nDelivery address: ${addressText}`,
    idempotencyKey,
  });
}

export async function sendOrderStatusEmail(order: OrderEmailData, idempotencyKey?: string) {
  const statusLabel = order.orderStatus.replace(/_/g, ' ');
  const trackingUrl = env.APP_BASE_URL ? `${env.APP_BASE_URL.replace(/\/$/, '')}/track-order` : '';
  const trackingBlock = order.trackingNumber ? `<p style="font-size:13px;line-height:1.7;color:#77736D;">${order.courierName ? `${esc(order.courierName)} - ` : ''}Tracking number: <strong style="color:#171717;">${esc(order.trackingNumber)}</strong></p>` : '';
  return sendMail({
    to: order.email,
    subject: `${brand()} order update ${order.orderNumber}`,
    html: layout('Order status update',
      header('&#128230;', 'Order status update', `${greet(order.customerName)} there is an update on your order <strong>${esc(order.orderNumber)}</strong>.`) +
      panel(`
        <div style="font-size:12px;color:#8a8a8a;">Current status</div>
        <div style="margin-top:6px;font-size:20px;font-weight:700;color:#262626;">${esc(statusLabel)}</div>
      `) +
      trackingBlock + (trackingUrl ? `<p style="margin:0 0 20px;text-align:center;"><a href="${esc(trackingUrl)}" style="display:inline-block;padding:13px 24px;background:#171717;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;">Track your order</a></p>` : '') +
      note('For help with this order, reply to this email or contact customer support.')
    ),
    text: `Hi ${order.customerName || 'there'}, order ${order.orderNumber} status: ${statusLabel}.${order.trackingNumber ? ` Tracking: ${order.trackingNumber}${order.courierName ? ` via ${order.courierName}` : ''}.` : ''}${trackingUrl ? ` Track it at ${trackingUrl}.` : ''}`,
    idempotencyKey,
  });
}

export async function sendAdminNewOrderEmail(to: string, order: OrderEmailData, idempotencyKey?: string) {
  const lines = order.items.map((item) => `${item.title} x ${item.quantity} - ${money(item.lineTotal)}`).join('\n');
  return sendMail({
    to,
    subject: `New ${brand()} order ${order.orderNumber}`,
    html: layout('New order received', header('&#128722;', 'New order received', `Order <strong>${esc(order.orderNumber)}</strong> has been placed.`) + `<table ${TABLE}><tr><td style="padding:10px 0;font-size:13px;line-height:1.8;color:#171717;"><strong>Customer</strong>: ${esc(order.customerName)}<br/><strong>Email</strong>: ${esc(order.email)}<br/><strong>Phone</strong>: ${esc(order.phone)}<br/><strong>Total</strong>: ${money(order.total)}<br/><strong>Payment</strong>: ${esc(order.paymentMethod)} / ${esc(order.paymentStatus)}<br/><strong>Items</strong><br/>${orderItemRows(order)}</td></tr></table>`),
    text: `New order ${order.orderNumber}\nCustomer: ${order.customerName}\nEmail: ${order.email}\nPhone: ${order.phone}\nTotal: ${money(order.total)}\nPayment: ${order.paymentMethod}/${order.paymentStatus}\n${lines}`,
    idempotencyKey,
  });
}
