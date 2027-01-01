import { Router } from 'express';
import { pool, query } from '../db.js';
import { clinicNow } from '../services/bookingRules.js';

export const home = Router();

home.get('/', async (req, res) => {
  const now = await clinicNow(pool);
  const today = now.slice(0, 10);
  const { rows: [counts] } = await query(
    `SELECT
       (SELECT count(*) FROM appointments WHERE starts_at::date = $1::date AND status <> 'Cancelled') AS today,
       (SELECT count(*) FROM appointments WHERE starts_at::date > $1::date AND starts_at::date <= $1::date + 7
          AND status <> 'Cancelled') AS next_7_days,
       (SELECT count(*) FROM accounts WHERE status = 'Active') AS accounts,
       (SELECT count(*) FROM doctors WHERE is_active) AS doctors`,
    [today],
  );
  const { rows: appointments } = await query(
    `SELECT p.id, p.appointment_number, p.account_id, p.doctor_id, p.type, p.status, d.room,
       to_char(p.starts_at, 'HH24:MI') AS start_time, to_char(p.ends_at, 'HH24:MI') AS end_time,
       a.first_name || ' ' || a.last_name AS account_name, d.first_name || ' ' || d.last_name AS doctor_name
     FROM appointments p JOIN accounts a ON a.id = p.account_id JOIN doctors d ON d.id = p.doctor_id
     WHERE p.starts_at::date = $1::date AND p.status <> 'Cancelled' ORDER BY p.starts_at, p.id`,
    [today],
  );
  res.json({ today, now: now.slice(11, 16), counts, appointments });
});
