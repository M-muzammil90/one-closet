import { afterEach, describe, expect, it, vi } from 'vitest';

describe('Resend email transport', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('sends the full message with a stable idempotency key and reports provider acceptance', async () => {
    vi.stubEnv('EMAIL_PROVIDER', 'resend');
    vi.stubEnv('EMAIL_API_KEY', 'test-send-only-key');
    vi.stubEnv('EMAIL_FROM_NAME', 'ZAVRENO');
    vi.stubEnv('EMAIL_FROM_ADDRESS', 'orders@example.test');
    vi.stubEnv('EMAIL_REPLY_TO', 'support@example.test');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: 'email-id' }), { status: 200 })));
    vi.resetModules();

    const mailer = await import('../src/config/mailer.js');
    const result = await mailer.sendMail({
      to: 'customer@example.test',
      subject: 'Order confirmed',
      html: '<p>Order confirmed</p>',
      text: 'Order confirmed',
      idempotencyKey: 'order:123:confirmation',
    });
    const request = (fetch as any).mock.calls[0];
    const headers = request[1].headers as Record<string, string>;
    const body = JSON.parse(request[1].body);

    expect(result).toMatchObject({ accepted: true, provider: 'resend', messageId: 'email-id' });
    expect(headers['Idempotency-Key']).toBe('order:123:confirmation');
    expect(body.reply_to).toBe('support@example.test');
    expect(body.text).toBe('Order confirmed');
  });

  it('marks provider server failures retryable without exposing response bodies', async () => {
    vi.stubEnv('EMAIL_PROVIDER', 'resend');
    vi.stubEnv('EMAIL_API_KEY', 'test-send-only-key');
    vi.stubEnv('EMAIL_FROM_NAME', 'ZAVRENO');
    vi.stubEnv('EMAIL_FROM_ADDRESS', 'orders@example.test');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('sensitive provider response', { status: 503 })));
    vi.resetModules();

    const mailer = await import('../src/config/mailer.js');
    await expect(mailer.sendMail({ to: 'customer@example.test', subject: 'Test', html: '<p>Test</p>', text: 'Test' }))
      .rejects.toMatchObject({ code: 'EMAIL_DELIVERY_RETRYABLE' });
  });

  it('retries network timeouts because provider acceptance is unknown', async () => {
    vi.stubEnv('EMAIL_PROVIDER', 'resend');
    vi.stubEnv('EMAIL_API_KEY', 'test-send-only-key');
    vi.stubEnv('EMAIL_FROM_NAME', 'ZAVRENO');
    vi.stubEnv('EMAIL_FROM_ADDRESS', 'orders@example.test');
    vi.stubGlobal('fetch', vi.fn(async () => { throw Object.assign(new Error('timeout'), { name: 'TimeoutError' }); }));
    vi.resetModules();

    const mailer = await import('../src/config/mailer.js');
    await expect(mailer.sendMail({ to: 'customer@example.test', subject: 'Test', html: '<p>Test</p>', text: 'Test', idempotencyKey: 'event-1' }))
      .rejects.toMatchObject({ code: 'EMAIL_DELIVERY_RETRYABLE' });
  });

  it('uses the configured brand display name when a legacy sender address is present', async () => {
    vi.stubEnv('EMAIL_PROVIDER', 'resend');
    vi.stubEnv('EMAIL_API_KEY', 'test-send-only-key');
    vi.stubEnv('EMAIL_FROM_NAME', 'ZAVRÉNO');
    vi.stubEnv('EMAIL_FROM', 'Old Display <sender@example.test>');
    vi.stubEnv('EMAIL_FROM_ADDRESS', '');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: 'email-id' }), { status: 200 })));
    vi.resetModules();

    const mailer = await import('../src/config/mailer.js');
    await mailer.sendMail({ to: 'customer@example.test', subject: 'Status update', html: '<p>Shipped</p>', text: 'Shipped' });
    const request = (fetch as any).mock.calls[0];
    expect(JSON.parse(request[1].body).from).toBe('"ZAVRÉNO" <sender@example.test>');
  });
});
