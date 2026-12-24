import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isAuthorizedOutboxRequest: vi.fn(),
  processEmailOutboxBatch: vi.fn(),
}));

vi.mock('../src/services/emailOutbox.service.js', () => mocks);

import internalRoutes from '../src/routes/internal.routes.js';

const app = express().use('/api/v1/internal', internalRoutes);

describe('internal email outbox route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.isAuthorizedOutboxRequest.mockImplementation((header) => header === 'Bearer test-secret');
    mocks.processEmailOutboxBatch.mockResolvedValue({ acceptedByProvider: 0, retried: 0, permanentlyFailed: 0 });
  });

  it('rejects missing or invalid authorization without processing work', async () => {
    await request(app).get('/api/v1/internal/email-outbox').expect(401);
    await request(app).post('/api/v1/internal/email-outbox').set('Authorization', 'Bearer wrong').expect(401);
    expect(mocks.processEmailOutboxBatch).not.toHaveBeenCalled();
  });

  it('accepts Vercel Cron GET and bounds each invocation to one item', async () => {
    await request(app).get('/api/v1/internal/email-outbox').set('Authorization', 'Bearer test-secret').expect(200);
    expect(mocks.processEmailOutboxBatch).toHaveBeenCalledWith(1);
  });
});
