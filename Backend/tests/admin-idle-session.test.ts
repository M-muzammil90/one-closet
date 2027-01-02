import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { app } from '../src/app.js';
import { connectDb } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { RefreshSession } from '../src/models/RefreshSession.js';
import { EmailOtpChallenge } from '../src/models/EmailOtpChallenge.js';
import { signAccessToken, verifyAccessToken, verifyRefreshToken } from '../src/utils/tokens.js';
import { hashSha256 } from '../src/utils/crypto.js';
import { adminUpdateCustomer } from '../src/services/order.service.js';

function extractCookie(setCookie: string[] | undefined, name: string): string {
  const match = (setCookie || []).find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';', 1)[0];
}

function cookieValue(cookiePair: string): string {
  return cookiePair.slice(cookiePair.indexOf('=') + 1);
}

describe('Admin idle session timeout & backend session security', () => {
  const password = 'StrongPassword123!';
  let adminUser: any;
  let customerUser: any;

  beforeAll(async () => {
    await connectDb();
  });

  afterAll(async () => {
    delete process.env.ADMIN_IDLE_TIMEOUT_MS;
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    process.env.ADMIN_IDLE_TIMEOUT_MS = '1800000';
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      EmailOtpChallenge.deleteMany({}),
    ]);
    const passwordHash = await bcrypt.hash(password, 10);
    adminUser = await User.create({
      name: 'Admin User',
      email: 'admin-sec@zevrano.test',
      normalizedEmail: 'admin-sec@zevrano.test',
      passwordHash,
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
    });
    customerUser = await User.create({
      name: 'Customer User',
      email: 'customer-sec@zevrano.test',
      normalizedEmail: 'customer-sec@zevrano.test',
      passwordHash,
      role: 'customer',
      accountStatus: 'active',
      emailVerified: true,
    });
  });

  it('admin login creates a RefreshSession with sid and accessToken contains the matching sid', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: adminUser.email, password });

    expect(res.status).toBe(200);
    const accessToken = res.body.data.accessToken as string;
    const refreshCookie = extractCookie(res.headers['set-cookie'], 'mz_refresh');
    const refreshToken = cookieValue(refreshCookie);

    const accessPayload = verifyAccessToken(accessToken);
    const refreshPayload = verifyRefreshToken(refreshToken);

    expect(accessPayload.sid).toBeTruthy();
    expect(accessPayload.sid).toBe(refreshPayload.sid);
    expect(accessPayload.sub).toBe(String(adminUser._id));
    expect(accessPayload.role).toBe('admin');

    const stored = await RefreshSession.findOne({ sessionId: accessPayload.sid });
    expect(stored).toBeTruthy();
    expect(stored!.revokedAt).toBeNull();
    expect(stored!.lastActivityAt).toBeInstanceOf(Date);
  });

  it('admin refresh succeeds while session is active and does not reset lastActivityAt', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: adminUser.email, password });

    const refreshCookie1 = extractCookie(login.headers['set-cookie'], 'mz_refresh');
    const { sid } = verifyAccessToken(login.body.data.accessToken);
    const staleDate = new Date(Date.now() - 5 * 60 * 1000);
    await RefreshSession.updateOne({ sessionId: sid }, { $set: { lastActivityAt: staleDate } });

    const refresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie1);

    expect(refresh.status).toBe(200);
    expect(refresh.body.data.accessToken).toBeTruthy();
    const after = await RefreshSession.findOne({ sessionId: sid });
    expect(after!.lastActivityAt.getTime()).toBe(staleDate.getTime());
  });

  it('admin protected API requests and refresh fail after idle timeout, and expired sessions cannot be revived', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: adminUser.email, password });

    const accessToken = login.body.data.accessToken as string;
    const refreshCookie = extractCookie(login.headers['set-cookie'], 'mz_refresh');
    const { sid } = verifyAccessToken(accessToken);

    // Simulate 31 minutes of inactivity in MongoDB
    await RefreshSession.updateOne(
      { sessionId: sid },
      { $set: { lastActivityAt: new Date(Date.now() - 31 * 60 * 1000) } }
    );

    const protectedRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(protectedRes.status).toBe(401);
    expect(protectedRes.body.error.code).toBe('ADMIN_SESSION_IDLE_EXPIRED');

    // Refresh must also fail and never revive the expired session
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(401);
    expect(refreshRes.body.error.code).toBe('INVALID_REFRESH');

    // Activity endpoint must not revive an expired/revoked session
    const activityRes = await request(app)
      .post('/api/v1/auth/activity')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(activityRes.status).toBe(401);
  });

  it('admin activity endpoint updates lastActivityAt when session is active', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: adminUser.email, password });

    const accessToken = login.body.data.accessToken as string;
    const { sid } = verifyAccessToken(accessToken);
    const oldActive = new Date(Date.now() - 2 * 60 * 1000);
    await RefreshSession.updateOne({ sessionId: sid }, { $set: { lastActivityAt: oldActive } });

    const act = await request(app)
      .post('/api/v1/auth/activity')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(act.status).toBe(200);
    expect(act.body.data.recorded).toBe(true);
    const updated = await RefreshSession.findOne({ sessionId: sid });
    expect(updated!.lastActivityAt.getTime()).toBeGreaterThan(oldActive.getTime());
  });

  it('rejects revoked refresh tokens, detects replay outside grace window, and rejects invalid sids', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: adminUser.email, password });

    const refreshCookie1 = extractCookie(login.headers['set-cookie'], 'mz_refresh');
    const { sid } = verifyAccessToken(login.body.data.accessToken);

    // Rotate once
    const rot1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie1);
    expect(rot1.status).toBe(200);
    const refreshCookie2 = extractCookie(rot1.headers['set-cookie'], 'mz_refresh');

    // Age rotatedAt past the 5s concurrent grace window so reusing refreshCookie1 is a replay
    await RefreshSession.updateOne(
      { sessionId: sid },
      { $set: { rotatedAt: new Date(Date.now() - 10_000) } }
    );

    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie1);
    expect(replay.status).toBe(401);

    // Compromised session must now be revoked, so even refreshCookie2 is rejected
    const afterReplay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie2);
    expect(afterReplay.status).toBe(401);

    // Invalid/forged sid in access token must be rejected
    const forged = signAccessToken({ sub: String(adminUser._id), sid: 'non-existent-sid', role: 'admin' });
    const forgedRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${forged}`);
    expect(forgedRes.status).toBe(401);
  });

  it('customer refresh and API access are NOT affected by admin idle timeout', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: customerUser.email, password });

    expect(login.status).toBe(200);
    const accessToken = login.body.data.accessToken as string;
    const refreshCookie = extractCookie(login.headers['set-cookie'], 'mz_refresh');
    const { sid } = verifyAccessToken(accessToken);

    // Set customer lastActivityAt to 2 hours ago (well beyond 30 min admin timeout)
    await RefreshSession.updateOne(
      { sessionId: sid },
      { $set: { lastActivityAt: new Date(Date.now() - 120 * 60 * 1000) } }
    );

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(200);
  });

  it('manual logout, password reset, and account deactivation/role change revoke active sessions', async () => {
    // 1. Manual logout revokes session (both access and refresh stop working)
    const l1 = await request(app).post('/api/v1/auth/login').send({ email: adminUser.email, password });
    const access1 = l1.body.data.accessToken as string;
    const refresh1 = extractCookie(l1.headers['set-cookie'], 'mz_refresh');

    const out = await request(app).post('/api/v1/auth/logout').set('Cookie', refresh1);
    expect(out.status).toBe(200);

    const meAfterLogout = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${access1}`);
    expect(meAfterLogout.status).toBe(401);
    const refreshAfterLogout = await request(app).post('/api/v1/auth/refresh').set('Cookie', refresh1);
    expect(refreshAfterLogout.status).toBe(401);

    // 2. Password reset revokes existing sessions
    const l2 = await request(app).post('/api/v1/auth/login').send({ email: customerUser.email, password });
    const custRefresh = extractCookie(l2.headers['set-cookie'], 'mz_refresh');
    const resetToken = 'valid-reset-token-1234567890';
    await EmailOtpChallenge.create({
      email: customerUser.email,
      purpose: 'password_reset',
      hashedOtp: hashSha256(resetToken),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      resendAvailableAt: new Date(),
    });
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email: customerUser.email, token: resetToken, password: 'NewStrongPassword123!' });
    expect(resetRes.status).toBe(200);
    const refreshAfterReset = await request(app).post('/api/v1/auth/refresh').set('Cookie', custRefresh);
    expect(refreshAfterReset.status).toBe(401);

    // 3. Deactivating an account revokes its sessions
    const l3 = await request(app).post('/api/v1/auth/login').send({ email: customerUser.email, password: 'NewStrongPassword123!' });
    const custAccess3 = l3.body.data.accessToken as string;
    const custRefresh3 = extractCookie(l3.headers['set-cookie'], 'mz_refresh');

    await adminUpdateCustomer(String(customerUser._id), { accountStatus: 'suspended' }, String(adminUser._id));
    const meSuspended = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${custAccess3}`);
    expect(meSuspended.status).toBe(401);
    const refreshSuspended = await request(app).post('/api/v1/auth/refresh').set('Cookie', custRefresh3);
    expect(refreshSuspended.status).toBe(401);
  });
});
