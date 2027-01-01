import { Router } from 'express';
import { ACCOUNT_STATUSES, BLOOD_TYPES, GENDERS } from '../../../shared/options.js';
import { query, transaction } from '../db.js';
import { ApiError, notFound } from '../lib/errors.js';
import { readList } from '../lib/list.js';
import { deleteRecord, insertRecord, lockRecord, readHistory, updateRecord } from '../lib/records.js';
import { readId, validate } from '../lib/validate.js';

const fields = {
  first_name: { type: 'text', required: true, max: 80 },
  last_name: { type: 'text', required: true, max: 80 },
  email: { type: 'email', required: true },
  phone: { type: 'phone', required: true },
  second_phone: { type: 'phone' },
  date_of_birth: { type: 'date', past: true },
  gender: { type: 'choice', options: GENDERS },
  address: { type: 'text' },
  city: { type: 'text', max: 80 },
  country: { type: 'text', max: 80 },
  blood_type: { type: 'choice', options: BLOOD_TYPES },
  allergies: { type: 'text', max: 1000 },
  medical_notes: { type: 'text', max: 5000 },
  emergency_contact_name: { type: 'text', max: 160 },
  emergency_contact_phone: { type: 'phone' },
  insurance_provider: { type: 'text', max: 120 },
  insurance_policy_number: { type: 'text', max: 60 },
  status: { type: 'choice', options: ACCOUNT_STATUSES, required: true, default: 'Active' },
  owner_id: { type: 'id' },
};

const select = `a.*, a.first_name || ' ' || a.last_name AS name, o.first_name || ' ' || o.last_name AS owner_name,
  cb.first_name || ' ' || cb.last_name AS created_by_name, ub.first_name || ' ' || ub.last_name AS updated_by_name`;
const from = `FROM accounts a LEFT JOIN users o ON o.id = a.owner_id
  LEFT JOIN users cb ON cb.id = a.created_by LEFT JOIN users ub ON ub.id = a.updated_by`;

async function readAccount(id) {
  const { rows } = await query(`SELECT ${select} ${from} WHERE a.id = $1`, [id]);
  if (!rows[0]) throw notFound('Account');
  return rows[0];
}

async function checkOwner(db, ownerId) {
  if (!ownerId) return;
  const { rows } = await db.query('SELECT is_active FROM users WHERE id = $1', [ownerId]);
  if (!rows[0]?.is_active) {
    throw new ApiError(400, 'Please fix the highlighted fields.', { owner_id: 'Choose an active user.' });
  }
}

export const accounts = Router();

accounts.get('/', async (req, res) => {
  res.json(await readList(req.query, {
    select,
    from,
    search: ['a.first_name', 'a.last_name', 'a.email', 'a.phone', 'a.account_number'],
    filters: { status: (p) => `a.status = ${p}`, owner_id: (p) => `a.owner_id::text = ${p}` },
    sorts: { name: 'lower(a.last_name)', account_number: 'a.id', email: 'a.email', city: 'lower(a.city)', status: 'a.status', created_at: 'a.created_at' },
    defaultSort: 'name:asc',
  }));
});

accounts.get('/:id', async (req, res) => res.json(await readAccount(readId(req.params.id))));
accounts.get('/:id/history', async (req, res) => res.json(await readHistory('accounts', readId(req.params.id))));

// The person who creates the account owns it, unless they choose someone else.
accounts.post('/', async (req, res) => {
  const values = validate(req.body, fields);
  values.owner_id ??= req.user.id;
  const account = await transaction(async (db) => {
    await checkOwner(db, values.owner_id);
    return insertRecord(db, 'accounts', values, req.user.id);
  });
  res.status(201).json(await readAccount(account.id));
});

accounts.patch('/:id', async (req, res) => {
  const id = readId(req.params.id);
  const values = validate(req.body, fields, { partial: true });
  await transaction(async (db) => {
    const before = await lockRecord(db, 'accounts', id);
    if (!before) throw notFound('Account');
    if (values.owner_id !== before.owner_id) await checkOwner(db, values.owner_id);
    await updateRecord(db, 'accounts', before, values, req.user.id);
  });
  res.json(await readAccount(id));
});

// An account with appointments is deactivated, so the appointments stay.
accounts.delete('/:id', async (req, res) => {
  const id = readId(req.params.id);
  const result = await transaction(async (db) => {
    const account = await lockRecord(db, 'accounts', id);
    if (!account) throw notFound('Account');
    const { rows } = await db.query('SELECT 1 FROM appointments WHERE account_id = $1 LIMIT 1', [id]);
    if (!rows.length) {
      await deleteRecord(db, 'accounts', account, req.user.id);
      return { deleted: true };
    }
    await updateRecord(db, 'accounts', account, { status: 'Inactive' }, req.user.id);
    return { deactivated: true, message: 'This account has appointments, so it was made inactive instead of deleted.' };
  });
  res.json(result);
});
