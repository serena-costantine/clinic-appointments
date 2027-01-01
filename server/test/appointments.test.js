import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import {
  accountData, addUser, day, doctorData, login, pool, sendWaitingEmails, startApp, stopApp,
} from './helpers.js';

let admin;
let user;
let doctor;
let otherDoctor;
let account;
let otherAccount;

before(async () => {
  await startApp();
  await addUser('admin@example.com', 'System Admin');
  await addUser('user@example.com');
  admin = await login('admin@example.com');
  user = await login('user@example.com');
});
after(stopApp);

// Every test gets new doctors and accounts, so bookings from other tests don't get in the way.
beforeEach(async () => {
  doctor = (await admin.post('/doctors', doctorData({ room: 'Room 7' }))).body;
  otherDoctor = (await admin.post('/doctors', doctorData())).body;
  account = (await user.post('/accounts', accountData())).body;
  otherAccount = (await user.post('/accounts', accountData())).body;
});

const booking = (start, end, more) => ({
  account_id: account.id, doctor_id: doctor.id, date: day(3), start_time: start, end_time: end, ...more,
});
const book = (...args) => user.post('/appointments', booking(...args));

const emailsFor = async (id) => {
  await sendWaitingEmails();
  const { rows } = await pool.query('SELECT kind, to_email, status FROM emails WHERE appointment_id = $1 ORDER BY id', [id]);
  return rows.map((row) => `${row.kind} ${row.to_email} ${row.status}`);
};

test('a regular user can create, read, edit and delete appointments', async () => {
  const { status, body } = await book('10:00', '10:30');
  assert.equal(status, 201);
  assert.match(body.appointment_number, /^APT-\d{6}$/);
  assert.equal(body.status, 'Scheduled');
  assert.equal((await user.patch(`/appointments/${body.id}`, { notes: 'Bring results' })).body.notes, 'Bring results');
  assert.equal((await user.get(`/appointments?account_id=${account.id}`)).body.total, 1);
  assert.deepEqual((await user.delete(`/appointments/${body.id}`)).body, { deleted: true });
  assert.equal((await user.get(`/appointments/${body.id}`)).status, 404);
});

test('appointments must be between 8 AM and 6 PM', async () => {
  assert.equal((await book('07:45', '08:15')).status, 400);
  assert.equal((await book('17:45', '18:15')).status, 400);
  assert.equal((await book('08:00', '08:30')).status, 201);
  assert.equal((await book('17:30', '18:00')).status, 201);
});

test('the end must be after the start', async () => {
  assert.equal((await book('10:00', '10:00')).status, 400);
  assert.equal((await book('11:00', '10:00')).status, 400);
});

test('an appointment cannot be in the past', async () => {
  assert.equal((await book('10:00', '10:30', { date: day(-2) })).status, 400);
});

test('a doctor cannot have two appointments at the same time', async () => {
  await book('10:00', '11:00');
  const other = { account_id: otherAccount.id };
  for (const [start, end] of [['10:00', '11:00'], ['09:30', '10:15'], ['10:45', '11:30'], ['10:15', '10:30'], ['09:00', '12:00']]) {
    const { status, body } = await book(start, end, other);
    assert.equal(status, 409, `${start}-${end}`);
    assert.match(body.fields.doctor_id, /already booked from 10:00 AM to 11:00 AM/);
  }
});

test('an account cannot have two appointments at the same time, even with another doctor', async () => {
  await book('10:00', '11:00');
  const { status, body } = await book('10:30', '11:30', { doctor_id: otherDoctor.id });
  assert.equal(status, 409);
  assert.ok(body.fields.account_id);
});

test('back-to-back appointments are fine', async () => {
  await book('10:00', '10:30');
  assert.equal((await book('10:30', '11:00')).status, 201);
  assert.equal((await book('09:30', '10:00')).status, 201);
});

