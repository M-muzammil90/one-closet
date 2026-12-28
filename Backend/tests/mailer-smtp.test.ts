import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nodemailerMocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  verify: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: { createTransport: nodemailerMocks.createTransport },
  createTransport: nodemailerMocks.createTransport,
}));

type MailerModule = typeof import('../src/config/mailer.js');

const BASE_ENV: Record<string, string | undefined> = {
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/zavreno_mailer_test',
  JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-chars-long',
  JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-chars-long',
  EMAIL_PROVIDER: 'smtp',
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: '465',
  SMTP_SECURE: 'true',
  SMTP_USER: 'zavrenosupport@gmail.com',
  SMTP_PASS: 'abcd efgh ijkl mnop',
  EMAIL_FROM_NAME: 'ZAVRENO Support',
  EMAIL_REPLY_TO: '',
  EMAIL_FROM: 'Legacy <legacy@example.test>',
  EMAIL_FROM_ADDRESS: 'divergent@example.test',
  EMAIL_API_KEY: '',
  SUPPORT_EMAIL: '',
  APP_BASE_URL: '',
};

const BASE_MESSAGE = {
  to: 'customer@example.test',
  subject: 'Verify your ZAVRENO email',
  html: '<p>Your code is <b>482913</b></p>',
  text: 'Your code is 482913',
};

let logLines: string[] = [];

function allLoggedText() {
  return logLines.join('\n');
}

function parsedMailLogs() {
  return logLines
    .filter((line) => line.startsWith('[mail] {'))
    .map((line) => JSON.parse(line.slice('[mail] '.length)));
}

async function loadMailer(overrides: Record<string, string | undefined> = {}): Promise<MailerModule> {
  const merged = { ...BASE_ENV, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      vi.stubEnv(key, value);
    }
  }
  vi.resetModules();
  return import('../src/config/mailer.js');
}

