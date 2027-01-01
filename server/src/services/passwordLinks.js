import { hashToken, newToken } from '../lib/password.js';
import { queueEmail } from './emailQueue.js';
import { passwordEmail } from './emailTemplates.js';

// For someone who forgot their password. The link works for 1 hour.
export async function sendPasswordLink(db, user) {
  const token = newToken();
  await db.query('DELETE FROM password_tokens WHERE user_id = $1 OR expires_at < now()', [user.id]);
  await db.query(
    `INSERT INTO password_tokens (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + interval '1 hour')`,
    [hashToken(token), user.id],
  );
  await queueEmail(db, { to: user.email, kind: 'reset', ...passwordEmail(user, token) });
}