test('the rules also apply when editing', async () => {
  await book('10:00', '10:30');
  const { body } = await book('12:00', '12:30');
  const path = `/appointments/${body.id}`;
  assert.equal((await user.patch(path, { start_time: '10:15', end_time: '10:45' })).status, 409);
  assert.equal((await user.patch(path, { end_time: '18:30' })).status, 400);
  assert.equal((await user.patch(path, { start_time: '12:15' })).status, 200);
});

test('cancelling frees the time, and reopening checks it again', async () => {
  const { body } = await book('10:00', '10:30');
  const path = `/appointments/${body.id}`;
  await user.patch(path, { status: 'Cancelled', cancellation_reason: 'Sick' });
  assert.equal((await book('10:00', '10:30')).status, 201);
  assert.equal((await user.patch(path, { status: 'Scheduled' })).status, 409);
});

test('two people saving at the same moment cannot double-book', async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => book('15:00', '15:30')));
  const statuses = results.map((result) => result.status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409, 409, 409, 409, 409]);
});

test('the database refuses an overlap by itself', async () => {
  await book('10:00', '10:30');
  await assert.rejects(
    pool.query(`INSERT INTO appointments (account_id, doctor_id, starts_at, ends_at) VALUES ($1, $2, $3, $4)`,
      [otherAccount.id, doctor.id, `${day(3)} 10:15`, `${day(3)} 10:45`]),
    { constraint: 'appointments_doctor_overlap' },
  );
});

test('an inactive doctor or account cannot be booked', async () => {
  await admin.patch(`/doctors/${doctor.id}`, { is_active: false });
  assert.ok((await book('10:00', '10:30')).body.fields.doctor_id);
  await user.patch(`/accounts/${account.id}`, { status: 'Inactive' });
  assert.ok((await book('10:00', '10:30', { doctor_id: otherDoctor.id })).body.fields.account_id);
});

test('free times leave out busy times', async () => {
  await book('10:00', '11:00');
  const { times } = (await user.get(`/doctors/${doctor.id}/free-times?date=${day(3)}&minutes=30`)).body;
  assert.equal(times[0], '08:00');
  assert.equal(times.at(-1), '17:30');
  assert.ok(times.includes('09:30') && times.includes('11:00'));
  assert.ok(!times.includes('09:45') && !times.includes('10:00') && !times.includes('10:45'));
});

test('the client and the doctor get an email for booking, moving and cancelling', async () => {
  const { body } = await book('10:00', '10:30');
  await user.patch(`/appointments/${body.id}`, { notes: 'No email for this' });
  await user.patch(`/appointments/${body.id}`, { start_time: '11:00', end_time: '11:30' });
  await user.patch(`/appointments/${body.id}`, { status: 'Cancelled' });
  assert.deepEqual(await emailsFor(body.id), ['booked', 'moved', 'cancelled'].flatMap((kind) => [
    `${kind} ${account.email} Saved`, `${kind} ${doctor.email} Saved`,
  ]));
});

test('changing the doctor tells the old one and the new one', async () => {
  const { body } = await book('10:00', '10:30');
  await user.patch(`/appointments/${body.id}`, { doctor_id: otherDoctor.id });
  assert.deepEqual((await emailsFor(body.id)).slice(2), [
    `moved ${account.email} Saved`, `cancelled ${doctor.email} Saved`, `booked ${otherDoctor.email} Saved`,
  ]);
});

test('no email is made when the booking is refused', async () => {
  const count = async () => (await pool.query('SELECT count(*) FROM emails')).rows[0].count;
  await book('10:00', '10:30');
  const before = await count();
  await book('10:00', '10:30');
  assert.equal(await count(), before);
});

test('records with appointments are deactivated instead of deleted', async () => {
  await book('10:00', '10:30');
  assert.ok((await admin.delete(`/doctors/${doctor.id}`)).body.deactivated);
  assert.ok((await user.delete(`/accounts/${account.id}`)).body.deactivated);
  assert.equal((await user.get(`/accounts/${account.id}`)).body.status, 'Inactive');
});
