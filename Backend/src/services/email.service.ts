import { sendMail } from '../config/mailer.js';
import { env } from '../config/env.js';
import {
  brandName,
  ctaButton,
  divider,
  escapeHtml,
  eyebrow,
  heading,
  keyFigure,
  keyValueTable,
  layout,
  notice,
  otpPanel,
  panel,
  paragraph,
  plainTextFooter,
  safeUrl,
  storeBaseUrl,
  subheading,
  supportEmail,
} from '../templates/email.js';

/* ---------- Design helpers (email safe: inline styles + tables) ---------- */
const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const COLOR_INK = '#171717';
const COLOR_BODY = '#3F3F3C';
const COLOR_MUTED = '#77736D';
const COLOR_BORDER = '#ECECE7';

const esc = (v: unknown) => escapeHtml(v);
// Raw text: paragraph() performs HTML escaping so values are never double-escaped.
const greet = (name: string) => `Hi ${name || 'there'},`;
const brand = () => brandName();

export type OrderEmailData = {
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  shippingAddress: { line1: string; line2?: string; city: string; state?: string; postalCode?: string; country?: string };
  items: Array<{ title: string; image?: string; color?: string; size?: string; quantity: number; unitPrice: number; lineTotal: number }>;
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

function trackingUrl() {
  return env.APP_BASE_URL ? `${env.APP_BASE_URL.replace(/\/$/, '')}/track-order` : '';
}

function adminOrdersUrl() {
  return `${storeBaseUrl()}/admin/orders`;
}

function signInUrl() {
  return `${storeBaseUrl()}/login`;
}

function variantText(item: OrderEmailData['items'][number]) {
  return [item.color, item.size].filter(Boolean).join(' / ');
}

function orderItemRows(order: OrderEmailData, withImages = false) {
  return order.items.map((item) => {
    const variant = variantText(item);
    const imageSrc = withImages ? safeUrl(item.image) : '';
    const imageCell = imageSrc
      ? `<td class="mz-product-cell" width="78" valign="top" style="padding:14px 14px 14px 0;width:78px;"><img class="mz-product-img" src="${imageSrc}" alt="${esc(item.title)}" width="64" height="80" border="0" style="display:block;width:64px;height:80px;object-fit:cover;background:#F3F1EC;border:1px solid #E8E8E5;" /></td>`
      : '';
    return `<tr>
      ${imageCell}
      <td class="mz-product-cell" style="padding:14px 0;border-bottom:1px solid ${COLOR_BORDER};font-size:14px;line-height:1.5;color:${COLOR_INK};">
        <span style="font-family:Georgia,'Times New Roman',serif;font-size:15px;color:${COLOR_INK};">${esc(item.title)}</span><br/>
        <span style="font-size:12px;color:${COLOR_MUTED};">${variant ? `${esc(variant)} &middot; ` : ''}${esc(item.quantity)} &times; ${money(item.unitPrice)}</span>
      </td>
      <td align="right" valign="top" style="padding:14px 0;border-bottom:1px solid ${COLOR_BORDER};font-size:14px;font-weight:600;color:${COLOR_INK};white-space:nowrap;">${money(item.lineTotal)}</td>
    </tr>`;
  }).join('');
}

function orderTotals(order: OrderEmailData) {
  const discount = Number(order.discount) || 0;
  const discountRow = discount > 0
    ? `<tr><td style="padding:6px 0;font-size:13px;color:${COLOR_MUTED};">Discount</td><td align="right" style="padding:6px 0;font-size:13px;color:${COLOR_INK};">&#8722;${money(discount)}</td></tr>`
    : '';
  return `<table ${TABLE} style="margin:16px 0 26px 0;">
    <tr><td style="padding:6px 0;font-size:13px;color:${COLOR_MUTED};">Subtotal</td><td align="right" style="padding:6px 0;font-size:13px;color:${COLOR_INK};">${money(order.subtotal)}</td></tr>
    ${discountRow}
    <tr><td style="padding:6px 0;font-size:13px;color:${COLOR_MUTED};">Shipping</td><td align="right" style="padding:6px 0;font-size:13px;color:${COLOR_INK};">${money(order.shippingFee)}</td></tr>
    <tr><td style="padding:14px 0 0;border-top:1px solid ${COLOR_INK};font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:600;color:${COLOR_INK};">Total</td><td align="right" style="padding:14px 0 0;border-top:1px solid ${COLOR_INK};font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:600;color:${COLOR_INK};">${money(order.total)}</td></tr>
  </table>`;
}

function addressLines(order: OrderEmailData) {
  const address = order.shippingAddress;
  return [address.line1, address.line2, address.city, address.state, address.postalCode, address.country]
    .filter((part): part is string => Boolean(part));
}

function shippingAddressHtml(order: OrderEmailData) {
  return addressLines(order).map(esc).join('<br/>');
}

function trackingPanel(order: OrderEmailData) {
  const url = trackingUrl();
  if (!url || !order.trackingNumber) return '';
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Tracking number', value: esc(order.trackingNumber) },
  ];
  if (order.courierName) rows.unshift({ label: 'Courier', value: esc(order.courierName) });
  return panel(
    eyebrow('Shipment tracking') +
    keyValueTable(rows) +
    ctaButton(url, 'Track your order')
  );
}

