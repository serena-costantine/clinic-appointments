import { Router } from 'express';
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES, NEW_APPOINTMENT_STATUSES } from '../../../shared/options.js';
import { pool, query, transaction } from '../db.js';
import { notFound } from '../lib/errors.js';
import { readList } from '../lib/list.js';
import { deleteRecord, insertRecord, lockRecord, readHistory, updateRecord } from '../lib/records.js';
import { readId, validate } from '../lib/validate.js';
import { emailAboutChange } from '../services/appointmentEmails.js';
import { checkActive, checkOverlap, checkTime, clinicNow } from '../services/bookingRules.js';
import { sendSoon } from '../services/emailQueue.js';

const fields = {
  account_id: { type: 'id', required: true },
  doctor_id: { type: 'id', required: true },
  date: { type: 'date', required: true },
  start_time: { type: 'time', required: true },
  end_time: { type: 'time', required: true },
  type: { type: 'choice', options: APPOINTMENT_TYPES, required: true, default: 'Consultation' },
  status: { type: 'choice', options: APPOINTMENT_STATUSES, required: true, default: 'Scheduled' },
  reason: { type: 'text', max: 500 },
  notes: { type: 'text', max: 5000 },
  cancellation_reason: { type: 'text', max: 500 },
};
const newFields = { ...fields, status: { ...fields.status, options: NEW_APPOINTMENT_STATUSES } };

const select = `p.id, p.appointment_number, p.account_id, p.doctor_id, p.type, p.status, p.reason, p.notes,
  p.cancellation_reason, p.created_at, p.updated_at,
  to_char(p.starts_at, 'YYYY-MM-DD') AS date, to_char(p.starts_at, 'HH24:MI') AS start_time,
  to_char(p.ends_at, 'HH24:MI') AS end_time,
  a.first_name || ' ' || a.last_name AS account_name, a.email AS account_email, a.phone AS account_phone,
  d.first_name || ' ' || d.last_name AS doctor_name, d.email AS doctor_email, d.specialty, d.room,
  cb.first_name || ' ' || cb.last_name AS created_by_name, ub.first_name || ' ' || ub.last_name AS updated_by_name`;
const from = `FROM appointments p JOIN accounts a ON a.id = p.account_id JOIN doctors d ON d.id = p.doctor_id
  LEFT JOIN users cb ON cb.id = p.created_by LEFT JOIN users ub ON ub.id = p.updated_by`;

async function readAppointment(db, id) {
  const { rows } = await db.query(`SELECT ${select} ${from} WHERE p.id = $1`, [id]);
  if (!rows[0]) throw notFound('Appointment');
  return rows[0];
}

// The form uses a date and two times, the table uses a start and an end.
const toColumns = ({ date, start_time: start, end_time: end, ...rest }) => ({
  ...rest,
  starts_at: `${date} ${start}:00`,
  ends_at: `${date} ${end}:00`,
});

export const appointments = Router();

appointments.get('/', async (req, res) => {
  const { from: first, to: last } = validate(req.query, { from: { type: 'date' }, to: { type: 'date' } });
  res.json(await readList({ ...req.query, from: first, to: last }, {
    select,
    from,
    search: ['p.appointment_number', 'a.first_name', 'a.last_name', 'd.first_name', 'd.last_name'],
    filters: {
      account_id: (p) => `p.account_id::text = ${p}`,
      doctor_id: (p) => `p.doctor_id::text = ${p}`,
      status: (p) => `p.status = ${p}`,
      type: (p) => `p.type = ${p}`,
      from: (p) => `p.starts_at >= ${p}::date`,
      to: (p) => `p.starts_at < ${p}::date + 1`,
    },
    sorts: { starts_at: 'p.starts_at', appointment_number: 'p.id', account_name: 'lower(a.last_name)', doctor_name: 'lower(d.last_name)', status: 'p.status', type: 'p.type' },
    defaultSort: 'starts_at:desc',
  }));
});

appointments.get('/:id', async (req, res) => res.json(await readAppointment(pool, readId(req.params.id))));
appointments.get('/:id/history', async (req, res) => res.json(await readHistory('appointments', readId(req.params.id))));

appointments.get('/:id/emails', async (req, res) => {
  const { rows } = await query(
    `SELECT id, kind, to_email, subject, status, sent_at, created_at FROM emails
     WHERE appointment_id = $1 ORDER BY id DESC LIMIT 50`,
    [readId(req.params.id)],
  );
  res.json(rows);
});

appointments.post('/', async (req, res) => {
  const values = validate(req.body, newFields);
  values.cancellation_reason = null;
  const appointment = await transaction(async (db) => {
    await checkTime(db, values);
    await checkActive(db, values);
    await checkOverlap(db, values);
    const { id } = await insertRecord(db, 'appointments', toColumns(values), req.user.id);
    const saved = await readAppointment(db, id);
    await emailAboutChange(db, null, saved, await clinicNow(db));
    return saved;
  });
  sendSoon();
  res.status(201).json(appointment);
});

appointments.patch('/:id', async (req, res) => {
  const id = readId(req.params.id);
  const values = validate(req.body, fields, { partial: true });
  const appointment = await transaction(async (db) => {
    const row = await lockRecord(db, 'appointments', id);
    if (!row) throw notFound('Appointment');
    const before = await readAppointment(db, id);
    const wanted = Object.fromEntries(Object.keys(fields).map((name) => [name, values[name] ?? (name in values ? null : before[name])]));
    if (wanted.status !== 'Cancelled') wanted.cancellation_reason = null;

    const changed = (name) => wanted[name] !== before[name];
    const reopened = before.status === 'Cancelled' && wanted.status !== 'Cancelled';
    const timeChanged = changed('date') || changed('start_time') || changed('end_time');
    if (timeChanged || reopened) await checkTime(db, wanted);
    await checkActive(db, {
      account_id: changed('account_id') || reopened ? wanted.account_id : null,
      doctor_id: changed('doctor_id') || reopened ? wanted.doctor_id : null,
    });
    if (wanted.status !== 'Cancelled') await checkOverlap(db, wanted, id);

    await updateRecord(db, 'appointments', row, toColumns(wanted), req.user.id);
    const after = await readAppointment(db, id);
    await emailAboutChange(db, before, after, await clinicNow(db));
    return after;
  });
  sendSoon();
  res.json(appointment);
});

appointments.delete('/:id', async (req, res) => {
  const id = readId(req.params.id);
  await transaction(async (db) => {
    const row = await lockRecord(db, 'appointments', id);
    if (!row) throw notFound('Appointment');
    const before = await readAppointment(db, id);
    await emailAboutChange(db, before, null, await clinicNow(db));
    await deleteRecord(db, 'appointments', row, req.user.id);
  });
  sendSoon();
  res.json({ deleted: true });
});
