import { sendMail } from '../config/mailer.js';
import {
  brandName,
  ctaButton,
  divider,
  escapeHtml,
  eyebrow,
  heading,
  isSafePublicUrl,
  keyFigure,
  keyValueTable,
  layout,
  notice,
  otpPanel,
  panel,
  paragraph,
  plainTextFooter,
  safeUrl,
  storePageUrl,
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
  return storePageUrl('/track-order');
}

/** Raw (unescaped) validated public HTTPS URL for plain-text bodies. */
function plainTextUrl(value: unknown): string {
  return isSafePublicUrl(value);
}

function supportContactHtml() {
  const support = supportEmail();
  return `<p style="margin:18px 0 0 0;font-size:12px;line-height:1.7;color:${COLOR_MUTED};text-align:center;">Need help? <a href="mailto:${esc(support)}" style="color:${COLOR_INK};text-decoration:underline;">${esc(support)}</a></p>`;
}

function adminOrdersUrl() {
  return storePageUrl('/admin/orders');
}

function signInUrl() {
  return storePageUrl('/login');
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
      paragraph(`${greet(name)} use the code below to verify your ${brand()} account.`) +
      otpPanel(otp, minutes) +
      paragraph(`This code expires in ${minutes} minutes.`, { muted: true }) +
      notice('If you did not create an account, you can safely ignore this email. Do not share this code with anyone.'),
      `Your ${brand()} verification code expires in ${minutes} minutes.`
    ),
    text: `Hi ${name || 'there'},\n\nUse the code below to verify your ${brand()} account.\n\nVerification code: ${otp}\nExpires in ${minutes} minutes.\n\nDo not share this code with anyone. If you did not create an account, you can ignore this email.\n\n${plainTextFooter()}`,
    idempotencyKey,
    eventType: 'registration_otp',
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
      paragraph(`Use the code below to confirm your ${brand()} checkout. Your order will be placed automatically after successful verification.`) +
      otpPanel(otp, minutes, 'Your order verification code') +
      paragraph(`This code expires in ${minutes} minutes.`, { muted: true }) +
      notice(`Do not share this code. ${brand()} will never ask for it by phone or message.`),
      `Your ${brand()} order verification code expires in ${minutes} minutes.`
    ),
    text: `Your ${brand()} order verification code is ${otp}. It expires in ${minutes} minutes. Do not share this code.\n\nYour order will be placed automatically after successful verification.\n\n${plainTextFooter()}`,
    idempotencyKey,
    eventType: 'checkout_otp',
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
    eventType: 'welcome',
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string, idempotencyKey?: string) {
  const resetLink = plainTextUrl(resetUrl);
  return sendMail({
    to,
    subject: `Reset your ${brand()} password`,
    html: layout(
      'Reset your password',
      eyebrow('ZAVRENO · Account security') +
      heading('Reset your password') +
      paragraph(`${greet(name)} we received a request to reset your ${brand()} password.`) +
      paragraph('Select the button below to choose a new password.', { muted: true }) +
      ctaButton(resetLink, 'Reset your password') +
      paragraph('This link expires in 30 minutes and can be used once.', { align: 'center', muted: true }) +
      (resetLink
        ? `<p style="margin:0 0 18px 0;font-size:11px;line-height:1.7;color:${COLOR_MUTED};text-align:center;">Button not working? Copy this link:<br/><span style="word-break:break-all;">${esc(resetLink)}</span></p>`
        : '') +
      notice('If you did not request a password reset, you can ignore this email.'),
      `Reset your ${brand()} password using the secure link in this email.`
    ),
    text: `Hi ${name || 'there'},\n\n${resetLink ? `Reset your ${brand()} password: ${resetLink}` : `Reset your ${brand()} password from the forgot-password page on our official website.`}\n\nThis link expires in 30 minutes and can be used once. If you did not request this, you can ignore this email.\n\n${plainTextFooter()}`,
    idempotencyKey,
    eventType: 'password_reset',
  });
}

export async function sendPasswordResetConfirmation(to: string, name: string) {
  const url = signInUrl();
  return sendMail({
    to,
    subject: `Your ${brand()} password was changed`,
    html: layout(
      'Password changed',
      eyebrow('ZAVRENO · Account security') +
      heading('Password changed') +
      paragraph(`${greet(name)} your ${brand()} password was changed successfully.`) +
      panel(paragraph('If this was not you, reset your password immediately and contact our support team using the address below.')) +
      ctaButton(url, 'Sign in to your account') +
      supportContactHtml() +
      notice('For your security, no password is shown in this message.'),
      `Your ${brand()} password was changed successfully.`
    ),
    text: `Hi ${name || 'there'}, your ${brand()} password was changed. If this was not you, reset your password immediately and contact support at ${supportEmail()}.\n\nSign in: ${url}\n\n${plainTextFooter()}`,
    eventType: 'password_reset_confirmation',
  });
}