/* ---------- Emails ---------- */
export async function sendRegistrationOtpEmail(to: string, name: string, otp: string, idempotencyKey?: string) {
  const minutes = 10;
  return sendMail({
    to,
    subject: `Verify your ${brand()} account`,
    html: layout(
      'Verify your email',
      eyebrow('ZAVRENO · Email verification') +
      heading('Verify your email') +
      paragraph(`${greet(name)} use the code below to verify your ${esc(brand())} account.`) +
      otpPanel(otp, minutes) +
      paragraph(`This code expires in ${minutes} minutes.`, { muted: true }) +
      notice('If you did not create an account, you can safely ignore this email. Do not share this code with anyone.'),
      `Your ${brand()} verification code expires in ${minutes} minutes.`
    ),
    text: `Hi ${name || 'there'},\n\nUse the code below to verify your ${brand()} account.\n\nVerification code: ${otp}\nExpires in ${minutes} minutes.\n\nDo not share this code with anyone. If you did not create an account, you can ignore this email.\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}

export async function sendCheckoutOtpEmail(to: string, otp: string, idempotencyKey?: string) {
  const minutes = 5;
  return sendMail({
    to,
    subject: `Verify your ${brand()} order`,
    html: layout(
      'Verify your order',
      eyebrow('ZAVRENO · Checkout verification') +
      heading('Verify your order') +
      paragraph(`Use the code below to confirm your ${esc(brand())} checkout. Your order will be placed automatically after successful verification.`) +
      otpPanel(otp, minutes, 'Your order verification code') +
      paragraph(`This code expires in ${minutes} minutes.`, { muted: true }) +
      notice(`Do not share this code. ${brand()} will never ask for it by phone or message.`),
      `Your ${brand()} order verification code expires in ${minutes} minutes.`
    ),
    text: `Your ${brand()} order verification code is ${otp}. It expires in ${minutes} minutes. Do not share this code.\n\nYour order will be placed automatically after successful verification.\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}

export async function sendWelcomeEmail(to: string, name: string) {
  const url = signInUrl();
  return sendMail({
    to,
    subject: `Welcome to ${brand()}`,
    html: layout(
      `Welcome to ${brand()}`,
      eyebrow('ZAVRENO · Verified account') +
      heading(`Welcome to ${esc(brand())}`) +
      paragraph(`${greet(name)} your email has been verified successfully and your account is ready.`) +
      panel(
        paragraph('Sign in to save your wishlist, follow your orders and shop the latest ZAVRENO collection with verified checkout.')
      ) +
      ctaButton(url, 'Sign in to ZAVRENO') +
      notice('You are receiving this message because your email address was verified on ZAVRENO.'),
      `Welcome to ${brand()}. Your email is verified and your account is ready.`
    ),
    text: `Welcome to ${brand()}, ${name || 'there'}. Your email is verified and your account is ready to use.\n\nSign in: ${url}\n\n${plainTextFooter()}`,
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string, idempotencyKey?: string) {
  return sendMail({
    to,
    subject: `Reset your ${brand()} password`,
    html: layout(
      'Reset your password',
      eyebrow('ZAVRENO · Account security') +
      heading('Reset your password') +
      paragraph(`${greet(name)} we received a request to reset your ${esc(brand())} password.`) +
      paragraph('Select the button below to choose a new password.', { muted: true }) +
      ctaButton(resetUrl, 'Reset your password') +
      paragraph('This link expires in 30 minutes and can be used once.', { align: 'center', muted: true }) +
      (safeUrl(resetUrl)
        ? `<p style="margin:0 0 18px 0;font-size:11px;line-height:1.7;color:${COLOR_MUTED};text-align:center;">Button not working? Copy this link:<br/><span style="word-break:break-all;">${esc(resetUrl)}</span></p>`
        : '') +
      notice('If you did not request a password reset, you can ignore this email.'),
      `Reset your ${brand()} password using the secure link in this email.`
    ),
    text: `Hi ${name || 'there'},\n\nReset your ${brand()} password: ${resetUrl}\n\nThis link expires in 30 minutes and can be used once. If you did not request this, you can ignore this email.\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}

export async function sendPasswordResetConfirmation(to: string, name: string) {
  return sendMail({
    to,
    subject: `Your ${brand()} password was changed`,
    html: layout(
      'Password changed',
      eyebrow('ZAVRENO · Account security') +
      heading('Password changed') +
      paragraph(`${greet(name)} your ${esc(brand())} password was changed successfully.`) +
      panel(paragraph('If this was not you, reset your password immediately and contact support.')) +
      ctaButton(signInUrl(), 'Sign in to your account') +
      notice('For your security, no password is shown in this message.'),
      `Your ${brand()} password was changed successfully.`
    ),
    text: `Hi ${name || 'there'}, your ${brand()} password was changed. If this was not you, reset your password immediately and contact support.\n\n${plainTextFooter()}`,
  });
}

export async function sendOrderConfirmationEmail(order: OrderEmailData, idempotencyKey?: string) {
  const addressText = addressLines(order).join(', ');
  const itemsText = order.items.map((item) => `- ${item.title}${variantText(item) ? ` (${variantText(item)})` : ''} x${item.quantity}: ${money(item.lineTotal)}`).join('\n');
  const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
  const orderMeta = orderDate
    ? [{ label: 'Order date', value: esc(orderDate) }]
    : [{ label: 'Status', value: esc(order.orderStatus) }];

  return sendMail({
    to: order.email,
    subject: `${brand()} order confirmation ${order.orderNumber}`,
    html: layout(
      'Order confirmed',
      eyebrow('ZAVRENO · Order confirmation') +
      heading('Your order is confirmed') +
      paragraph(`${greet(order.customerName)} thank you for shopping with ${esc(brand())}. Your order has been received.`) +
      panel(keyValueTable([{ label: 'Order number', value: esc(order.orderNumber) }, ...orderMeta])) +
      subheading('Your items') +
      `<table ${TABLE}>${orderItemRows(order, true)}</table>` +
      orderTotals(order) +
      divider() +
      panel(
        eyebrow('Order details') +
        keyValueTable([
          { label: 'Payment', value: `${esc(order.paymentMethod)} · ${esc(order.paymentStatus)}` },
          { label: 'Delivery address', value: shippingAddressHtml(order) },
        ])
      ) +
      trackingPanel(order) +
      notice('We will send another update when your order status changes.'),
      `${brand()} order confirmation ${order.orderNumber}.`
    ),
    text: `Hi ${order.customerName || 'there'},\n\nThank you for shopping with ${brand()}. Your order ${order.orderNumber} was confirmed${orderDate ? ` on ${orderDate}` : ''}.\n\nItems:\n${itemsText}\n\nSubtotal: ${money(order.subtotal)}\n${Number(order.discount) > 0 ? `Discount: ${money(order.discount)}\n` : ''}Shipping: ${money(order.shippingFee)}\nTotal: ${money(order.total)}\nPayment: ${order.paymentMethod} (${order.paymentStatus})\nDelivery address: ${addressText}${order.trackingNumber ? `\nTracking: ${order.courierName ? `${order.courierName} - ` : ''}${order.trackingNumber}` : ''}${trackingUrl() && order.trackingNumber ? `\nTrack your order: ${trackingUrl()}` : ''}\n\nWe will send another update when your order status changes.\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}

export async function sendOrderStatusEmail(order: OrderEmailData, idempotencyKey?: string) {
  const statusLabel = order.orderStatus.replace(/_/g, ' ');
  const url = trackingUrl();
  const trackingRows: Array<{ label: string; value: string }> = [
    { label: 'Order number', value: esc(order.orderNumber) },
    { label: 'Current status', value: esc(statusLabel) },
  ];
  if (order.trackingNumber) {
    if (order.courierName) trackingRows.push({ label: 'Courier', value: esc(order.courierName) });
    trackingRows.push({ label: 'Tracking number', value: esc(order.trackingNumber) });
  }

  return sendMail({
    to: order.email,
    subject: `${brand()} order update ${order.orderNumber}`,
    html: layout(
      'Order status update',
      eyebrow('ZAVRENO · Order update') +
      heading('Your order status has changed') +
      paragraph(`${greet(order.customerName)} there is an update on your order ${esc(order.orderNumber)}.`) +
      keyFigure('Current status', statusLabel) +
      panel(keyValueTable(trackingRows)) +
      ctaButton(url, 'Track your order') +
      notice('For help with this order, contact customer support.'),
      `Order ${order.orderNumber} status: ${statusLabel}.`
    ),
    text: `Hi ${order.customerName || 'there'},\n\nOrder ${order.orderNumber} status: ${statusLabel}.${order.trackingNumber ? ` Tracking: ${order.trackingNumber}${order.courierName ? ` via ${order.courierName}` : ''}.` : ''}${url ? ` Track it at ${url}.` : ''}\n\nFor help with this order, contact customer support.\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}

export async function sendPaymentConfirmationEmail(order: OrderEmailData, idempotencyKey?: string) {
  return sendMail({
    to: order.email,
    subject: `${brand()} payment received for ${order.orderNumber}`,
    html: layout(
      'Payment received',
      eyebrow('ZAVRENO · Payment confirmation') +
      heading('Payment confirmed') +
      paragraph(`${greet(order.customerName)} payment for order ${esc(order.orderNumber)} has been confirmed.`) +
      keyFigure('Amount confirmed', money(order.total)) +
      panel(keyValueTable([
        { label: 'Order reference', value: esc(order.orderNumber) },
        { label: 'Payment method', value: esc(order.paymentMethod) },
        { label: 'Payment status', value: esc(order.paymentStatus) },
      ])) +
      notice('Thank you for shopping with ZAVRENO.'),
      `Payment received for ${brand()} order ${order.orderNumber}.`
    ),
    text: `Hi ${order.customerName || 'there'}, payment of ${money(order.total)} for order ${order.orderNumber} has been confirmed.\nPayment method: ${order.paymentMethod}\nPayment status: ${order.paymentStatus}\n\nThank you for shopping with ${brand()}.\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}

export async function sendAdminNewOrderEmail(to: string, order: OrderEmailData, idempotencyKey?: string) {
  const lines = order.items.map((item) => `${item.title} x ${item.quantity} - ${money(item.lineTotal)}`).join('\n');
  return sendMail({
    to,
    subject: `New ${brand()} order ${order.orderNumber}`,
    html: layout(
      'New order received',
      eyebrow('ZAVRENO · Admin notification') +
      heading('New order received') +
      paragraph(`Order ${esc(order.orderNumber)} has been placed.`) +
      panel(keyValueTable([
        { label: 'Order number', value: esc(order.orderNumber) },
        { label: 'Customer', value: esc(order.customerName) },
        { label: 'Email', value: esc(order.email) },
        { label: 'Phone', value: esc(order.phone) },
        { label: 'Total', value: money(order.total) },
        { label: 'Payment', value: `${esc(order.paymentMethod)} · ${esc(order.paymentStatus)}` },
        { label: 'Status', value: esc(order.orderStatus) },
      ])) +
      subheading('Order summary') +
      `<table ${TABLE}>${orderItemRows(order, true)}</table>` +
      orderTotals(order) +
      panel(eyebrow('Delivery address') + `<div style="font-size:14px;line-height:1.75;color:${COLOR_BODY};">${shippingAddressHtml(order)}</div>`) +
      ctaButton(adminOrdersUrl(), 'Open admin dashboard'),
      `New ${brand()} order ${order.orderNumber}.`
    ),
    text: `New order ${order.orderNumber}\nCustomer: ${order.customerName}\nEmail: ${order.email}\nPhone: ${order.phone}\nTotal: ${money(order.total)}\nPayment: ${order.paymentMethod}/${order.paymentStatus}\nStatus: ${order.orderStatus}\nDelivery address: ${addressLines(order).join(', ')}\n\nItems:\n${lines}\n\nAdmin dashboard: ${adminOrdersUrl()}\n\n${plainTextFooter()}`,
    idempotencyKey,
  });
}
