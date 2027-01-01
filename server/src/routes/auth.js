import { Router } from 'express';
import { config } from '../config.js';
import { query, transaction } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { checkPassword, checkPasswordStrength, hashPassword, hashToken } from '../lib/password.js';
import { validate } from '../lib/validate.js';
import { endSession, requireLogin, startSession } from '../middleware/auth.js';
import { limitTries } from '../middleware/security.js';
import { sendsEmail, sendSoon } from '../services/emailQueue.js';
import { sendPasswordLink } from '../services/passwordLinks.js';

export const auth = Router();

const loginLimit = limitTries({
  max: 10,
  minutes: 15,
  key: (req) => `${req.ip} ${String(req.body?.email).trim().toLowerCase()}`,
});
const linkLimit = limitTries({ max: 10, minutes: 15, key: (req) => req.ip });

auth.post('/login', loginLimit, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200) {
    throw new ApiError(400, 'Enter your email and password.');
  }
  const { rows: [user] } = await query('SELECT * FROM users WHERE lower(email) = $1', [email.trim().toLowerCase()]);
  const correct = await checkPassword(password, user?.password_hash);
  if (!correct) throw new ApiError(401, 'Wrong email or password.');
  // Only shown after the right password, so strangers can't find out who has a login.
  if (!user.is_active) throw new ApiError(403, 'User is inactive.');

  req.clearTries();
  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
  await startSession(res, user.id);
  res.json({ ok: true });
});

auth.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

auth.get('/me', requireLogin, (req, res) => {
  res.json({ user: req.user, clinic: { name: config.clinicName, timezone: config.timezone, sendsEmail } });
});

// Always gives the same answer, so nobody can use it to find out who has an account.
auth.post('/forgot-password', linkLimit, async (req, res) => {
  const { email } = validate(req.body, { email: { type: 'email', required: true } });
  const { rows: [user] } = await query('SELECT * FROM users WHERE lower(email) = $1 AND is_active', [email]);
  if (user) {
    await transaction((db) => sendPasswordLink(db, user));
    sendSoon();
  }
  res.json({ ok: true });
});

auth.post('/set-password', linkLimit, async (req, res) => {
  const { token, password } = req.body ?? {};
  checkPasswordStrength(password);
  const passwordHash = await hashPassword(password);
  await transaction(async (db) => {
    const { rows: [link] } = await db.query(
      'DELETE FROM password_tokens WHERE token_hash = $1 AND expires_at > now() RETURNING user_id',
      [hashToken(String(token))],
    );
    if (!link) throw new ApiError(400, 'This link is no longer valid. Please ask for a new one.');
    await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [link.user_id, passwordHash]);
    await db.query('DELETE FROM sessions WHERE user_id = $1', [link.user_id]);
  });
  res.json({ ok: true });
});
