import { describe, expect, it } from 'vitest';
import { OtpRateLimit } from '../src/models/OtpRateLimit.js';
import { EmailOutbox } from '../src/models/EmailOutbox.js';
import { CheckoutIntent } from '../src/models/CheckoutIntent.js';

describe('email and checkout index definitions', () => {
  it('uses a separate TTL key to avoid conflicting with existing rate window indexes', () => {
    const indexes = OtpRateLimit.schema.indexes();
    expect(indexes.filter(([keys]) => Object.keys(keys).join(',') === 'windowExpiresAt')).toHaveLength(1);
    expect(indexes).toContainEqual([
      { createdAt: 1 },
      expect.objectContaining({ expireAfterSeconds: 86_400, name: 'otpRateLimit_createdAt_ttl' }),
    ]);
  });

  it('keeps unique outbox events and checkout expiry indexes declared', () => {
    expect(EmailOutbox.schema.indexes()).toContainEqual([
      { eventKey: 1 },
      expect.objectContaining({ unique: true }),
    ]);
    expect(CheckoutIntent.schema.indexes()).toContainEqual([
      { expiresAt: 1 },
      expect.objectContaining({ expireAfterSeconds: 0 }),
    ]);
  });
});
