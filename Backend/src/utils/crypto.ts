import crypto from 'crypto';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashSha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function slugifyText(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function safeString(v: unknown): string {
  return typeof v === 'string' ? v : '';
}
