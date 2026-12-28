import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mailMocks = vi.hoisted(() => ({
  sendMail: vi.fn(async (message: Record<string, unknown>) => ({ ...message, messageId: '<mock@zavrenosupport.test>' })),
}));

const authDbMocks = vi.hoisted(() => ({
  userFindOne: vi.fn(),
  challengeFindOne: vi.fn(),
  challengeCreate: vi.fn(),
  challengeDeleteOne: vi.fn(),
  acquireLock: vi.fn(),
  releaseLock: vi.fn(),
  enforceLimits: vi.fn(),
}));

vi.mock('../src/config/mailer.js', () => ({
  sendMail: mailMocks.sendMail,
}));

vi.mock('../src/models/User.js', () => ({
  User: { findOne: authDbMocks.userFindOne },
}));

vi.mock('../src/models/RefreshSession.js', () => ({
  RefreshSession: {},
}));

vi.mock('../src/models/EmailOtpChallenge.js', () => ({
  EmailOtpChallenge: {
    findOne: authDbMocks.challengeFindOne,
    create: authDbMocks.challengeCreate,
    deleteOne: authDbMocks.challengeDeleteOne,
  },
}));

vi.mock('../src/services/otpRateLimit.service.js', () => ({
  acquireOtpSendLock: authDbMocks.acquireLock,
  releaseOtpSendLock: authDbMocks.releaseLock,
  enforceOtpRateLimits: authDbMocks.enforceLimits,
}));

vi.mock('../src/services/cart.service.js', () => ({
  mergeGuestCart: vi.fn(async () => undefined),
}));

const CANONICAL_ORIGIN = 'https://www.zavrenowears.com';
const TRACK_ORDER_URL = 'https://www.zavrenowears.com/track-order';
const TO = 'customer@example.test';

/** Valid production env that passes env.ts Zod + superRefine (no process.exit(1)). */
const PROD_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://cluster0.mongodb.net/zavreno_prod',
  FRONTEND_URL: 'https://www.zavrenowears.com',
  APP_BASE_URL: 'https://www.zavrenowears.com',
  JWT_ACCESS_SECRET: 'prod_access_secret_0123456789abcdef_9876543210',
  JWT_REFRESH_SECRET: 'prod_refresh_secret_abcdef0123456789_1122334455',
  COOKIE_SECRET: 'prod_cookie_secret_0123456789',
  OTP_HASH_SECRET: 'prod_otp_hash_secret_0123456789abcdef_55667788',
  CRON_SECRET: 'prod_cron_secret_0123456789abcdef_99887766',
  EMAIL_PROVIDER: 'smtp',
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: '465',
  SMTP_SECURE: 'true',
  SMTP_USER: 'zavrenosupport@gmail.com',
  SMTP_PASS: 'fake_app_password_1234',
  EMAIL_FROM_NAME: 'ZAVRENO Support',
  EMAIL_REPLY_TO: 'zavrenosupport@gmail.com',
  SUPPORT_EMAIL: 'zavrenosupport@gmail.com',
  EMAIL_FROM: '',
  EMAIL_FROM_ADDRESS: '',
  EMAIL_API_KEY: '',
};

const baseOrder = {
  orderNumber: 'MZV-2026-555001',
  customerName: 'Amina Khan',
  email: TO,
  phone: '03001234567',
  shippingAddress: { line1: 'House 12, Street 4', city: 'Lahore', country: 'Pakistan' },
  items: [{ title: 'Linen Shirt', color: 'Ivory', size: 'M', quantity: 1, unitPrice: 5000, lineTotal: 5000 }],
  subtotal: 5000,
  discount: 0,
  shippingFee: 250,
  total: 5250,
  paymentMethod: 'cod',
  paymentStatus: 'pending',
  orderStatus: 'confirmed',
  createdAt: new Date('2026-12-28T00:00:00Z'),
};

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractHrefLinks(html: string): string[] {
  const links: string[] = [];
  const re = /\bhref="([^"]*)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) links.push(decodeEntities(m[1]));
  return links;
}

function extractImgSrcs(html: string): string[] {
  const srcs: string[] = [];
  const re = /\bsrc="([^"]*)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) srcs.push(decodeEntities(m[1]));
  return srcs;
}

function extractTextUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  return matches.map((u) => u.replace(/[.,]+$/g, ''));
}

/**
 * Core invariant for every transactional email:
 * - zero localhost / loopback / private-network strings anywhere in subject, HTML or text
 * - every HTML href/src is HTTPS (mailto: allowed only for support) on expectedBase
 * - every plain-text URL is HTTPS on expectedBase
 * - HTML action links and plain-text URLs match exactly (same set, canonical origin)
 * - every mailto: support address also appears in plain text
 */
function expectCanonicalEmailLinks(mail: { html: string; text: string; subject?: string }, expectedBase = CANONICAL_ORIGIN) {
  const base = expectedBase.replace(/\/+$/, '');
  for (const field of [mail.subject || '', mail.html, mail.text]) {
    expect(field.toLowerCase()).not.toContain('localhost');
    expect(field).not.toMatch(/127\.0\.0\.1|0\.0\.0\.0|169\.254\.|192\.168\.|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.|\[::/i);
  }

  const hrefs = extractHrefLinks(mail.html);
  expect(hrefs.length).toBeGreaterThan(0);
  const pageHrefs: string[] = [];
  for (const href of hrefs) {
    if (href.startsWith('mailto:')) continue;
    expect(href.startsWith('https://')).toBe(true);
    const u = new URL(href);
    expect(u.protocol).toBe('https:');
    expect(u.origin).toBe(base);
    expect(u.username).toBe('');
    expect(u.password).toBe('');
    pageHrefs.push(href);
  }

  const srcs = extractImgSrcs(mail.html);
  expect(srcs.length).toBeGreaterThan(0);
  for (const src of srcs) {
    expect(src.startsWith('https://')).toBe(true);
    expect(new URL(src).origin).not.toMatch(/localhost|127\.0\.0\.1/);
  }

  const textUrls = extractTextUrls(mail.text);
  for (const u of textUrls) {
    expect(u.startsWith('https://')).toBe(true);
    expect(new URL(u).origin).toBe(base);
  }
  expect(new Set(textUrls)).toEqual(new Set(pageHrefs));

  for (const href of hrefs.filter((h) => h.startsWith('mailto:'))) {
    expect(mail.text).toContain(href.slice('mailto:'.length));
  }
}

async function loadModules(overrides: Record<string, string>) {
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value);
  vi.resetModules();
  const email = await import('../src/services/email.service.js');
  const templates = await import('../src/templates/email.js');
  return { email, templates };
}

