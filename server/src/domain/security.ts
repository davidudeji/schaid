import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

const COMMON_PASSWORDS = new Set([
  'password1234',
  'password12345',
  '123456789012',
  'qwerty123456',
  'admin1234567',
  'letmein12345',
  'welcome12345',
  'schaid123456',
]);

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 12) {
    return 'Password must be at least 12 characters long.';
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return 'Password is too common. Choose a stronger password.';
  }
  return null;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function signDownloadUrl(
  fileId: string,
  institutionId: string,
  secret: string,
  ttlSeconds = 300,
  nowMs = Date.now(),
): { expiresAt: number; signature: string } {
  const expiresAt = Math.floor(nowMs / 1000) + ttlSeconds;
  const payload = `${institutionId}:${fileId}:${expiresAt}`;
  const signature = createHmac('sha256', secret).update(payload).digest('hex');
  return { expiresAt, signature };
}

export function verifyDownloadUrl(
  fileId: string,
  institutionId: string,
  expiresAt: number,
  signature: string,
  secret: string,
  nowMs = Date.now(),
): boolean {
  const nowSec = Math.floor(nowMs / 1000);
  if (nowSec > expiresAt) {
    return false;
  }
  const payload = `${institutionId}:${fileId}:${expiresAt}`;
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  const actualBuf = Buffer.from(signature, 'hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function neutralizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
