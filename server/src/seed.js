import { pathToFileURL } from 'node:url';
import { config } from './config.js';
import { pool, transaction } from './db.js';
import { insertRecord } from './lib/records.js';

// Made-up people for trying the app. example.com addresses never reach a real person.
export const doctors = [
  ['Rana', 'Khoury', 'General Practice', 'Room 1', 12, 50],
  ['Karim', 'Haddad', 'Cardiology', 'Room 2', 18, 90],
  ['Maya', 'Saliba', 'Pediatrics', 'Room 3', 9, 60],
  ['Omar', 'Nassar', 'Dentistry', 'Room 4', 7, 70],
];
export const accounts = [
  ['Lina', 'Farah', 'Female', '1988-04-12', 'Beirut', 'A+'],
  ['Georges', 'Aoun', 'Male', '1975-11-02', 'Jounieh', 'O+'],
  ['Hala', 'Mansour', 'Female', '1996-07-23', 'Tripoli', 'B+'],
  ['Sami', 'Daher', 'Male', '2001-01-30', 'Beirut', 'O-'],
  ['Nour', 'Rahme', 'Female', '1969-09-15', 'Zahle', 'AB+'],
  ['Ziad', 'Tannous', 'Male', '1983-03-08', 'Byblos', 'A-'],
];
// day from today, doctor, account, start, end, type
const appointments = [
  [0, 0, 0, '09:00', '09:30', 'Consultation'],
  [0, 1, 1, '10:00', '10:45', 'Check-up'],
  [0, 2, 2, '14:00', '14:30', 'Follow-up'],
  [1, 0, 3, '08:30', '09:00', 'Consultation'],
  [1, 3, 4, '11:00', '12:00', 'Procedure'],
  [2, 1, 5, '09:15', '10:00', 'Consultation'],
  [3, 2, 0, '15:00', '15:30', 'Check-up'],
  [5, 3, 1, '16:30', '17:30', 'Procedure'],
];

export const sampleLicense = (i) => `LIC-10${i}`;
export const samplePhone = (i) => `+961 3 000 20${i}`;

export async function seed() {
  return transaction(async (db) => {
    const { rows } = await db.query('SELECT 1 FROM doctors UNION ALL SELECT 1 FROM accounts LIMIT 1');
    if (rows.length) return false;
    const { rows: [admin] } = await db.query(`SELECT id FROM users WHERE role = 'System Admin' ORDER BY id LIMIT 1`);
    const by = admin?.id ?? null;

    const doctorIds = [];
    for (const [i, [first, last, specialty, room, years, fee]] of doctors.entries()) {
      const doctor = await insertRecord(db, 'doctors', {
        first_name: first, last_name: last, email: `${first}.${last}@example.com`.toLowerCase(),
        phone: `+961 1 000 10${i}`, license_number: sampleLicense(i), specialty, room,
        years_of_experience: years, consultation_fee: fee,
      }, by);
      doctorIds.push(doctor.id);
    }
    const accountIds = [];
    for (const [i, [first, last, gender, born, city, blood]] of accounts.entries()) {
      const account = await insertRecord(db, 'accounts', {
        first_name: first, last_name: last, email: `${first}.${last}@example.com`.toLowerCase(),
        phone: samplePhone(i), gender, date_of_birth: born, city, country: 'Lebanon', blood_type: blood, owner_id: by,
      }, by);
      accountIds.push(account.id);
    }
    const { rows: [{ today }] } = await db.query('SELECT (now() AT TIME ZONE $1)::date AS today', [config.timezone]);
    for (const [day, doctor, account, start, end, type] of appointments) {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + day);
      const text = date.toISOString().slice(0, 10);
      await insertRecord(db, 'appointments', {
        account_id: accountIds[account], doctor_id: doctorIds[doctor],
        starts_at: `${text} ${start}`, ends_at: `${text} ${end}`, type,
      }, by);
    }
    return true;
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log((await seed()) ? 'Sample data added.' : 'There is already data, so nothing was added.');
  await pool.end();
}
