import { Router } from 'express';
import { DEFAULT_MINUTES, SPECIALTIES } from '../../../shared/options.js';
import { pool, query, transaction } from '../db.js';
import { notFound } from '../lib/errors.js';
import { readList } from '../lib/list.js';
import { deleteRecord, insertRecord, lockRecord, readHistory, updateRecord } from '../lib/records.js';
import { readId, validate } from '../lib/validate.js';
import { requireAdmin } from '../middleware/auth.js';
import { freeTimes } from '../services/bookingRules.js';

const fields = {
  first_name: { type: 'text', required: true, max: 80 },
  last_name: { type: 'text', required: true, max: 80 },
  email: { type: 'email', required: true },
  phone: { type: 'phone' },
  license_number: { type: 'text', required: true, max: 50 },
  specialty: { type: 'choice', options: SPECIALTIES, required: true },
  years_of_experience: { type: 'number', whole: true, max: 80 },
  consultation_fee: { type: 'number', max: 10000000 },
  room: { type: 'text', max: 50 },
  bio: { type: 'text', max: 2000 },
  is_active: { type: 'yesno', required: true, default: true },
};

const select = `d.*, d.first_name || ' ' || d.last_name AS name,
  cb.first_name || ' ' || cb.last_name AS created_by_name, ub.first_name || ' ' || ub.last_name AS updated_by_name`;
const from = `FROM doctors d LEFT JOIN users cb ON cb.id = d.created_by LEFT JOIN users ub ON ub.id = d.updated_by`;

async function readDoctor(id) {
  const { rows } = await query(`SELECT ${select} ${from} WHERE d.id = $1`, [id]);
  if (!rows[0]) throw notFound('Doctor');
  return rows[0];
}

export const doctors = Router();

doctors.get('/', async (req, res) => {
  res.json(await readList(req.query, {
    select,
    from,
    search: ['d.first_name', 'd.last_name', 'd.email', 'd.specialty', 'd.license_number'],
    filters: { specialty: (p) => `d.specialty = ${p}`, is_active: (p) => `d.is_active::text = ${p}` },
    sorts: { name: 'lower(d.last_name)', specialty: 'd.specialty', room: 'd.room', consultation_fee: 'd.consultation_fee', created_at: 'd.created_at' },
    defaultSort: 'name:asc',
  }));
});

doctors.get('/:id', async (req, res) => res.json(await readDoctor(readId(req.params.id))));
doctors.get('/:id/history', async (req, res) => res.json(await readHistory('doctors', readId(req.params.id))));

doctors.get('/:id/free-times', async (req, res) => {
  const { date, minutes, account_id: accountId, ignore } = validate(req.query, {
    date: { type: 'date', required: true },
    minutes: { type: 'number', whole: true, min: 5, max: 600, default: DEFAULT_MINUTES },
    account_id: { type: 'id' },
    ignore: { type: 'id' },
  });
  const doctorId = readId(req.params.id);
  res.json({ times: await freeTimes(pool, { doctorId, accountId, date, minutes, ignoreId: ignore }) });
});

doctors.post('/', requireAdmin, async (req, res) => {
  const values = validate(req.body, fields);
  const doctor = await transaction((db) => insertRecord(db, 'doctors', values, req.user.id));
  res.status(201).json(await readDoctor(doctor.id));
});

doctors.patch('/:id', requireAdmin, async (req, res) => {
  const id = readId(req.params.id);
  const values = validate(req.body, fields, { partial: true });
  await transaction(async (db) => {
    const before = await lockRecord(db, 'doctors', id);
    if (!before) throw notFound('Doctor');
    await updateRecord(db, 'doctors', before, values, req.user.id);
  });
  res.json(await readDoctor(id));
});

// A doctor with appointments is deactivated, so the appointments stay.
doctors.delete('/:id', requireAdmin, async (req, res) => {
  const id = readId(req.params.id);
  const result = await transaction(async (db) => {
    const doctor = await lockRecord(db, 'doctors', id);
    if (!doctor) throw notFound('Doctor');
    const { rows } = await db.query('SELECT 1 FROM appointments WHERE doctor_id = $1 LIMIT 1', [id]);
    if (!rows.length) {
      await deleteRecord(db, 'doctors', doctor, req.user.id);
      return { deleted: true };
    }
    await updateRecord(db, 'doctors', doctor, { is_active: false }, req.user.id);
    return { deactivated: true, message: 'This doctor has appointments, so they were deactivated instead of deleted.' };
  });
  res.json(result);
});
