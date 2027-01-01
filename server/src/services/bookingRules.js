import { CLINIC_CLOSES, CLINIC_OPENS } from '../../../shared/options.js';
import { config } from '../config.js';
import { ApiError } from '../lib/errors.js';

const showTime = (time) => {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

const refuse = (field, message) => {
  throw new ApiError(400, message, { [field]: message });
};

export async function clinicNow(db) {
  const { rows } = await db.query(
    `SELECT to_char(now() AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI:SS') AS now`,
    [config.timezone],
  );
  return rows[0].now;
}

// Rules 1 and 2: right order, same day, opening hours, not in the past.
export async function checkTime(db, { date, start_time: start, end_time: end }) {
  if (end <= start) refuse('end_time', 'The end time must be after the start time.');
  if (start < CLINIC_OPENS) refuse('start_time', 'The clinic opens at 8:00 AM.');
  if (end > CLINIC_CLOSES) refuse('end_time', 'The clinic closes at 6:00 PM.');
  if (`${date} ${start}:00` < (await clinicNow(db))) refuse('start_time', 'This time has already passed.');
}

// Rule 5: the account and the doctor must be active.
export async function checkActive(db, { account_id: accountId, doctor_id: doctorId }) {
  if (accountId) {
    const { rows } = await db.query('SELECT status FROM accounts WHERE id = $1 FOR SHARE', [accountId]);
    if (!rows[0]) refuse('account_id', 'This account does not exist.');
    if (rows[0].status !== 'Active') refuse('account_id', 'This account is inactive.');
  }
  if (doctorId) {
    const { rows } = await db.query('SELECT is_active FROM doctors WHERE id = $1 FOR SHARE', [doctorId]);
    if (!rows[0]) refuse('doctor_id', 'This doctor does not exist.');
    if (!rows[0].is_active) refuse('doctor_id', 'This doctor is inactive.');
  }
}

// Rules 3 and 4: no overlap for the doctor or the account. The database checks this again when saving.
export async function checkOverlap(db, booking, ignoreId = 0) {
  const { rows } = await db.query(
    `SELECT a.doctor_id, a.account_id,
       to_char(a.starts_at, 'HH24:MI') AS start_time, to_char(a.ends_at, 'HH24:MI') AS end_time,
       d.first_name || ' ' || d.last_name AS doctor_name, c.first_name || ' ' || c.last_name AS account_name
     FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN accounts c ON c.id = a.account_id
     WHERE a.status <> 'Cancelled' AND a.id <> $1 AND (a.doctor_id = $2 OR a.account_id = $3)
       AND a.starts_at < $5::timestamp AND a.ends_at > $4::timestamp
     ORDER BY a.starts_at`,
    [
      ignoreId, booking.doctor_id, booking.account_id,
      `${booking.date} ${booking.start_time}`, `${booking.date} ${booking.end_time}`,
    ],
  );
  const doctorBusy = rows.find((row) => row.doctor_id === booking.doctor_id);
  const accountBusy = rows.find((row) => row.account_id === booking.account_id);
  const fields = {};
  const span = (row) => `from ${showTime(row.start_time)} to ${showTime(row.end_time)}`;
  if (doctorBusy) fields.doctor_id = `Dr. ${doctorBusy.doctor_name} is already booked ${span(doctorBusy)}.`;
  if (accountBusy) {
    fields.account_id =
      `${accountBusy.account_name} already has an appointment with Dr. ${accountBusy.doctor_name} ${span(accountBusy)}.`;
  }
  if (doctorBusy || accountBusy) throw new ApiError(409, Object.values(fields).join(' '), fields);
}

const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// Start times, every 15 minutes, that are free for the doctor (and the account, if given).
export async function freeTimes(db, { doctorId, accountId, date, minutes, ignoreId }) {
  const { rows: busy } = await db.query(
    `SELECT to_char(starts_at, 'HH24:MI') AS start_time, to_char(ends_at, 'HH24:MI') AS end_time
     FROM appointments
     WHERE status <> 'Cancelled' AND id <> $1 AND (doctor_id = $2 OR account_id = $3)
       AND starts_at >= $4::date AND starts_at < $4::date + 1`,
    [ignoreId || 0, doctorId, accountId || 0, date],
  );
  const now = await clinicNow(db);
  const times = [];
  for (let start = toMinutes(CLINIC_OPENS); start + minutes <= toMinutes(CLINIC_CLOSES); start += 15) {
    const from = toTime(start);
    const to = toTime(start + minutes);
    const taken = busy.some((other) => other.start_time < to && other.end_time > from);
    if (!taken && `${date} ${from}:00` >= now) times.push(from);
  }
  return times;
}
