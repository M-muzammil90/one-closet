import { sendMail } from '../config/mailer.js';
import { otpEmail, simpleEmail, layout } from '../templates/email.js';

export async function sendRegistrationOtpEmail(to: string, name: string, otp: string) {
  return sendMail({
    to,
    subject: 'Verify your ZEVRANO account',
    html: otpEmail({
      title: 'Verify your email',
      intro: `Hi ${name || 'there'}, use the code below to verify your ZEVRANO account.`,
      otp,
      minutes: 10,
      ctaNote: 'If you did not create a ZEVRANO account, you can ignore this email.',
    }),
    text: `Your ZEVRANO account verification code is ${otp}. It expires in 10 minutes.`,
  });
}

export async function sendWelcomeEmail(to: string, name: string) {
  return sendMail({
    to,
    subject: 'Welcome to ZEVRANO',
    html: simpleEmail('Welcome to ZEVRANO', [
      `Hi ${name || 'there'}, your ZEVRANO account has been verified successfully.`,
      'You can now sign in, save your wishlist, and place orders with verified checkout.',
    ]),
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string) {
  return sendMail({
    to,
    subject: 'Reset your ZEVRANO password',
    html: simpleEmail('Reset your password', [
      `Hi ${name || 'there'}, we received a request to reset your ZEVRANO password.`,
      `<a href="${resetUrl}" style="color:#171717;font-weight:600;">Reset your password</a><br/><span style="color:#666;font-size:12px;">This link expires in 30 minutes and can be used once.</span>`,
      'If you did not request this, you can ignore this email.',
    ]),
    text: `Reset your ZEVRANO password: ${resetUrl} (expires in 30 minutes)`,
  });
}

export async function sendPasswordResetConfirmation(to: string, name: string) {
  return sendMail({
    to,
    subject: 'Your ZEVRANO password was changed',
    html: simpleEmail('Password changed', [
      `Hi ${name || 'there'}, your ZEVRANO password was changed successfully.`,
      'If this was not you, reset your password immediately and contact support.',
    ]),
  });
}

export async function sendCheckoutOtpEmail(to: string, otp: string) {
  return sendMail({
    to,
    subject: 'Verify Your ZEVRANO Order',
    html: otpEmail({
      title: 'Verify your order',
      intro: 'Use the code below to confirm your ZEVRANO checkout. Your order will be placed automatically after successful verification.',
      otp,
      minutes: 5,
      ctaNote: 'Do not share this code. ZEVRANO will never ask for it by phone or message.',
    }),
    text: `Your ZEVRANO order verification code is ${otp}. It expires in 5 minutes.`,
  });
}

export async function sendOrderConfirmationEmail(to: string, name: string, orderNumber: string, total: string, itemsHtml: string) {
  return sendMail({
    to,
    subject: `ZEVRANO Order Confirmation ${orderNumber}`,
    html: layout('Order confirmed', `
      <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#171717;">Order confirmed</h1>
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.7;color:#444;">Hi ${name || 'there'}, thank you for your order. We have received it successfully.</p>
      <div style="padding:14px 16px;background:#f5f5f2;border:1px solid #e8e8e5;margin:0 0 16px 0;">
        <div style="font-size:11px;color:#666;text-transform:uppercase;letter-spacing:.1em;">Order number</div>
        <div style="font-size:18px;font-weight:700;margin-top:4px;">${orderNumber}</div>
        <div style="font-size:13px;color:#444;margin-top:8px;">Total (COD): <strong>${total}</strong></div>
      </div>
      <div style="font-size:12px;color:#666;text-transform:uppercase;letter-spacing:.1em;margin-bottom:8px;">Items</div>
      ${itemsHtml}
      <p style="margin:16px 0 0 0;font-size:13px;color:#666;line-height:1.7;">Payment method: Cash on Delivery. We will contact you if needed before dispatch.</p>
    `),
    text: `Your ZEVRANO order ${orderNumber} was placed. Total: ${total} (COD).`,
  });
}

export async function sendOrderStatusEmail(to: string, name: string, orderNumber: string, statusLabel: string) {
  return sendMail({
    to,
    subject: `ZEVRANO Order Update ${orderNumber}`,
    html: simpleEmail('Order status update', [
      `Hi ${name || 'there'}, your order <strong>${orderNumber}</strong> status is now: <strong>${statusLabel}</strong>.`,
      'You can track your order from the ZEVRANO Track Order page using your order number and phone number.',
    ]),
  });
}
