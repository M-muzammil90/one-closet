import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from '../utils/http.js';

let transporter: Transporter | null = null;

export function isMailConfigured() {
  const sender = Boolean(env.EMAIL_FROM_ADDRESS || env.EMAIL_FROM.trim());
  const provider = env.EMAIL_PROVIDER === 'resend'
    ? Boolean(env.EMAIL_API_KEY.trim())
    : Boolean(env.SMTP_HOST.trim() && env.SMTP_USER.trim() && env.SMTP_PASS);
  return sender && provider;
}

function senderIdentity() {
  if (env.EMAIL_FROM_ADDRESS) {
    const safeName = env.EMAIL_FROM_NAME.replace(/["\\\r\n]/g, '').trim();
    return { from: `"${safeName}" <${env.EMAIL_FROM_ADDRESS}>`, replyTo: env.EMAIL_REPLY_TO || undefined };
  }
  const legacyAddress = env.EMAIL_FROM.match(/<([^<>\s]+)>/)?.[1];
  if (legacyAddress) {
    const safeName = env.EMAIL_FROM_NAME.replace(/["\\\r\n]/g, '').trim();
    return { from: `"${safeName}" <${legacyAddress}>`, replyTo: env.EMAIL_REPLY_TO || undefined };
  }
  return { from: env.EMAIL_FROM, replyTo: env.EMAIL_REPLY_TO || undefined };
}

export function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    const resend = env.EMAIL_PROVIDER === 'resend';
    const port = resend ? 465 : env.SMTP_PORT;
    transporter = nodemailer.createTransport({
      host: resend ? 'smtp.resend.com' : env.SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      tls: { minVersion: 'TLSv1.2' },
      auth: resend
        ? { user: 'resend', pass: env.EMAIL_API_KEY }
        : { user: env.SMTP_USER, pass: env.SMTP_PASS },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transporter;
}

export async function sendMail(opts: { to: string; subject: string; html: string; text?: string; idempotencyKey?: string }) {
  if (!isMailConfigured()) {
    throw new AppError(503, 'Email service is temporarily unavailable.', 'EMAIL_NOT_CONFIGURED');
  }
  try {
    const message = {
      ...senderIdentity(),
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text || 'This message requires an email client that supports HTML email.',
    };
    if (env.EMAIL_PROVIDER === 'resend') {
      let response: Response;
      try {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.EMAIL_API_KEY}`,
            'Content-Type': 'application/json',
            ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey.slice(0, 256) } : {}),
          },
          body: JSON.stringify({ from: message.from, to: [message.to], subject: message.subject, html: message.html, text: message.text, ...(message.replyTo ? { reply_to: message.replyTo } : {}) }),
          signal: AbortSignal.timeout(15_000),
        });
      } catch {
        throw new AppError(502, 'Email provider request failed temporarily.', 'EMAIL_DELIVERY_RETRYABLE', { retryable: true });
      }
      if (!response.ok) {
        const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        throw new AppError(502, 'Email provider did not accept the message.', retryable ? 'EMAIL_DELIVERY_RETRYABLE' : 'EMAIL_DELIVERY_PERMANENT', { retryable });
      }
      let result: { id?: string };
      try {
        result = await response.json() as { id?: string };
      } catch {
        // The provider may have accepted the message before the response body
        // failed. Retry with the same event idempotency key.
        throw new AppError(502, 'Email provider response was incomplete.', 'EMAIL_DELIVERY_RETRYABLE', { retryable: true });
      }
      return { accepted: true, provider: 'resend', messageId: result.id || '' };
    }

    const t = getTransporter();
    if (!t) throw new AppError(503, 'Email service is temporarily unavailable.', 'EMAIL_NOT_CONFIGURED');
    const info = await t.sendMail(message);
    if (!Array.isArray(info.accepted) || info.accepted.length === 0) {
      throw new AppError(502, 'Email provider did not accept the message.', 'EMAIL_DELIVERY_PERMANENT', { retryable: false });
    }
    return { accepted: true, provider: 'smtp', messageId: info.messageId || '' };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    const code = String(err?.code || '');
    const responseCode = Number(err?.responseCode || 0);
    const retryable = code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ECONNRESET' || code === 'EHOSTUNREACH' || code === 'ENETUNREACH' || code === 'EAI_AGAIN' || responseCode === 421 || responseCode === 450 || responseCode === 451 || responseCode === 452;
    throw new AppError(502, 'Email delivery failed. Please try again later.', retryable ? 'EMAIL_DELIVERY_RETRYABLE' : 'EMAIL_DELIVERY_PERMANENT', { retryable });
  }
}
