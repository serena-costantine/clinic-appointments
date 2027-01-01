import { Router } from 'express';
import { ADMIN, ROLES } from '../../../shared/options.js';
import { query, transaction } from '../db.js';
import { ApiError, notFound } from '../lib/errors.js';
import { readList } from '../lib/list.js';
import { hashPassword } from '../lib/password.js';
import { deleteRecord, insertRecord, lockRecord, readHistory, updateRecord } from '../lib/records.js';
import { readId, validate } from '../lib/validate.js';
import { requireAdmin } from '../middleware/auth.js';

const fields = {
  first_name: { type: 'text', required: true, max: 80 },
  last_name: { type: 'text', required: true, max: 80 },
  email: { type: 'email', required: true },
  phone: { type: 'phone' },
  role: { type: 'choice', options: ROLES, required: true, default: 'Regular User' },
  is_active: { type: 'yesno', required: true, default: true },
  password: { type: 'password', required: true },
};
// When editing, an empty password means: keep the old one.
const editFields = { ...fields, password: { type: 'password' } };

async function hideText({ password, ...values }) {
  return password ? { ...values, password_hash: await hashPassword(password) } : values;
}

// password_hash is never in this list, so it can never be sent out.
const select = `u.id, u.first_name, u.last_name, u.first_name || ' ' || u.last_name AS name, u.email, u.phone,
  u.role, u.is_active, u.last_login_at, u.created_at, u.updated_at,
  cb.first_name || ' ' || cb.last_name AS created_by_name, ub.first_name || ' ' || ub.last_name AS updated_by_name`;
const from = `FROM users u LEFT JOIN users cb ON cb.id = u.created_by LEFT JOIN users ub ON ub.id = u.updated_by`;

async function readUser(id) {
  const { rows } = await query(`SELECT ${select} ${from} WHERE u.id = $1`, [id]);
  if (!rows[0]) throw notFound('User');
  return rows[0];
}

// Locks all active admins first, so two admins can't remove each other at the same moment.
async function keepOneAdmin(db, user) {
  const { rows } = await db.query(
    'SELECT id FROM users WHERE role = $1 AND is_active ORDER BY id FOR UPDATE', [ADMIN],
  );
  if (rows.length === 1 && rows[0].id === user.id) {
    throw new ApiError(409, 'This is the last active system admin. Make someone else an admin first.');
  }
}

export const users = Router();

users.get('/', async (req, res) => {
  res.json(await readList(req.query, {
    select,
    from,
    search: ['u.first_name', 'u.last_name', 'u.email', 'u.phone'],
    filters: { role: (p) => `u.role = ${p}`, is_active: (p) => `u.is_active::text = ${p}` },
    sorts: { name: 'lower(u.last_name)', email: 'u.email', role: 'u.role', last_login_at: 'u.last_login_at', created_at: 'u.created_at' },
    defaultSort: 'name:asc',
  }));
});

users.get('/:id', async (req, res) => res.json(await readUser(readId(req.params.id))));

users.get('/:id/history', requireAdmin, async (req, res) => {
  res.json(await readHistory('users', readId(req.params.id)));
});

users.post('/', requireAdmin, async (req, res) => {
  const values = await hideText(validate(req.body, fields));
  const user = await transaction((db) => insertRecord(db, 'users', values, req.user.id));
  res.status(201).json(await readUser(user.id));
});

users.patch('/:id', requireAdmin, async (req, res) => {
  const id = readId(req.params.id);
  const values = await hideText(validate(req.body, editFields, { partial: true }));
  await transaction(async (db) => {
    const removesAdmin = (values.role && values.role !== ADMIN) || values.is_active === false;
    if (removesAdmin) await keepOneAdmin(db, { id });
    const before = await lockRecord(db, 'users', id);
    if (!before) throw notFound('User');
    await updateRecord(db, 'users', before, values, req.user.id);
    if (values.password_hash) {
      // Log this user out everywhere, except here when admins change their own password.
      await db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [id, req.sessionHash]);
      await db.query('DELETE FROM password_tokens WHERE user_id = $1', [id]);
    }
    if (values.is_active === false) await db.query('DELETE FROM sessions WHERE user_id = $1', [id]);
  });
  res.json(await readUser(id));
});

// A user who already worked on records is deactivated, so the history keeps their name.
users.delete('/:id', requireAdmin, async (req, res) => {
  const id = readId(req.params.id);
  if (id === req.user.id) throw new ApiError(409, "You can't delete your own user.");
  const result = await transaction(async (db) => {
    await keepOneAdmin(db, { id });
    const user = await lockRecord(db, 'users', id);
    if (!user) throw notFound('User');
    const { rows: [{ used }] } = await db.query(
      `SELECT EXISTS (SELECT 1 FROM change_log WHERE user_id = $1)
           OR EXISTS (SELECT 1 FROM accounts WHERE owner_id = $1) AS used`,
      [id],
    );
    if (!used) {
      await deleteRecord(db, 'users', user, req.user.id);
      return { deleted: true };
    }
    await updateRecord(db, 'users', user, { is_active: false }, req.user.id);
    await db.query('DELETE FROM sessions WHERE user_id = $1', [id]);
    return { deactivated: true, message: 'This user has history, so they were deactivated instead of deleted.' };
  });
  res.json(result);
});
