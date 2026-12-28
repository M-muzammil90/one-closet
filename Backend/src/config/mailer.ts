import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { env } from './env.js';
import { AppError } from '../utils/http.js';

let transporter: Transporter | null = null;
let verifyInFlight: Promise<boolean> | null = null;
let verifyCache: { ok: boolean; expiresAt: number } | null = null;

const DEFAULT_SMTP_HOST = 'smtp.resend.com';
// Bounded in-call retries only cover failures where the SMTP server provably did
// not accept the message (4xx refusals and pre-acceptance connection failures).
// Deferred minute-scale retries for other temporary failures belong to the outbox.
const MAX_IN_CALL_ATTEMPTS = 3;
const RETRY_BACKOFF_BASE_MS = 300;
const SMTP_CALL_BUDGET_MS = 24_000;
const MIN_NEXT_ATTEMPT_BUDGET_MS = 3_000;

const VERIFY_OK_TTL_MS = 5 * 60_000;
const VERIFY_FAIL_TTL_MS = 30_000;

const PRECONNECT_TIMEOUT_TYPES = new Set(['CONNECT_TIMEOUT', 'GREETING_TIMEOUT', 'UPGRADE_TIMEOUT']);
const PRECONNECT_ERROR_CODES = new Set(['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'EAI_AGAIN', 'ENOTFOUND', 'EDNS']);
// Explicit SMTP verbs that only run before MAIL FROM/DATA. Note: Nodemailer labels
// generic socket drops and socket timeouts as command 'CONN' regardless of the
// real session stage, so 'CONN' is intentionally NOT treated as pre-envelope.
const PRE_ENVELOPE_COMMANDS = new Set(['EHLO', 'HELO', 'LHLO', 'STARTTLS']);

const EMAIL_ADDRESS_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export type SendMailOptions = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  idempotencyKey?: string;
  eventType?: string;
};

type ErrorClassification = {
  retryInCall: boolean;
  retryableOutbox: boolean;
  category: string;
  smtpCode: string | null;
  responseCode: number | null;
};

function smtpHost() {
  return env.SMTP_HOST.trim() || DEFAULT_SMTP_HOST;
}

function isEmailShape(value: string) {
  return value.length > 0 && value.length <= 254 && EMAIL_ADDRESS_RE.test(value);
}

function resolvedSmtpFromAddress(): string {
  const explicit = env.EMAIL_FROM_ADDRESS.trim().toLowerCase();
  if (isEmailShape(explicit)) return explicit;
  const fromMatch = env.EMAIL_FROM.match(/<([^<>\s]+)>/)?.[1]?.trim().toLowerCase() || '';
  if (isEmailShape(fromMatch)) return fromMatch;
  const rawFrom = env.EMAIL_FROM.trim().toLowerCase();
  if (isEmailShape(rawFrom)) return rawFrom;
  const user = env.SMTP_USER.trim().toLowerCase();
  return isEmailShape(user) ? user : '';
}

export function isMailConfigured() {
  if (env.EMAIL_PROVIDER === 'resend') {
    const sender = Boolean(env.EMAIL_FROM_ADDRESS || env.EMAIL_FROM.trim());
    return sender && Boolean(env.EMAIL_API_KEY.trim());
  }
  const host = smtpHost().toLowerCase();
  const user = env.SMTP_USER.trim();
  const pass = env.SMTP_PASS.trim();
  if (!host || !user || !pass) return false;
  const fromAddr = resolvedSmtpFromAddress();
  if (!fromAddr) return false;
  if (env.NODE_ENV === 'production' && fromAddr === 'onboarding@resend.dev') return false;
  if (host === 'smtp.resend.com') return user === 'resend';
  return user === 'resend' || isEmailShape(user);
}

function sanitizeDisplayName(value: string, fallback: string) {
  const cleaned = String(value || '')
    .replace(/[\u0000-\u001F\u007F<>"\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

/** Legacy/Resend sender identity retained for opt-in Resend compatibility. */
function legacySenderIdentity() {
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

/** SMTP sender identity: uses verified EMAIL_FROM_ADDRESS (separate from SMTP_USER=resend). */
function smtpSenderIdentity() {
  const address = resolvedSmtpFromAddress();
  const displayName = sanitizeDisplayName(env.EMAIL_FROM_NAME, 'ZAVRÉNO Support');
  const replyTo = env.EMAIL_REPLY_TO.trim() || env.SUPPORT_EMAIL.trim() || address;
  return { from: `"${displayName}" <${address}>`, replyTo, address };
}

function senderIdentity() {
  return env.EMAIL_PROVIDER === 'resend' ? legacySenderIdentity() : smtpSenderIdentity();
}

export function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    const isResendSmtp = env.EMAIL_PROVIDER === 'resend';
    const host = isResendSmtp ? 'smtp.resend.com' : smtpHost();
    const port = isResendSmtp ? 465 : env.SMTP_PORT;
    // Port 465 is implicit TLS by definition; other ports honor SMTP_SECURE, and
    // whenever implicit TLS is off we require STARTTLS before any credentials.
    const secure = port === 465 ? true : env.SMTP_SECURE;
    const rawPass = isResendSmtp ? env.EMAIL_API_KEY : env.SMTP_PASS;
    const pass = !isResendSmtp && /(^|\.)gmail\.com$/i.test(host)
      ? rawPass.replace(/\s+/g, '') // Google App Passwords are often pasted with spaces
      : rawPass;
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure,
      pool: false,
      tls: { minVersion: 'TLSv1.2' },
      auth: isResendSmtp
        ? { user: 'resend', pass: env.EMAIL_API_KEY }
        : { user: env.SMTP_USER.trim(), pass },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 12_000,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
    });
  }
  return transporter;
}

function isValidSingleRecipient(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  // Reject CR/LF/NUL on the raw value before trimming so a trailing newline can
  // never be silently stripped and accepted.
  if (/[\r\n\0]/.test(value)) return false;
  const email = value.trim();
  if (!email || email.length > 254 || /[\s,;<>"\\()[\]]/.test(email)) return false;
  const at = email.indexOf('@');
  if (at <= 0 || at !== email.lastIndexOf('@')) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64 || domain.length > 253) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..') || domain.includes('..')) return false;
  return EMAIL_ADDRESS_RE.test(email);
}

function isValidSubject(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 200 && !/[\u0000-\u001F\u007F]/.test(value);
}

/** Privacy-safe masked address (also strips characters that could forge log lines). */
function maskEmail(address: unknown): string {
  const clean = String(address ?? '').replace(/[^A-Za-z0-9@._+-]/g, '');
  const at = clean.lastIndexOf('@');
  if (at <= 0 || at === clean.length - 1) return '***';
  const domain = clean.slice(at + 1).slice(0, 100).toLowerCase();
  return `${clean.slice(0, at).charAt(0)}***@${domain}`;
}

function sanitizeMessageId(value: unknown, fallback: string | null = null): string | null {
  const candidate = String(value ?? '').trim();
  return /^[A-Za-z0-9<>@._-]{1,200}$/.test(candidate) ? candidate : fallback;
}

function deriveEventType(opts: SendMailOptions): string {
  if (opts.eventType && /^[a-zA-Z0-9_.:-]{1,64}$/.test(opts.eventType)) return opts.eventType;
  const key = String(opts.idempotencyKey || '');
  if (key.startsWith('register:')) return 'registration_otp';
  if (key.startsWith('checkout:')) return 'checkout_otp';
  if (key.startsWith('password-reset:')) return 'password_reset';
  if (key.endsWith(':customer_confirmation')) return 'order_confirmation';
  if (key.endsWith(':admin_new_order')) return 'admin_new_order';
  if (key.includes(':status:')) return 'order_status';
  if (key.endsWith(':payment-confirmed')) return 'payment_confirmation';
  return 'transactional';
}

function buildMessageId(idempotencyKey: string | undefined, fromAddress: string): string {
  const domain = fromAddress.split('@')[1]?.toLowerCase().replace(/[^a-z0-9.-]/g, '') || 'localhost';
  const hex = idempotencyKey
    ? crypto.createHash('sha256').update(`zavreno-mail:v1:${idempotencyKey.slice(0, 256)}`).digest('hex').slice(0, 32)
    : crypto.randomUUID().replace(/-/g, '');
  const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  return `<${uuid}@${domain}>`;
}

function extractResponseCode(err: any): number | null {
  const direct = Number(err?.responseCode);
  if (Number.isInteger(direct) && direct >= 100 && direct <= 599) return direct;
  const match = /^([1-5]\d{2})(?:\s|-)/.exec(String(err?.response ?? ''));
  return match ? Number(match[1]) : null;
}

function statusFromResponseText(response: unknown): number | null {
  const match = /^([1-5]\d{2})(?:\s|-)/.exec(String(response ?? '').trim());
  return match ? Number(match[1]) : null;
}

function classifySmtpError(err: any): ErrorClassification {
  const rawCode = String(err?.code || '');
  const smtpCode = /^E[A-Z0-9_]{1,24}$/.test(rawCode) ? rawCode : null;
  const code = rawCode;
  const originalCode = String(err?.originalCode || '');
  const responseCode = extractResponseCode(err);
  const timeoutType = String(err?.timeoutType || '');
  const command = String(err?.command || '').toUpperCase();

  const result = (category: string, retryInCall: boolean, retryableOutbox: boolean): ErrorClassification => ({
    category,
    retryInCall,
    retryableOutbox,
    smtpCode,
    responseCode,
  });

  // Explicit SMTP server replies are authoritative on whether the message was accepted.
  // 4yz = transient negative completion (RFC 5321): server refused before queueing it.
  if (responseCode !== null && responseCode >= 400 && responseCode < 500) {
    return result('smtp_4xx', true, true);
  }
  if (responseCode === 503) {
    // Bad sequence of commands: session state error on a new connection, not a refusal
    // of the message content (matches Nodemailer's isPermanentResponseCode(503) === false).
    return result('smtp_session_state', true, true);
  }
  if (responseCode !== null && responseCode >= 500 && responseCode < 600) {
    return result(code === 'EAUTH' || code === 'ENOAUTH' || code === 'EOAUTH2' ? 'auth_failed' : 'smtp_5xx', false, false);
  }

  if (code === 'EAUTH' || code === 'ENOAUTH' || code === 'EOAUTH2' || code === 'ECONFIG') {
    return result('auth_failed', false, false);
  }
  if (code === 'EENVELOPE') return result('envelope_rejected', false, false);
  if (code === 'EMESSAGE' || code === 'ESTREAM' || code === 'EFILEACCESS' || code === 'EURLACCESS' || code === 'EFETCH' || code === 'EMAXRECIPIENTS') {
    return result('message_rejected', false, false);
  }
  if (code === 'ETLS' || code === 'EREQUIRETLS') return result('tls_error', false, false);
  if (code === 'EPROTOCOL') {
    // Greeting/EHLO protocol failure without a 5xx reply happens before envelope submission.
    if (PRE_ENVELOPE_COMMANDS.has(command) || command === 'CONN') return result('connect_failed', true, true);
    return result('protocol_error', false, false);
  }
  // Budget AbortSignal can fire while awaiting the final 250 after DATA.
  if (code === 'EABORT' || err?.name === 'AbortError') return result('timeout_budget', false, true);

  if (code === 'ETIMEDOUT') {
    if (PRECONNECT_TIMEOUT_TYPES.has(timeoutType)) return result('connect_timeout', true, true);
    // SOCKET_TIMEOUT (or unknown) can fire while awaiting the final 250 after DATA.
    return result('ambiguous_timeout', false, true);
  }
  // TCP connect refused / DNS / network unreachable never established a session,
  // even if Nodemailer wrapped the error with code ESOCKET/ECONNECTION.
  if (PRECONNECT_ERROR_CODES.has(code) || PRECONNECT_ERROR_CODES.has(originalCode)) {
    return result('connect_failed', true, true);
  }
  if (code === 'ECONNECTION' || code === 'ECONNRESET' || code === 'ESOCKET' || code === 'EPIPE') {
    if (PRE_ENVELOPE_COMMANDS.has(command) || command.startsWith('AUTH')) {
      return result('connect_failed', true, true);
    }
    // command 'CONN' (or DATA/API) may also be emitted after DATA was streamed.
    return result('connection_lost', false, true);
  }
  return result('unknown_error', false, false);
}

function logMail(level: 'info' | 'warn', record: Record<string, string | number | null>) {
  try {
    const line = `[mail] ${JSON.stringify({ timestamp: new Date().toISOString(), ...record })}`;
    if (level === 'warn') console.warn(line);
    else console.info(line);
  } catch {
    // Logging must never break mail delivery or mask an original error.
  }
}

/**
 * Non-fatal, cached SMTP verification. Never throws and never blocks startup.
 * Results are cached briefly (success 5 min, failure 30 s) so warm serverless
 * invocations do not open an SMTP handshake on every request.
 */
export async function verifyMailer(options: { force?: boolean } = {}): Promise<boolean> {
  if (env.EMAIL_PROVIDER !== 'smtp') return false;
  if (!isMailConfigured()) {
    logMail('warn', {
      event: 'email.verify',
      outcome: 'verify_skipped_not_configured',
      deliveryState: 'not_accepted',
      eventType: 'transport_verify',
      recipient: null,
      attempt: 0,
      provider: 'smtp',
      smtpStatus: null,
      smtpCode: null,
      category: 'not_configured',
      messageId: null,
    });
    return false;
  }
  if (!options.force && verifyCache && verifyCache.expiresAt > Date.now()) {
    return verifyCache.ok;
  }
  if (verifyInFlight) return verifyInFlight;

  verifyInFlight = (async () => {
    try {
      const t = getTransporter();
      if (!t) throw new AppError(503, 'Email service is temporarily unavailable.', 'EMAIL_NOT_CONFIGURED');
      await t.verify();
      verifyCache = { ok: true, expiresAt: Date.now() + VERIFY_OK_TTL_MS };
      logMail('info', {
        event: 'email.verify',
        outcome: 'smtp_verify_ok',
        deliveryState: 'smtp_session_verified_not_delivery_proof',
        eventType: 'transport_verify',
        recipient: null,
        attempt: 1,
        provider: 'smtp',
        smtpStatus: null,
        smtpCode: null,
        category: 'verify_ok',
        messageId: null,
      });
      return true;
    } catch (err) {
      const classified = classifySmtpError(err);
      verifyCache = { ok: false, expiresAt: Date.now() + VERIFY_FAIL_TTL_MS };
      logMail('warn', {
        event: 'email.verify',
        outcome: 'smtp_verify_failed',
        deliveryState: 'not_accepted',
        eventType: 'transport_verify',
        recipient: null,
        attempt: 1,
        provider: 'smtp',
        smtpStatus: classified.responseCode,
        smtpCode: classified.smtpCode,
        category: classified.category,
        messageId: null,
      });
      return false;
    } finally {
      verifyInFlight = null;
    }
  })();

  return verifyInFlight;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function sendMail(opts: SendMailOptions) {
  const eventType = deriveEventType(opts || ({} as SendMailOptions));
  if (!isMailConfigured()) {
    logMail('warn', {
      event: 'email.send',
      outcome: 'email_not_configured',
      deliveryState: 'not_accepted',
      eventType,
      recipient: maskEmail(opts?.to),
      attempt: 0,
      provider: env.EMAIL_PROVIDER === 'resend' ? 'resend' : 'smtp',
      smtpStatus: null,
      smtpCode: null,
      category: 'not_configured',
      messageId: null,
    });
    throw new AppError(503, 'Email service is temporarily unavailable.', 'EMAIL_NOT_CONFIGURED');
  }

  if (!isValidSingleRecipient(opts?.to)) {
    logMail('warn', {
      event: 'email.send',
      outcome: 'rejected_local',
      deliveryState: 'not_accepted',
      eventType,
      recipient: maskEmail(opts?.to),
      attempt: 0,
      provider: env.EMAIL_PROVIDER === 'resend' ? 'resend' : 'smtp',
      smtpStatus: null,
      smtpCode: null,
      category: 'invalid_recipient',
      messageId: null,
    });
    throw new AppError(400, 'Invalid recipient email address.', 'EMAIL_INVALID_RECIPIENT', { retryable: false });
  }

  if (!isValidSubject(opts?.subject) || typeof opts?.html !== 'string' || opts.html.length === 0) {
    logMail('warn', {
      event: 'email.send',
      outcome: 'rejected_local',
      deliveryState: 'not_accepted',
      eventType,
      recipient: maskEmail(opts.to),
      attempt: 0,
      provider: env.EMAIL_PROVIDER === 'resend' ? 'resend' : 'smtp',
      smtpStatus: null,
      smtpCode: null,
      category: 'invalid_message',
      messageId: null,
    });
    throw new AppError(400, 'Invalid email message content.', 'EMAIL_INVALID_MESSAGE', { retryable: false });
  }

  const recipient = opts.to.trim();
  const identity = senderIdentity();

  if (env.EMAIL_PROVIDER === 'resend') {
    try {
      const message = {
        ...identity,
        to: recipient,
        subject: opts.subject,
        html: opts.html,
        text: opts.text || 'This message requires an email client that supports HTML email.',
      };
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
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      throw new AppError(502, 'Email delivery failed. Please try again later.', 'EMAIL_DELIVERY_RETRYABLE', { retryable: true });
    }
  }

  const t = getTransporter();
  if (!t) throw new AppError(503, 'Email service is temporarily unavailable.', 'EMAIL_NOT_CONFIGURED');

  const fromAddress = (identity as any).address || resolvedSmtpFromAddress() || 'zavrenowears.com';
  const rfcMessageId = buildMessageId(opts.idempotencyKey, fromAddress);
  const startedAt = Date.now();
  const text = opts.text || 'This message requires an email client that supports HTML email.';

  for (let attempt = 1; attempt <= MAX_IN_CALL_ATTEMPTS; attempt += 1) {
    const remainingBudget = SMTP_CALL_BUDGET_MS - (Date.now() - startedAt);
    if (attempt > 1 && remainingBudget < MIN_NEXT_ATTEMPT_BUDGET_MS) break;

    const message = {
      from: identity.from,
      replyTo: identity.replyTo,
      to: recipient,
      subject: opts.subject,
      html: opts.html,
      text,
      messageId: rfcMessageId,
      signal: AbortSignal.timeout(Math.max(1_000, Math.min(20_000, remainingBudget))),
    };

    try {
      const info: any = await t.sendMail(message as unknown as Parameters<Transporter['sendMail']>[0]);
      if (!Array.isArray(info?.accepted) || info.accepted.length === 0) {
        const smtpStatus = statusFromResponseText(info?.response);
        const messageId = sanitizeMessageId(info?.messageId, rfcMessageId);
        logMail('warn', {
          event: 'email.send',
          outcome: 'smtp_failed',
          deliveryState: 'not_accepted',
          eventType,
          recipient: maskEmail(recipient),
          attempt,
          provider: 'smtp',
          smtpStatus,
          smtpCode: null,
          category: 'recipient_rejected',
          messageId,
        });
        throw new AppError(502, 'Email provider did not accept the message.', 'EMAIL_DELIVERY_PERMANENT', {
          retryable: false,
          category: 'recipient_rejected',
          ...(smtpStatus !== null ? { responseCode: smtpStatus } : {}),
        });
      }

      const messageId = sanitizeMessageId(info?.messageId, rfcMessageId);
      const smtpStatus = statusFromResponseText(info?.response);
      logMail('info', {
        event: 'email.send',
        // Provider SMTP acceptance only; never proof of inbox placement.
        outcome: 'smtp_accepted',
        deliveryState: 'smtp_accepted_inbox_unknown',
        eventType,
        recipient: maskEmail(recipient),
        attempt,
        provider: 'smtp',
        smtpStatus,
        smtpCode: null,
        category: 'accepted',
        messageId,
      });
      return { accepted: true, provider: 'smtp', messageId: messageId || rfcMessageId };
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      const classified = classifySmtpError(err);
      const canRetryInCall = classified.retryInCall
        && attempt < MAX_IN_CALL_ATTEMPTS
        && (SMTP_CALL_BUDGET_MS - (Date.now() - startedAt) - RETRY_BACKOFF_BASE_MS * 2 ** (attempt - 1)) >= MIN_NEXT_ATTEMPT_BUDGET_MS;

      const deliveryState = classified.category === 'ambiguous_timeout' || classified.category === 'connection_lost' || classified.category === 'timeout_budget'
        ? 'unknown_acceptance'
        : 'not_accepted';
      const messageId = rfcMessageId;

      logMail('warn', {
        event: 'email.send',
        outcome: canRetryInCall ? 'smtp_retry_scheduled' : 'smtp_failed',
        deliveryState,
        eventType,
        recipient: maskEmail(recipient),
        attempt,
        provider: 'smtp',
        smtpStatus: classified.responseCode,
        smtpCode: classified.smtpCode,
        category: classified.category,
        messageId,
      });

      if (canRetryInCall) {
        await sleep(RETRY_BACKOFF_BASE_MS * 2 ** (attempt - 1));
        continue;
      }

      throw new AppError(
        502,
        classified.retryableOutbox
          ? 'Email delivery failed temporarily. Please try again later.'
          : 'Email provider did not accept the message.',
        classified.retryableOutbox ? 'EMAIL_DELIVERY_RETRYABLE' : 'EMAIL_DELIVERY_PERMANENT',
        {
          retryable: classified.retryableOutbox,
          category: classified.category,
          ...(classified.smtpCode ? { smtpCode: classified.smtpCode } : {}),
          ...(classified.responseCode !== null ? { responseCode: classified.responseCode } : {}),
        }
      );
    }
  }

  // Budget exhausted before another safe immediate retry could start.
  logMail('warn', {
    event: 'email.send',
    outcome: 'smtp_failed',
    deliveryState: 'not_accepted',
    eventType,
    recipient: maskEmail(recipient),
    attempt: MAX_IN_CALL_ATTEMPTS,
    provider: 'smtp',
    smtpStatus: null,
    smtpCode: null,
    category: 'timeout_budget',
    messageId: rfcMessageId,
  });
  throw new AppError(502, 'Email delivery failed temporarily. Please try again later.', 'EMAIL_DELIVERY_RETRYABLE', { retryable: true, category: 'timeout_budget' });
}
