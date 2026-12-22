import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from '../utils/http.js';

const EMAIL_LOGO_PATH = path.resolve(process.cwd(), 'assets', 'zavreno-email-logo.jpg');

let transporter: Transporter | null = null;

export function isMailConfigured() {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transporter;
}

export async function sendMail(opts: { to: string; subject: string; html: string; text?: string }) {
  const t = getTransporter();
  if (!t) {
    throw new AppError(503, 'Email service is temporarily unavailable.', 'EMAIL_NOT_CONFIGURED');
  }
  try {
    const attachments =
      opts.html.includes('cid:zavreno-email-logo') && fs.existsSync(EMAIL_LOGO_PATH)
        ? [{ filename: 'zavreno-logo.jpg', path: EMAIL_LOGO_PATH, cid: 'zavreno-email-logo' }]
        : undefined;
    const info = await t.sendMail({
      from: env.EMAIL_FROM,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      ...(attachments ? { attachments } : {}),
    });
    const accepted = Array.isArray(info.accepted) ? info.accepted : [];
    if (!accepted.length) {
      throw new AppError(502, 'Email was not accepted by SMTP provider.', 'EMAIL_REJECTED');
    }
    return info;
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error('[mail] delivery failed', err?.message || err);
    throw new AppError(502, 'Email delivery failed. Please try again later.', 'EMAIL_DELIVERY_FAILED');
  }
}