beforeEach(() => {
  mailMocks.sendMail.mockClear();
  for (const fn of Object.values(authDbMocks)) fn.mockReset();
  authDbMocks.enforceLimits.mockResolvedValue(true);
  authDbMocks.acquireLock.mockResolvedValue('lock-token-1');
  authDbMocks.releaseLock.mockResolvedValue(undefined);
  authDbMocks.challengeFindOne.mockReturnValue({ sort: vi.fn().mockResolvedValue(null) });
  authDbMocks.challengeCreate.mockResolvedValue({ _id: 'challenge_123' });
  authDbMocks.challengeDeleteOne.mockResolvedValue({ acknowledged: true });
  authDbMocks.userFindOne.mockResolvedValue({ name: 'Amina Khan', email: 'amina@example.test' });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('production transactional email URLs (NODE_ENV=production, canonical Vercel config)', () => {
  it('renders zero localhost/HTTP links and identical HTML/text links on https://www.zavrenowears.com across every template and status', async () => {
    const { email } = await loadModules({
      ...PROD_ENV,
      FRONTEND_URL: 'https://www.zavrenowears.com,https://zavrenowears.com',
      APP_BASE_URL: 'https://www.zavrenowears.com',
    });

    const statuses = [
      'order_placed',
      'confirmed',
      'processing',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'rejected',
      'unexpected_legacy_status',
    ];

    const cases: Array<{ label: string; run: () => Promise<{ html: string; text: string; subject: string }> }> = [
      { label: 'registration OTP', run: () => email.sendRegistrationOtpEmail(TO, 'Amina', '482913', 'reg:1') },
      { label: 'checkout OTP', run: () => email.sendCheckoutOtpEmail(TO, '193847', 'chk:1') },
      { label: 'welcome', run: () => email.sendWelcomeEmail(TO, 'Amina') },
      {
        label: 'password reset (production resetUrl)',
        run: () => email.sendPasswordResetEmail(TO, 'Amina', `${CANONICAL_ORIGIN}/reset-password?token=tok_123&email=${encodeURIComponent(TO)}`, 'pw:1'),
      },
      {
        label: 'password reset (hostile localhost resetUrl)',
        run: () => email.sendPasswordResetEmail(TO, 'Amina', `http://localhost:3000/reset-password?token=secret&email=${encodeURIComponent(TO)}`, 'pw:bad1'),
      },
      {
        label: 'password reset (hostile 127.0.0.1 resetUrl)',
        run: () => email.sendPasswordResetEmail(TO, 'Amina', 'http://127.0.0.1:3000/reset-password?token=secret', 'pw:bad2'),
      },
      { label: 'password reset (javascript: resetUrl)', run: () => email.sendPasswordResetEmail(TO, 'Amina', 'javascript:alert(1)') },
      { label: 'password reset confirmation', run: () => email.sendPasswordResetConfirmation(TO, 'Amina') },
      { label: 'order confirmation (order_placed)', run: () => email.sendOrderConfirmationEmail({ ...baseOrder, orderStatus: 'order_placed' }) },
      {
        label: 'order confirmation (confirmed with tracking)',
        run: () => email.sendOrderConfirmationEmail({ ...baseOrder, orderStatus: 'confirmed', trackingNumber: 'TRK-100', courierName: 'Leopards' }),
      },
      {
        label: 'order confirmation (localhost item image dropped)',
        run: () =>
          email.sendOrderConfirmationEmail({
            ...baseOrder,
            items: [
              { ...baseOrder.items[0], image: 'http://localhost:3000/uploads/shirt.jpg' },
              { ...baseOrder.items[0], title: 'CDN Shirt', image: 'https://cdn.zavrenowears.com/shirt.jpg' },
            ],
          }),
      },
      { label: 'payment confirmation', run: () => email.sendPaymentConfirmationEmail({ ...baseOrder, paymentStatus: 'paid' }) },
      { label: 'admin new order', run: () => email.sendAdminNewOrderEmail('admin@example.test', baseOrder) },
      ...statuses.flatMap((status) => [
        {
          label: `status ${status} (no tracking number)`,
          run: () => email.sendOrderStatusEmail({ ...baseOrder, orderStatus: status, trackingNumber: undefined, courierName: undefined }),
        },
        {
          label: `status ${status} (with tracking number)`,
          run: () =>
            email.sendOrderStatusEmail({ ...baseOrder, orderStatus: status, trackingNumber: 'TRACK-7788', courierName: 'M&P' }),
        },
      ]),
    ];

    for (const c of cases) {
      const result = await c.run();
      expect(result, c.label).toBeTruthy();
      expect(result.html, c.label).toBeTruthy();
      expect(result.text, c.label).toBeTruthy();
      expectCanonicalEmailLinks(result, CANONICAL_ORIGIN);

      // Sender identity is never overridden per-template; mailer.ts pins From/Reply-To.
      const payload = mailMocks.sendMail.mock.calls.at(-1)?.[0] as Record<string, unknown>;
      expect(payload, c.label).not.toHaveProperty('from');
      expect(payload, c.label).not.toHaveProperty('replyTo');
    }

    // Specific canonical destinations
    const welcome = await email.sendWelcomeEmail(TO, 'Amina');
    expect(welcome.html).toContain(`href="${CANONICAL_ORIGIN}/login"`);
    expect(welcome.text).toContain(`Sign in: ${CANONICAL_ORIGIN}/login`);

    const confirm = await email.sendPasswordResetConfirmation(TO, 'Amina');
    expect(confirm.html).toContain(`href="${CANONICAL_ORIGIN}/login"`);
    expect(confirm.text).toContain(`Sign in: ${CANONICAL_ORIGIN}/login`);

    const admin = await email.sendAdminNewOrderEmail('admin@example.test', baseOrder);
    expect(admin.html).toContain(`href="${CANONICAL_ORIGIN}/admin/orders"`);
    expect(admin.text).toContain(`Admin dashboard: ${CANONICAL_ORIGIN}/admin/orders`);

    const placedReset = await email.sendPasswordResetEmail(TO, 'Amina', `${CANONICAL_ORIGIN}/reset-password?token=tok_123&email=${encodeURIComponent(TO)}`);
    expect(placedReset.html).toContain(`href="${CANONICAL_ORIGIN}/reset-password?token=tok_123&amp;email=${encodeURIComponent(TO)}"`);
    expect(placedReset.text).toContain(`${CANONICAL_ORIGIN}/reset-password?token=tok_123&email=${encodeURIComponent(TO)}`);

    // Order confirmation includes track-order in HTML and text whenever tracking panel renders
    const confTracked = await email.sendOrderConfirmationEmail({ ...baseOrder, orderStatus: 'confirmed', trackingNumber: 'TRK-100' });
    expect(confTracked.html).toContain(`href="${TRACK_ORDER_URL}"`);
    expect(confTracked.text).toContain(`Track your order: ${TRACK_ORDER_URL}`);

    // Status emails with tracking CTA expose https://www.zavrenowears.com/track-order in both HTML and text
    for (const status of ['order_placed', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery']) {
      for (const trackingNumber of [undefined, 'TRACK-999']) {
        const st = await email.sendOrderStatusEmail({ ...baseOrder, orderStatus: status, trackingNumber, courierName: 'Leopards' });
        expect(st.html, `${status}/${trackingNumber}`).toContain(`href="${TRACK_ORDER_URL}"`);
        expect(st.text, `${status}/${trackingNumber}`).toContain(`Track your order: ${TRACK_ORDER_URL}`);
      }
    }

    // Phone numbers never leak into tracking URLs
    expect(extractHrefLinks((await email.sendOrderStatusEmail({ ...baseOrder, orderStatus: 'shipped', trackingNumber: 'T1' })).html).join(' ')).not.toContain('03001234567');
  });

  it('passes env.ts production startup checks for canonical HTTPS URLs and still rejects localhost env at startup', async () => {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
      throw new Error(`PROCESS_EXIT_${code ?? 0}`);
    }) as never);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      for (const [key, value] of Object.entries({ ...PROD_ENV, FRONTEND_URL: 'http://localhost:3000' })) vi.stubEnv(key, value);
      vi.resetModules();
      await expect(import('../src/config/env.js')).rejects.toThrow('PROCESS_EXIT_1');

      for (const [key, value] of Object.entries({ ...PROD_ENV, APP_BASE_URL: 'http://localhost:3000' })) vi.stubEnv(key, value);
      vi.resetModules();
      await expect(import('../src/config/env.js')).rejects.toThrow('PROCESS_EXIT_1');

      for (const [key, value] of Object.entries(PROD_ENV)) vi.stubEnv(key, value);
      vi.resetModules();
      const mod = await import('../src/config/env.js');
      expect(mod.env.FRONTEND_URL).toBe(CANONICAL_ORIGIN);
      expect(mod.env.APP_BASE_URL).toBe(CANONICAL_ORIGIN);
      expect(mod.isProd).toBe(true);
    } finally {
      exitSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });
});