export async function sendOrderConfirmationEmail(order: OrderEmailData, idempotencyKey?: string) {
  const addressText = addressLines(order).join(', ');
  const itemsText = order.items.map((item) => `- ${item.title}${variantText(item) ? ` (${variantText(item)})` : ''} x${item.quantity}: ${money(item.lineTotal)}`).join('\n');
  const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
  const isPlaced = order.orderStatus === 'order_placed';
  const headingText = isPlaced ? 'We have received your order' : 'Your order is confirmed';
  const statusText = isPlaced ? 'Order placed (awaiting confirmation)' : 'Confirmed';
  const orderMeta = [
    { label: 'Order status', value: esc(statusText) },
    ...(orderDate ? [{ label: 'Order date', value: esc(orderDate) }] : []),
  ];
  const leadText = isPlaced
    ? `${greet(order.customerName)} thank you for shopping with ${brand()}. We have received your order and will notify you once it is confirmed.`
    : `${greet(order.customerName)} thank you for shopping with ${brand()}. Your order has been confirmed.`;

  return sendMail({
    to: order.email,
    subject: isPlaced ? `${brand()} order received ${order.orderNumber}` : `${brand()} order confirmation ${order.orderNumber}`,
    html: layout(
      headingText,
      eyebrow('ZAVRENO · Order confirmation') +
      heading(headingText) +
      paragraph(leadText) +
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
      supportContactHtml() +
      notice('We will send another update when your order status changes.'),
      `${brand()} ${isPlaced ? 'order received' : 'order confirmation'} ${order.orderNumber}.`
    ),
    text: `Hi ${order.customerName || 'there'},\n\nThank you for shopping with ${brand()}. ${isPlaced ? `We have received your order ${order.orderNumber}${orderDate ? ` on ${orderDate}` : ''}; it is awaiting confirmation.` : `Your order ${order.orderNumber} is confirmed${orderDate ? ` as of ${orderDate}` : ''}.`}\n\nItems:\n${itemsText}\n\nSubtotal: ${money(order.subtotal)}\n${Number(order.discount) > 0 ? `Discount: ${money(order.discount)}\n` : ''}Shipping: ${money(order.shippingFee)}\nTotal: ${money(order.total)}\nPayment: ${order.paymentMethod} (${order.paymentStatus})\nDelivery address: ${addressText}${order.trackingNumber ? `\nCourier: ${order.courierName || 'Courier'}\nTracking number: ${order.trackingNumber}\nTrack your order: ${trackingUrl()}` : ''}\n\nWe will send another update when your order status changes.\n\n${plainTextFooter()}`,
    idempotencyKey,
    eventType: 'order_confirmation',
  });
}

type OrderStatusCopy = {
  subject: string;
  heading: string;
  lead: string;
  guidance: string;
  showTrackingCta: boolean;
};

function orderStatusCopy(order: OrderEmailData): OrderStatusCopy {
  const num = order.orderNumber;
  const isCodPending = String(order.paymentMethod || '').toLowerCase() === 'cod' && order.paymentStatus !== 'paid';
  switch (order.orderStatus) {
    case 'order_placed':
      return {
        subject: `${brand()} order received ${num}`,
        heading: 'Order received',
        lead: `We have received your order ${num}. Our team will review and confirm it shortly.`,
        guidance: 'We will email you once your order is confirmed and again when it is on its way.',
        showTrackingCta: true,
      };
    case 'confirmed':
      return {
        subject: `Your ${brand()} order ${num} is confirmed`,
        heading: 'Your order is confirmed',
        lead: `Your order ${num} has been confirmed and is now being prepared.`,
        guidance: 'We will send another update as soon as your parcel is dispatched.',
        showTrackingCta: true,
      };
    case 'processing':
      return {
        subject: `Your ${brand()} order ${num} is being prepared`,
        heading: 'Your order is being prepared',
        lead: `Our team is preparing your order ${num} for shipment.`,
        guidance: 'We will share courier tracking details as soon as your parcel is dispatched.',
        showTrackingCta: true,
      };
    case 'packed':
      return {
        subject: `Your ${brand()} order ${num} is packed`,
        heading: 'Your order is packed',
        lead: `Your order ${num} has been packed and is ready for courier pickup.`,
        guidance: 'We will send your courier details once your parcel is dispatched.',
        showTrackingCta: true,
      };
    case 'shipped':
      return {
        subject: `Your ${brand()} order ${num} has shipped`,
        heading: 'Your order has shipped',
        lead: `Your order ${num} has been dispatched with our delivery partner.`,
        guidance: order.trackingNumber ? 'Use the shipment details below to follow your delivery.' : 'Courier tracking details will be updated shortly.',
        showTrackingCta: true,
      };
    case 'out_for_delivery':
      return {
        subject: `Your ${brand()} order ${num} is out for delivery`,
        heading: 'Your order is out for delivery',
        lead: `Your order ${num} is out for delivery. Please keep your phone reachable for the courier.`,
        guidance: isCodPending ? 'Since your order is cash on delivery, please keep the total amount ready for the courier.' : 'If you need to reach our team about this delivery, contact support below.',
        showTrackingCta: true,
      };
    case 'delivered':
      return {
        subject: `Your ${brand()} order ${num} was delivered`,
        heading: 'Your order has been delivered',
        lead: `Your order ${num} has been marked as delivered.`,
        guidance: 'Thank you for shopping with ZAVRENO. If anything is not right with your order, please contact our support team.',
        showTrackingCta: false,
      };
    case 'cancelled':
      return {
        subject: `Your ${brand()} order ${num} was cancelled`,
        heading: 'Your order has been cancelled',
        lead: `Your order ${num} has been cancelled and will not be dispatched.`,
        guidance: 'If you did not request this cancellation or have already made a payment for this order, please contact our support team for assistance.',
        showTrackingCta: false,
      };
    case 'rejected':
      // Defensive copy: the current Order state machine has no "rejected" status
      // (admins cancel orders), but support the status if a legacy record has it.
      return {
        subject: `Update on your ${brand()} order ${num}`,
        heading: 'Order could not be processed',
        lead: `We were unable to process your order ${num}.`,
        guidance: 'If you believe this decision was made in error or need help placing a new order, please contact our support team.',
        showTrackingCta: false,
      };
    default:
      return {
        subject: `${brand()} order update ${num}`,
        heading: 'Order status update',
        lead: `There is an update on your order ${num}.`,
        guidance: 'If you have any questions about this status, please contact our support team.',
        showTrackingCta: true,
      };
  }
}