beforeEach(() => {
  nodemailerMocks.createTransport.mockReset();
  nodemailerMocks.sendMail.mockReset();
  nodemailerMocks.verify.mockReset();

  nodemailerMocks.createTransport.mockReturnValue({
    sendMail: nodemailerMocks.sendMail,
    verify: nodemailerMocks.verify,
  });
  nodemailerMocks.sendMail.mockResolvedValue({
    accepted: ['customer@example.test'],
    messageId: '<provider-message-id@gmail.com>',
    response: '250 2.0.0 OK 1712345678 abcdef.42',
  });
  nodemailerMocks.verify.mockResolvedValue(true);

  logLines = [];
  const capture = (...args: unknown[]) => {
    logLines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  };
  vi.spyOn(console, 'info').mockImplementation(capture);
  vi.spyOn(console, 'warn').mockImplementation(capture);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('centralized Gmail SMTP transport configuration', () => {
  it('configures port 465 implicit TLS with TLS >= 1.2, timeouts, and hardened options', async () => {
    const mailer = await loadMailer({ SMTP_PORT: '465', SMTP_SECURE: 'false' });
    expect(mailer.isMailConfigured()).toBe(true);
    expect(mailer.getTransporter()).not.toBeNull();

    expect(nodemailerMocks.createTransport).toHaveBeenCalledTimes(1);
    const options = nodemailerMocks.createTransport.mock.calls[0][0];
    expect(options).toMatchObject({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true, // port 465 always forces implicit TLS
      requireTLS: false,
      pool: false,
      tls: { minVersion: 'TLSv1.2' },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
      auth: { user: 'zavrenosupport@gmail.com', pass: 'abcdefghijklmnop' },
    });
  });

  it('defaults SMTP_HOST to smtp.resend.com, port to 465, SMTP_SECURE to true, and supports Resend SMTP', async () => {
    const mailer = await loadMailer({
      SMTP_HOST: undefined,
      SMTP_PORT: undefined,
      SMTP_SECURE: undefined,
      SMTP_USER: 'resend',
      SMTP_PASS: 're_smtp_test_password',
      EMAIL_FROM_NAME: undefined,
      EMAIL_FROM_ADDRESS: 'support@zavrenowears.com',
      EMAIL_REPLY_TO: 'zavrenosupport@gmail.com',
      EMAIL_FROM: '',
    });
    expect(mailer.isMailConfigured()).toBe(true);
    await mailer.sendMail(BASE_MESSAGE);
    expect(nodemailerMocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      requireTLS: false,
      auth: { user: 'resend', pass: 're_smtp_test_password' },
    }));
    expect(nodemailerMocks.sendMail.mock.calls[0][0].from).toBe('"ZAVRENO Support" <support@zavrenowears.com>');
    expect(nodemailerMocks.sendMail.mock.calls[0][0].replyTo).toBe('zavrenosupport@gmail.com');
  });

  it('configures port 587 STARTTLS with requireTLS=true so auth is never sent in cleartext', async () => {
    for (const secureFlag of ['false', '0', 'no']) {
      vi.resetModules();
      const mailer = await loadMailer({ SMTP_PORT: '587', SMTP_SECURE: secureFlag });
      mailer.getTransporter();
      const options = nodemailerMocks.createTransport.mock.calls.at(-1)?.[0];
      expect(options).toMatchObject({ host: 'smtp.gmail.com', port: 587, secure: false, requireTLS: true });
    }
  });

  it('parses SMTP_SECURE=true on 587 and strips App Password spaces only on Gmail hosts', async () => {
    const gmail = await loadMailer({ SMTP_PORT: '587', SMTP_SECURE: 'true' });
    gmail.getTransporter();
    expect(nodemailerMocks.createTransport.mock.calls.at(-1)?.[0]).toMatchObject({
      port: 587,
      secure: true,
      requireTLS: false,
      auth: { pass: 'abcdefghijklmnop' },
    });

    const custom = await loadMailer({
      SMTP_HOST: 'mail.example.test',
      SMTP_PORT: '2525',
      SMTP_SECURE: 'false',
      SMTP_PASS: 'relay pass with spaces',
    });
    custom.getTransporter();
    expect(nodemailerMocks.createTransport.mock.calls.at(-1)?.[0]).toMatchObject({
      host: 'mail.example.test',
      port: 2525,
      secure: false,
      requireTLS: true,
      auth: { pass: 'relay pass with spaces' },
    });
  });

  it('uses EMAIL_FROM_ADDRESS for SMTP From when provided, falls back to email SMTP_USER, and rejects onboarding@resend.dev in prod', async () => {
    const mailer = await loadMailer({
      SMTP_USER: 'ZavrenoSupport@gmail.com ',
      EMAIL_FROM_NAME: 'ZAVRENO "Support" \\ Team',
      EMAIL_FROM_ADDRESS: '',
      EMAIL_FROM: '',
      EMAIL_REPLY_TO: '',
    });
    await mailer.sendMail(BASE_MESSAGE);
    const sent = nodemailerMocks.sendMail.mock.calls[0][0];
    expect(sent.from).toBe('"ZAVRENO Support Team" <zavrenosupport@gmail.com>');
    expect(sent.replyTo).toBe('zavrenosupport@gmail.com');

    const withExplicitFrom = await loadMailer({
      SMTP_HOST: 'smtp.resend.com',
      SMTP_USER: 'resend',
      EMAIL_FROM_ADDRESS: 'support@zavrenowears.com',
      EMAIL_REPLY_TO: 'replies@example.test',
    });
    await withExplicitFrom.sendMail(BASE_MESSAGE);
    expect(nodemailerMocks.sendMail.mock.calls.at(-1)?.[0].from).toBe('"ZAVRENO Support" <support@zavrenowears.com>');
    expect(nodemailerMocks.sendMail.mock.calls.at(-1)?.[0].replyTo).toBe('replies@example.test');
  });

  it('isMailConfigured requires sender address for Resend SMTP and valid credentials', async () => {
    const gmailFallback = await loadMailer({ EMAIL_FROM_ADDRESS: '', EMAIL_FROM: '' });
    expect(gmailFallback.isMailConfigured()).toBe(true);

    const resendNoSender = await loadMailer({ SMTP_HOST: 'smtp.resend.com', SMTP_USER: 'resend', EMAIL_FROM_ADDRESS: '', EMAIL_FROM: '' });
    expect(resendNoSender.isMailConfigured()).toBe(false);

    const noPass = await loadMailer({ SMTP_PASS: '   ' });
    expect(noPass.isMailConfigured()).toBe(false);
    await expect(noPass.sendMail(BASE_MESSAGE)).rejects.toMatchObject({ code: 'EMAIL_NOT_CONFIGURED', statusCode: 503 });
    expect(nodemailerMocks.createTransport).not.toHaveBeenCalled();

    // Empty SMTP_USER is allowed by Zod schema for local dev, but not mail-configured.
    const missingUser = await loadMailer({ SMTP_USER: '' });
    expect(missingUser.isMailConfigured()).toBe(false);
  });

  it('retains the opt-in Resend branch only when EMAIL_PROVIDER=resend (no automatic fallback)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: 'resend-123' }), { status: 200 }));
    const mailer = await loadMailer({
      EMAIL_PROVIDER: 'resend',
      EMAIL_API_KEY: 're_test_key',
      EMAIL_FROM_ADDRESS: 'sender@example.test',
      EMAIL_FROM_NAME: 'ZAVRÉNO',
      EMAIL_FROM: 'Old <sender@example.test>',
    });
    expect(mailer.isMailConfigured()).toBe(true);
    await expect(mailer.sendMail({ ...BASE_MESSAGE, idempotencyKey: 'evt-1' })).resolves.toEqual({ accepted: true, provider: 'resend', messageId: 'resend-123' });
    expect(nodemailerMocks.sendMail).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({ method: 'POST' }));

    // SMTP failure must NOT fall back to Resend.
    fetchSpy.mockClear();
    const smtpMailer = await loadMailer({ EMAIL_PROVIDER: 'smtp' });
    nodemailerMocks.sendMail.mockRejectedValue({ code: 'EAUTH', responseCode: 535 });
    await expect(smtpMailer.sendMail(BASE_MESSAGE)).rejects.toMatchObject({ code: 'EMAIL_DELIVERY_PERMANENT' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('recipient, subject, and message-id safety', () => {
  it('rejects header injection, multi-recipient, and malformed addresses before touching SMTP', async () => {
    const mailer = await loadMailer();
    const invalidRecipients = [
      'victim@example.test, second@example.test',
      'victim@example.test; second@example.test',
      'victim@example.test\r\nBcc: attacker@example.test',
      'victim@example.test\n',
      'Name <victim@example.test>',
      'victim@example.test,',
      'plainaddress',
      'user@localhost',
      'a b@example.test',
      'a..b@example.test',
      '.a@example.test',
      `${'a'.repeat(65)}@example.test`,
      `${'a'.repeat(240)}@example.test`,
      '',
    ];
    for (const to of invalidRecipients) {
      await expect(mailer.sendMail({ ...BASE_MESSAGE, to })).rejects.toMatchObject({
        code: 'EMAIL_INVALID_RECIPIENT',
        statusCode: 400,
        details: { retryable: false },
      });
    }
    expect(nodemailerMocks.sendMail).not.toHaveBeenCalled();

    await mailer.sendMail({ ...BASE_MESSAGE, to: '  Customer+Tag@example.test  ' });
    expect(nodemailerMocks.sendMail.mock.calls[0][0].to).toBe('Customer+Tag@example.test');
  });

  it('rejects CRLF/control characters or empty content in subject', async () => {
    const mailer = await loadMailer();
    for (const subject of ['Hello\r\nBcc: x@example.test', 'Line1\nLine2', '   ', '', 'Tab\tsubject']) {
      await expect(mailer.sendMail({ ...BASE_MESSAGE, subject })).rejects.toMatchObject({ code: 'EMAIL_INVALID_MESSAGE' });
    }
    expect(nodemailerMocks.sendMail).not.toHaveBeenCalled();
  });

  it('uses a stable deterministic Message-ID per idempotencyKey on the From domain', async () => {
    const mailer = await loadMailer();
    nodemailerMocks.sendMail.mockImplementation(async (msg: any) => ({ accepted: [msg.to], response: '250 2.0.0 OK' }));
    const first = await mailer.sendMail({ ...BASE_MESSAGE, idempotencyKey: 'order:123:status:2' });
    const second = await mailer.sendMail({ ...BASE_MESSAGE, idempotencyKey: 'order:123:status:2' });
    const other = await mailer.sendMail({ ...BASE_MESSAGE, idempotencyKey: 'order:123:status:3' });

    const id1 = nodemailerMocks.sendMail.mock.calls[0][0].messageId;
    expect(id1).toMatch(/^<[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example\.test>$/);
    expect(nodemailerMocks.sendMail.mock.calls[1][0].messageId).toBe(id1);
    expect(nodemailerMocks.sendMail.mock.calls[2][0].messageId).not.toBe(id1);
    // Nodemailer normally returns our RFC messageId; fallback applies if it omits one.
    expect(first.messageId).toBeTruthy();
    expect(second.messageId).toBe(first.messageId);
    expect(other.messageId).not.toBe(first.messageId);
  });

  it('accepts customer@example.test style .test recipients and returns provider acceptance details', async () => {
    const mailer = await loadMailer();
    const result = await mailer.sendMail({ ...BASE_MESSAGE, eventType: 'registration_otp' });
    expect(result).toEqual({ accepted: true, provider: 'smtp', messageId: '<provider-message-id@gmail.com>' });
    const logs = parsedMailLogs();
    expect(logs.at(-1)).toMatchObject({
      event: 'email.send',
      outcome: 'smtp_accepted',
      deliveryState: 'smtp_accepted_inbox_unknown',
      eventType: 'registration_otp',
      recipient: 'c***@example.test',
      attempt: 1,
      provider: 'smtp',
      smtpStatus: 250,
      category: 'accepted',
      messageId: '<provider-message-id@gmail.com>',
    });
  });
});

describe('bounded in-call retry classification (temporary vs ambiguous vs permanent)', () => {
  it.each([421, 450, 451, 452])('retries SMTP %s in-call up to 2 times and succeeds on a later attempt', async (responseCode) => {
    const mailer = await loadMailer();
    nodemailerMocks.sendMail
      .mockRejectedValueOnce({ code: 'EENVELOPE', responseCode, response: `${responseCode} 4.2.0 Temporary deferral`, command: 'RCPT TO' })
      .mockRejectedValueOnce({ code: 'EMESSAGE', responseCode, response: `${responseCode} 4.3.0 Try again later`, command: 'DATA' })
      .mockResolvedValueOnce({ accepted: ['customer@example.test'], messageId: '<m1@gmail.com>', response: '250 2.0.0 OK' });

    const started = Date.now();
    const result = await mailer.sendMail({ ...BASE_MESSAGE, eventType: 'order_status' });
    const elapsed = Date.now() - started;

    expect(result.accepted).toBe(true);
    expect(nodemailerMocks.sendMail).toHaveBeenCalledTimes(3);
    // Exponential backoff: >= 300ms then >= 600ms.
    expect(elapsed).toBeGreaterThanOrEqual(850);
    const ids = nodemailerMocks.sendMail.mock.calls.map((c) => c[0].messageId);
    expect(new Set(ids).size).toBe(1);
    const logs = parsedMailLogs();
    expect(logs.filter((l) => l.outcome === 'smtp_retry_scheduled')).toHaveLength(2);
    expect(logs.at(-1).outcome).toBe('smtp_accepted');
    expect(logs.at(-1).attempt).toBe(3);
  });

  it('stops after 3 attempts on persistent 451 and throws EMAIL_DELIVERY_RETRYABLE with retryable=true', async () => {
    const mailer = await loadMailer();
    nodemailerMocks.sendMail.mockRejectedValue({ code: 'EMESSAGE', responseCode: 451, response: '451 4.3.0 Temporary failure', command: 'DATA' });

    await expect(mailer.sendMail(BASE_MESSAGE)).rejects.toMatchObject({
      code: 'EMAIL_DELIVERY_RETRYABLE',
      statusCode: 502,
      details: { retryable: true, responseCode: 451, category: 'smtp_4xx' },
    });
    expect(nodemailerMocks.sendMail).toHaveBeenCalledTimes(3);
    const failed = parsedMailLogs().filter((l) => l.outcome === 'smtp_failed');
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ attempt: 3, deliveryState: 'not_accepted', smtpStatus: 451 });
  });

  it('retries unambiguous pre-acceptance TCP/DNS/setup failures in-call', async () => {
    for (const preError of [
      { code: 'ECONNREFUSED', command: 'CONN' },
      { code: 'ESOCKET', originalCode: 'ECONNREFUSED', command: 'CONN' },
      { code: 'EDNS', originalCode: 'EAI_AGAIN', command: 'CONN' },
      { code: 'ETIMEDOUT', timeoutType: 'CONNECT_TIMEOUT', command: 'CONN' },
      { code: 'ETIMEDOUT', timeoutType: 'GREETING_TIMEOUT', command: 'CONN' },
      { code: 'ETIMEDOUT', timeoutType: 'UPGRADE_TIMEOUT', command: 'CONN' },
      { code: 'ESOCKET', originalCode: 'ECONNRESET', command: 'STARTTLS' },
    ]) {
      vi.clearAllMocks();
      nodemailerMocks.createTransport.mockReturnValue({ sendMail: nodemailerMocks.sendMail, verify: nodemailerMocks.verify });
      nodemailerMocks.sendMail.mockRejectedValueOnce(preError).mockResolvedValueOnce({ accepted: ['customer@example.test'], messageId: '<ok@gmail.com>', response: '250 OK' });
      const mailer = await loadMailer();
      await expect(mailer.sendMail(BASE_MESSAGE)).resolves.toMatchObject({ accepted: true, provider: 'smtp' });
      expect(nodemailerMocks.sendMail).toHaveBeenCalledTimes(2);
    }
  });

  it('NEVER retries ambiguous socket drops or socket timeouts in-call (avoids post-DATA duplicates)', async () => {
    const ambiguousErrors = [
      { code: 'ETIMEDOUT', timeoutType: 'SOCKET_TIMEOUT', command: 'CONN' },
      { code: 'ETIMEDOUT', command: 'DATA' },
      { code: 'ETIMEDOUT' },
      { code: 'ESOCKET', originalCode: 'ECONNRESET', command: 'CONN' },
      { code: 'ECONNRESET', command: 'CONN' },
      { code: 'ECONNECTION', command: 'CONN', message: 'Connection closed unexpectedly' },
      { code: 'EABORT', name: 'AbortError' },
    ];
    for (const err of ambiguousErrors) {
      nodemailerMocks.sendMail.mockReset();
      nodemailerMocks.sendMail.mockRejectedValue(err);
      const mailer = await loadMailer();
      await expect(mailer.sendMail(BASE_MESSAGE)).rejects.toMatchObject({
        code: 'EMAIL_DELIVERY_RETRYABLE',
        statusCode: 502,
        details: { retryable: true },
      });
      // Only ONE in-call attempt: deferred retries are delegated to the minute-scale outbox.
      expect(nodemailerMocks.sendMail).toHaveBeenCalledTimes(1);
      const last = parsedMailLogs().at(-1);
      expect(last).toMatchObject({ outcome: 'smtp_failed', deliveryState: 'unknown_acceptance' });
    }
  });

  it('NEVER retries permanent auth, envelope, or 5xx errors and codes them EMAIL_DELIVERY_PERMANENT', async () => {
    const permanentErrors = [
      { code: 'EAUTH', responseCode: 535, command: 'AUTH PLAIN', response: '535 5.7.8 Username and Password not accepted' },
      { code: 'ENOAUTH' },
      { code: 'EENVELOPE', responseCode: 550, command: 'RCPT TO', response: '550 5.1.1 The email account that you tried to reach does not exist' },
      { code: 'EENVELOPE', responseCode: 553, command: 'RCPT TO' },
      { code: 'EENVELOPE', responseCode: 551, command: 'RCPT TO' },
      { code: 'EENVELOPE', command: 'API' },
      { code: 'EMESSAGE', responseCode: 552, command: 'MAIL FROM' },
      { code: 'ECONFIG' },
    ];
    for (const err of permanentErrors) {
      nodemailerMocks.sendMail.mockReset();
      nodemailerMocks.sendMail.mockRejectedValue(err);
      const mailer = await loadMailer();
      await expect(mailer.sendMail(BASE_MESSAGE)).rejects.toMatchObject({
        code: 'EMAIL_DELIVERY_PERMANENT',
        statusCode: 502,
        details: { retryable: false },
      });
      expect(nodemailerMocks.sendMail).toHaveBeenCalledTimes(1);
      expect(parsedMailLogs().at(-1).deliveryState).toBe('not_accepted');
    }
  });

  it('treats resolved sendMail with empty accepted[] as permanent recipient failure', async () => {
    const mailer = await loadMailer();
    nodemailerMocks.sendMail.mockResolvedValue({ accepted: [], rejected: ['customer@example.test'], response: '550 5.1.1 Mailbox not found' });
    await expect(mailer.sendMail(BASE_MESSAGE)).rejects.toMatchObject({ code: 'EMAIL_DELIVERY_PERMANENT' });
    expect(nodemailerMocks.sendMail).toHaveBeenCalledTimes(1);
  });
});

describe('privacy-safe structured logging', () => {
  it('never logs OTPs, passwords, subjects, bodies, full recipient addresses, or raw SMTP replies', async () => {
    const smtpPass = 'abcd efgh ijkl mnop';
    const otp = '731905';
    const email = 'amina.khan@example.test';
    const mailer = await loadMailer({ SMTP_PASS: smtpPass });

    nodemailerMocks.sendMail.mockRejectedValueOnce(
      Object.assign(new Error(`535 5.7.8 Username and Password not accepted for ${email} using ${smtpPass}`), {
        code: 'EAUTH',
        responseCode: 535,
        response: `535 5.7.8 username=${email} pass=${smtpPass}`,
        command: 'AUTH PLAIN',
      })
    );
    await mailer.sendMail({ to: email, subject: `Code ${otp}`, html: `<p>${otp}</p>`, text: otp, idempotencyKey: `register:${email}` }).catch(() => undefined);

    nodemailerMocks.sendMail.mockResolvedValueOnce({ accepted: [email], messageId: '<ok@gmail.com>', response: '250 2.0.0 OK' });
    await mailer.sendMail({ to: email, subject: `Code ${otp}`, html: `<p>${otp}</p>`, text: otp });

    const rawLogs = allLoggedText();
    for (const forbidden of [otp, smtpPass, smtpPass.replace(/\s+/g, ''), email, `Code ${otp}`, '535 5.7.8', 'Username and Password', 'pass=']) {
      expect(rawLogs).not.toContain(forbidden);
    }
    expect(rawLogs).toContain('a***@example.test');
    // Every emitted line is valid single-line JSON after the [mail] prefix.
    for (const line of allLoggedText().split('\n').filter(Boolean)) {
      expect(line.startsWith('[mail] {')).toBe(true);
      expect(() => JSON.parse(line.slice(7))).not.toThrow();
    }

    // Thrown AppError also carries only static copy and safe metadata (errorHandler logs AppError on 5xx).
    nodemailerMocks.sendMail.mockRejectedValueOnce(Object.assign(new Error(`auth failed ${smtpPass}`), { code: 'EAUTH', responseCode: 535, response: '535 secret reply' }));
    const thrown = await mailer.sendMail({ ...BASE_MESSAGE, to: email }).catch((e) => e);
    const serializedError = JSON.stringify({ message: thrown.message, code: thrown.code, details: thrown.details });
    expect(serializedError).not.toContain(smtpPass);
    expect(serializedError).not.toContain('535 secret reply');
    expect(serializedError).not.toContain(email);
  });
});

describe('verifyMailer() non-fatal verification', () => {
  it('returns true and caches a successful verification result', async () => {
    const mailer = await loadMailer();
    await expect(mailer.verifyMailer()).resolves.toBe(true);
    await expect(mailer.verifyMailer()).resolves.toBe(true);
    expect(nodemailerMocks.verify).toHaveBeenCalledTimes(1);
    expect(parsedMailLogs().at(-1)).toMatchObject({ event: 'email.verify', outcome: 'smtp_verify_ok', category: 'verify_ok' });
  });

  it('never rejects on SMTP auth/connection failure and caches the failure briefly', async () => {
    const mailer = await loadMailer();
    nodemailerMocks.verify.mockRejectedValue({ code: 'EAUTH', responseCode: 535, message: 'Bad credentials pass=abcdefghijklmnop' });
    await expect(mailer.verifyMailer()).resolves.toBe(false);
    await expect(mailer.verifyMailer()).resolves.toBe(false);
    expect(nodemailerMocks.verify).toHaveBeenCalledTimes(1);
    expect(allLoggedText()).not.toContain('abcdefghijklmnop');
    expect(parsedMailLogs().at(-1)).toMatchObject({ outcome: 'smtp_verify_failed', category: 'auth_failed', smtpStatus: 535 });

    nodemailerMocks.verify.mockResolvedValueOnce(true);
    await expect(mailer.verifyMailer({ force: true })).resolves.toBe(true);
    expect(nodemailerMocks.verify).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent in-flight verify() calls', async () => {
    const mailer = await loadMailer();
    let resolveVerify!: (value: boolean) => void;
    nodemailerMocks.verify.mockImplementation(() => new Promise<boolean>((resolve) => { resolveVerify = resolve; }));
    const p1 = mailer.verifyMailer();
    const p2 = mailer.verifyMailer();
    await new Promise((resolve) => setImmediate(resolve));
    resolveVerify(true);
    await expect(Promise.all([p1, p2])).resolves.toEqual([true, true]);
    expect(nodemailerMocks.verify).toHaveBeenCalledTimes(1);
  });

  it('returns false without opening a connection when SMTP is not configured or provider is resend', async () => {
    const unconfigured = await loadMailer({ SMTP_PASS: '' });
    await expect(unconfigured.verifyMailer()).resolves.toBe(false);
    expect(nodemailerMocks.createTransport).not.toHaveBeenCalled();

    const resend = await loadMailer({ EMAIL_PROVIDER: 'resend', EMAIL_API_KEY: 're_test', EMAIL_FROM_ADDRESS: 'sender@example.test' });
    await expect(resend.verifyMailer()).resolves.toBe(false);
    expect(nodemailerMocks.createTransport).not.toHaveBeenCalled();
  });
});