describe('defense in depth: localhost/misconfigured env can never leak into emails in any NODE_ENV', () => {
  const badBaseConfigs: Array<{ label: string; env: Record<string, string>; expectedBase: string }> = [
    {
      label: 'APP_BASE_URL and FRONTEND_URL both http://localhost:3000 (development)',
      env: { NODE_ENV: 'development', APP_BASE_URL: 'http://localhost:3000', FRONTEND_URL: 'http://localhost:3000' },
      expectedBase: CANONICAL_ORIGIN,
    },
    {
      label: 'APP_BASE_URL http://localhost:3000 with valid HTTPS FRONTEND_URL falls back to FRONTEND_URL',
      env: { NODE_ENV: 'test', APP_BASE_URL: 'http://localhost:3000', FRONTEND_URL: 'https://www.zavrenowears.com' },
      expectedBase: CANONICAL_ORIGIN,
    },
    {
      label: 'FRONTEND_URL comma list skips 127.0.0.1 and picks first HTTPS origin',
      env: { NODE_ENV: 'development', APP_BASE_URL: '', FRONTEND_URL: 'http://127.0.0.1:5173, https://www.zavrenowears.com/' },
      expectedBase: CANONICAL_ORIGIN,
    },
    {
      label: 'private IP APP_BASE_URL (192.168.x / 10.x / 172.16.x) rejected',
      env: { NODE_ENV: 'development', APP_BASE_URL: 'https://192.168.1.50:8443', FRONTEND_URL: 'http://10.0.0.5:3000' },
      expectedBase: CANONICAL_ORIGIN,
    },
    {
      label: 'URLs with credentials or .local/.test hosts rejected',
      env: { NODE_ENV: 'development', APP_BASE_URL: 'https://user:pass@zavrenowears.local', FRONTEND_URL: 'https://shop.test,not-a-url' },
      expectedBase: CANONICAL_ORIGIN,
    },
    {
      label: 'valid custom HTTPS staging origin is honored and normalized to origin',
      env: { NODE_ENV: 'development', APP_BASE_URL: 'https://staging-shop.zavrenowears.com/storefront/?x=1', FRONTEND_URL: 'http://localhost:3000' },
      expectedBase: 'https://staging-shop.zavrenowears.com',
    },
  ];

  for (const cfg of badBaseConfigs) {
    it(`keeps every template clean for ${cfg.label}`, async () => {
      const { email } = await loadModules({ ...PROD_ENV, ...cfg.env });
      const base = cfg.expectedBase;
      const trackUrl = `${base}/track-order`;

      const samples = [
        await email.sendRegistrationOtpEmail(TO, 'Amina', '111222'),
        await email.sendCheckoutOtpEmail(TO, '333444'),
        await email.sendWelcomeEmail(TO, 'Amina'),
        await email.sendPasswordResetConfirmation(TO, 'Amina'),
        await email.sendOrderConfirmationEmail(baseOrder),
        await email.sendOrderConfirmationEmail({ ...baseOrder, trackingNumber: 'TRK-9', courierName: 'TCS' }),
        await email.sendPaymentConfirmationEmail(baseOrder),
        await email.sendAdminNewOrderEmail('admin@example.test', baseOrder),
        // Even if a caller passes a localhost resetUrl directly, sendPasswordResetEmail must not emit it.
        await email.sendPasswordResetEmail(TO, 'Amina', 'http://localhost:3000/reset-password?token=abc'),
      ];

      for (const sample of samples) {
        expectCanonicalEmailLinks(sample, base);
      }

      for (const status of ['processing', 'packed', 'shipped', 'out_for_delivery', 'confirmed', 'order_placed']) {
        const st = await email.sendOrderStatusEmail({ ...baseOrder, orderStatus: status });
        expectCanonicalEmailLinks(st, base);
        expect(st.html).toContain(`href="${trackUrl}"`);
        expect(st.text).toContain(`Track your order: ${trackUrl}`);
        expect(st.html).not.toContain(`${trackUrl}/`);
      }

      const delivered = await email.sendOrderStatusEmail({ ...baseOrder, orderStatus: 'delivered' });
      expectCanonicalEmailLinks(delivered, base);
      const cancelled = await email.sendOrderStatusEmail({ ...baseOrder, orderStatus: 'cancelled' });
      expectCanonicalEmailLinks(cancelled, base);
      const rejected = await email.sendOrderStatusEmail({ ...baseOrder, orderStatus: 'rejected' });
      expectCanonicalEmailLinks(rejected, base);
    });
  }

  it('storeBaseUrl/storePageUrl normalize origins and never return localhost, http:// or paths', async () => {
    const { templates } = await loadModules({ ...PROD_ENV, NODE_ENV: 'development', APP_BASE_URL: 'https://www.zavrenowears.com/nested/path/?q=1#hash', FRONTEND_URL: 'http://localhost:3000' });
    expect(templates.storeBaseUrl()).toBe(CANONICAL_ORIGIN);
    expect(templates.storePageUrl('/track-order')).toBe(TRACK_ORDER_URL);
    expect(templates.storePageUrl('login')).toBe(`${CANONICAL_ORIGIN}/login`);
    expect(templates.safeUrl('http://localhost:3000/track-order')).toBe('');
    expect(templates.safeUrl('http://www.zavrenowears.com/track-order')).toBe('');
    expect(templates.safeUrl('https://www.zavrenowears.com/track-order')).toBe(TRACK_ORDER_URL);
  });

  it('forgotPassword (real auth.service.ts -> email.service.ts) builds canonical HTTPS reset links even when env URLs are localhost', async () => {
    for (const envOverrides of [
      { NODE_ENV: 'production', APP_BASE_URL: CANONICAL_ORIGIN, FRONTEND_URL: CANONICAL_ORIGIN },
      { NODE_ENV: 'development', APP_BASE_URL: 'http://localhost:3000', FRONTEND_URL: 'http://localhost:3000' },
      { NODE_ENV: 'test', APP_BASE_URL: '', FRONTEND_URL: 'http://127.0.0.1:5173' },
    ]) {
      mailMocks.sendMail.mockClear();
      authDbMocks.challengeCreate.mockClear();
      await loadModules({ ...PROD_ENV, ...envOverrides });
      const { forgotPassword } = await import('../src/services/auth.service.js');
      const { hashSha256 } = await import('../src/utils/crypto.js');

      const res = await forgotPassword('Amina@Example.test', '203.0.113.10');
      expect(res.message).toContain('If an account exists');
      expect(mailMocks.sendMail).toHaveBeenCalledTimes(1);

      const sent = mailMocks.sendMail.mock.calls[0][0] as { html: string; text: string; subject: string };
      expectCanonicalEmailLinks(sent, CANONICAL_ORIGIN);

      const match = sent.text.match(/Reset your ZAVRENO password: (https:\/\/[^\s]+)/);
      expect(match, `reset link in text for ${JSON.stringify(envOverrides)}`).toBeTruthy();
      const resetUrl = new URL(match![1]);
      expect(resetUrl.origin).toBe(CANONICAL_ORIGIN);
      expect(resetUrl.pathname).toBe('/reset-password');
      expect(resetUrl.searchParams.get('email')).toBe('amina@example.test');
      const token = resetUrl.searchParams.get('token');
      expect(token && token.length).toBeGreaterThan(20);

      // Exact reset URL appears in HTML CTA href (HTML-entity decoded), and token hash flow is unchanged.
      expect(extractHrefLinks(sent.html)).toContain(resetUrl.href);
      expect(authDbMocks.challengeCreate.mock.calls[0][0].hashedOtp).toBe(hashSha256(token!));
      expect(authDbMocks.challengeCreate.mock.calls[0][0].purpose).toBe('password_reset');
    }
  });
});

