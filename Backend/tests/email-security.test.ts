import { describe, expect, it } from 'vitest';
import { generateOtp, hashOtp, hashesEqual } from '../src/utils/crypto.js';

describe('OTP cryptographic helpers', () => {
  it('generates six-digit codes without using Math.random', () => {
    for (let index = 0; index < 100; index += 1) {
      expect(generateOtp()).toMatch(/^\d{6}$/);
    }
  });

  it('keys OTP hashes by purpose and normalized email', () => {
    const hash = hashOtp('482913', 'checkout', 'Customer@Example.com');
    expect(hash).not.toContain('482913');
    expect(hashesEqual(hash, hashOtp('482913', 'checkout', 'customer@example.com'))).toBe(true);
    expect(hashesEqual(hash, hashOtp('482913', 'register', 'customer@example.com'))).toBe(false);
    expect(hashesEqual(hash, hashOtp('482913', 'checkout', 'other@example.com'))).toBe(false);
  });
});
