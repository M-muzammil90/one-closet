import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  refreshSession: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../src/services/auth.service.js', () => authMocks);

const admin = {
  _id: 'admin-id',
  name: 'ZAVRENO Admin',
  email: 'admin@zavreno.test',
  role: 'admin',
  emailVerified: true,
  accountStatus: 'active',
};

let controller: typeof import('../src/controllers/auth.controller.js');

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.post('/auth/login', controller.login);
  app.post('/auth/refresh', controller.refresh);
  app.post('/auth/logout', controller.logout);
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(error.statusCode || 500).json({ ok: false, error: { message: error.message } });
  });
  return app;
}

function cookiePair(setCookie: string[], name: string) {
  const cookie = setCookie.find((value) => value.startsWith(`${name}=`));
  if (!cookie) throw new Error(`Missing ${name} cookie`);
  return cookie.split(';', 1)[0];
}

describe('auth refresh cookie lifecycle', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    process.env.MONGODB_URI = 'mongodb://127.0.0.1/zavreno-test';
    process.env.FRONTEND_URL = 'https://www.zavrenowears.com';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters';
    process.env.COOKIE_SECRET = 'test-cookie-secret-at-least-16-characters';
    process.env.OTP_HASH_SECRET = 'test-otp-secret-independent-at-least-32-chars';
    process.env.CRON_SECRET = 'test-cron-secret-independent-at-least-32-chars';
    process.env.APP_BASE_URL = 'https://www.zavrenowears.com';
    process.env.EMAIL_PROVIDER = 'resend';
    process.env.EMAIL_API_KEY = 're_test_session_lifecycle';
    process.env.EMAIL_FROM_ADDRESS = 'auth-test@zavreno.test';
    controller = await import('../src/controllers/auth.controller.js');
  });

  beforeEach(() => vi.resetAllMocks());

  it('sets secure production cookies on admin login and refreshes the session after reload', async () => {
    authMocks.login.mockResolvedValue({ user: admin, accessToken: 'access-1', refreshToken: 'refresh-1' });
    authMocks.refreshSession.mockResolvedValue({ user: admin, accessToken: 'access-2', refreshToken: 'refresh-2' });
    const app = makeApp();

    const login = await request(app)
      .post('/auth/login')
      .set('Origin', 'https://www.zavrenowears.com')
      .send({ email: admin.email, password: 'valid-password' });

    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('admin');
    expect(login.body.data.accessToken).toBe('access-1');
    expect(login.headers['set-cookie']).toEqual(expect.arrayContaining([
      expect.stringContaining('mz_access=access-1;'),
      expect.stringContaining('mz_refresh=refresh-1;'),
    ]));
    for (const cookie of login.headers['set-cookie'] as string[]) {
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('SameSite=None');
    }
    expect((login.headers['set-cookie'] as string[]).find((cookie) => cookie.startsWith('mz_refresh=')))
      .toContain('Path=/api/v1/auth');

    const refresh = await request(app)
      .post('/auth/refresh')
      .set('Origin', 'https://www.zavrenowears.com')
      .set('Cookie', cookiePair(login.headers['set-cookie'], 'mz_refresh'));

    expect(refresh.status).toBe(200);
    expect(authMocks.refreshSession).toHaveBeenCalledWith('refresh-1');
    expect(refresh.body.data.user.role).toBe('admin');
    expect(refresh.body.data.accessToken).toBe('access-2');
    expect(refresh.headers['set-cookie']).toEqual(expect.arrayContaining([
      expect.stringContaining('mz_refresh=refresh-2;'),
    ]));
  });

  it('revokes and clears cookies on logout', async () => {
    authMocks.logout.mockResolvedValue({ ok: true });
    const app = makeApp();
    const logout = await request(app)
      .post('/auth/logout')
      .set('Origin', 'https://www.zavrenowears.com')
      .set('Cookie', 'mz_refresh=refresh-1');

    expect(logout.status).toBe(200);
    expect(authMocks.logout).toHaveBeenCalledWith('refresh-1');
    expect(logout.headers['set-cookie']).toEqual(expect.arrayContaining([
      expect.stringContaining('mz_access=;'),
      expect.stringContaining('mz_refresh=;'),
    ]));
  });

  it('clears an expired or revoked refresh cookie and returns 401', async () => {
    authMocks.refreshSession.mockRejectedValue({ statusCode: 401, message: 'Refresh session expired or revoked.' });
    const app = makeApp();
    const refresh = await request(app)
      .post('/auth/refresh')
      .set('Origin', 'https://www.zavrenowears.com')
      .set('Cookie', 'mz_refresh=expired-refresh');

    expect(refresh.status).toBe(401);
    expect(refresh.headers['set-cookie']).toEqual(expect.arrayContaining([
      expect.stringContaining('mz_refresh=;'),
    ]));
    expect((refresh.headers['set-cookie'] as string[]).find((cookie) => cookie.startsWith('mz_refresh=')))
      .toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  });
});