describe('shared template link helpers', () => {
  it('layout, ctaButton, inlineLink, and generic templates never emit localhost or non-HTTPS hrefs', async () => {
    const { templates } = await loadModules({ ...PROD_ENV, NODE_ENV: 'development', APP_BASE_URL: 'http://localhost:3000', FRONTEND_URL: 'http://localhost:3000' });

    expect(templates.ctaButton('http://localhost:3000/track-order', 'Track')).toBe('');
    expect(templates.ctaButton('https://www.zavrenowears.com/track-order', 'Track')).toContain(`href="${TRACK_ORDER_URL}"`);
    expect(templates.inlineLink('http://127.0.0.1:3000/login', 'Sign in')).toBe('Sign in');
    expect(templates.inlineLink('https://www.zavrenowears.com/login', 'Sign in')).toContain(`href="${CANONICAL_ORIGIN}/login"`);

    const html = templates.layout('Test', templates.otpEmail({ title: 'Code', intro: 'Hello', otp: '123456', minutes: 10 }) + templates.simpleEmail('Simple', ['Body text']));
    for (const href of extractHrefLinks(html)) {
      if (href.startsWith('mailto:')) continue;
      expect(href).toBe(CANONICAL_ORIGIN);
    }
    expect(html.toLowerCase()).not.toContain('localhost');
  });
});
