import { ADMIN } from '../../../shared/options.js';
import { config } from '../config.js';
import { query } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { hashToken, newToken } from '../lib/password.js';

const COOKIE = 'clinic_session';
const HOURS = 12;

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.appUrl.startsWith('https://'),
  path: '/',
};

function readCookie(req) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE) return value;
  }
  return null;
}

export async function startSession(res, userId) {
  const token = newToken();
  await query('DELETE FROM sessions WHERE expires_at < now()');
  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(hours => $3))`,
    [hashToken(token), userId, HOURS],
  );
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: HOURS * 60 * 60 * 1000 });
}

export async function endSession(req, res) {
  const token = readCookie(req);
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
  res.clearCookie(COOKIE, cookieOptions);
}

// Finds who is logged in. The role is read from the database on every request,
// so a role change or deactivation works right away.
export async function requireLogin(req, res, next) {
  const token = readCookie(req);
  if (token) {
    const { rows } = await query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active`,
      [hashToken(token)],
    );
    if (rows[0]) {
      req.user = rows[0];
      req.sessionHash = hashToken(token);
      return next();
    }
  }
  throw new ApiError(401, 'Please log in.');
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== ADMIN) throw new ApiError(403, 'Only a system admin can do this.');
  next();
}
