import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ApiError } from './errors.js';

const scryptAsync = promisify(scrypt);
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64, COST);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

const nobody = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

// Without a saved hash it still does the same work, so the time taken
// doesn't show whether an email has an account.
export async function checkPassword(password, saved) {
  const [salt, key] = (saved || nobody).split(':').map((part) => Buffer.from(part, 'hex'));
  const given = await scryptAsync(password, salt, 64, COST);
  return timingSafeEqual(given, key) && Boolean(saved);
}

export function checkPasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) {
    throw new ApiError(400, 'Please fix the highlighted fields.', {
      password: 'Use between 10 and 200 characters.',
    });
  }
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
