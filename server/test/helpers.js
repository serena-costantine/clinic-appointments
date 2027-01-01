import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Tests use their own database, so your real data is never touched.
process.env.DB_NAME = 'clinic_test';
process.env.SMTP_HOST = '';
process.env.EMAIL_FOLDER = join(tmpdir(), 'clinic-test-emails');

const { app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/lib/password.js');
const { sendWaitingEmails } = await import('../src/services/emailQueue.js');

export { pool, sendWaitingEmails };
export const PASSWORD = 'a long test password';

let server;

export async function startApp() {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate({ quiet: true });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
}

export async function stopApp() {
  await sendWaitingEmails();
  server.closeAllConnections();
  server.close();
  await pool.end();
}

export async function addUser(email, role = 'Regular User') {
  const { rows } = await pool.query(
    `INSERT INTO users (first_name, last_name, email, role, password_hash)
     VALUES ('Test', 'User', $1, $2, $3) RETURNING id`,
    [email, role, await hashPassword(PASSWORD)],
  );
  return rows[0].id;
}

export function visitor() {
  let cookie = '';
  const call = (method) => async (path, body, headers = { 'X-Requested-With': 'clinic' }) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: { ...headers, cookie, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const [setCookie] = response.headers.getSetCookie();
    if (setCookie) cookie = setCookie.split(';')[0];
    return { status: response.status, body: await response.json() };
  };
  return { get: call('GET'), post: call('POST'), patch: call('PATCH'), delete: call('DELETE') };
}

export async function login(email) {
  const person = visitor();
  const { status } = await person.post('/auth/login', { email, password: PASSWORD });
  if (status !== 200) throw new Error(`Login failed for ${email}`);
  return person;
}

let count = 0;
export const doctorData = (more) => {
  count += 1;
  return {
    first_name: 'Doc', last_name: `Number${count}`, email: `doc${count}@example.com`,
    license_number: `L${count}`, specialty: 'Cardiology', ...more,
  };
};
export const accountData = (more) => {
  count += 1;
  return { first_name: 'Client', last_name: `Number${count}`, email: `client${count}@example.com`, phone: '+961 3 123 456', ...more };
};

export const day = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