export async function sendOrderStatusEmail(order: OrderEmailData, idempotencyKey?: string) {
  const statusLabel = String(order.orderStatus || '').replace(/_/g, ' ');
  const url = trackingUrl();
  const copy = orderStatusCopy(order);
  const trackingRows: Array<{ label: string; value: string }> = [
    { label: 'Order number', value: esc(order.orderNumber) },
    { label: 'Current status', value: esc(statusLabel) },
  ];
  if (order.trackingNumber && copy.showTrackingCta) {
    if (order.courierName) trackingRows.push({ label: 'Courier', value: esc(order.courierName) });
    trackingRows.push({ label: 'Tracking number', value: esc(order.trackingNumber) });
  }
  const trackingText = order.trackingNumber && copy.showTrackingCta
    ? `\nCourier: ${order.courierName || 'Courier'}\nTracking number: ${order.trackingNumber}\n`
    : '';
  const trackLinkText = copy.showTrackingCta ? `\nTrack your order: ${url}` : '';

  return sendMail({
    to: order.email,
    subject: copy.subject,
    html: layout(
      copy.heading,
      eyebrow('ZAVRENO · Order update') +
      heading(copy.heading) +
      paragraph(`${greet(order.customerName)} ${copy.lead}`) +
      keyFigure('Current status', statusLabel) +
      panel(keyValueTable(trackingRows)) +
      paragraph(copy.guidance, { muted: true }) +
      (copy.showTrackingCta ? ctaButton(url, 'Track your order') : '') +
      supportContactHtml(),
      `Order ${order.orderNumber}: ${statusLabel}.`
    ),
    text: `Hi ${order.customerName || 'there'},\n\n${copy.lead}\n\nOrder number: ${order.orderNumber}\nCurrent status: ${statusLabel}${trackingText}${trackLinkText}\n${copy.guidance}\n\n${plainTextFooter()}`,
    idempotencyKey,
    eventType: 'order_status',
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
    eventType: 'payment_confirmation',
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
    eventType: 'admin_new_order',
  });
}

export async function sendContactSupportEmail(input: {
  name: string;
  email: string;
  subject?: string;
  message: string;
  messageId?: string;
}) {
  const to = supportEmail();
  const safeSubject = String(input.subject || '').trim() || 'Customer Support Inquiry';
  return sendMail({
    to,
    subject: `[${brand()} Support] ${safeSubject.slice(0, 120)}`,
    html: layout(
      'New support message',
      eyebrow('ZAVRENO · Contact form') +
      heading('New customer inquiry') +
      panel(keyValueTable([
        { label: 'Name', value: esc(input.name) },
        { label: 'Email', value: esc(input.email) },
        { label: 'Subject', value: esc(safeSubject) },
      ])) +
      subheading('Message') +
      panel(paragraph(input.message)),
      `New support inquiry from ${input.name}.`
    ),
    text: `New customer inquiry\nName: ${input.name}\nEmail: ${input.email}\nSubject: ${safeSubject}\n\n${input.message}\n\n${plainTextFooter()}`,
    idempotencyKey: input.messageId ? `contact:${input.messageId}` : undefined,
    eventType: 'contact_support',
  });
}
