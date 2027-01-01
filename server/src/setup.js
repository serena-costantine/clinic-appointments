// Asks a few questions, then creates the database, the .env file and the first admin.
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import pg from 'pg';
import { config, ENV_FILE } from './config.js';
import { validate } from './lib/validate.js';

let muted = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!muted) process.stdout.write(chunk, encoding);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });

async function ask(question, fallback = '') {
  const answer = (await terminal.question(fallback ? `${question} [${fallback}]: ` : `${question}: `)).trim();
  return answer || fallback;
}

// Nothing shows on the screen while a password is typed.
async function askSecret(question) {
  process.stdout.write(`${question} (nothing shows while you type): `);
  muted = true;
  const answer = await terminal.question('');
  muted = false;
  process.stdout.write('\n');
  return answer;
}

const quote = (value) => {
  const mark = ["'", '"', '`'].find((character) => !value.includes(character));
  if (!mark) throw new Error('This password mixes all three kinds of quotes. Please write server/.env by hand.');
  return `${mark}${value}${mark}`;
};

async function connect() {
  for (;;) {
    const db = {
      host: await ask('PostgreSQL host', config.db.host),
      port: Number(await ask('PostgreSQL port', String(config.db.port))),
      user: await ask('PostgreSQL user', config.db.user),
      password: await askSecret('PostgreSQL password'),
    };
    const client = new pg.Client({ ...db, database: 'postgres' });
    try {
      await client.connect();
      return { db, client };
    } catch (error) {
      console.log(`\nCouldn't connect: ${error.message || error.code}. Let's try again.\n`);
    }
  }
}

async function makeDatabase(client, name) {
  const { rows } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (rows.length) return console.log(`Database "${name}" already exists. I'll use it.`);
  await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
  console.log(`Database "${name}" created.`);
}

async function makeAdmin(pool, transaction) {
  const { insertRecord } = await import('./lib/records.js');
  const { checkPasswordStrength, hashPassword } = await import('./lib/password.js');
  const { rows } = await pool.query(`SELECT 1 FROM users WHERE role = 'System Admin' AND is_active LIMIT 1`);
  if (rows.length) return console.log('There is already a system admin.');

  console.log('\nNow create your own login. You will be the system admin.');
  for (;;) {
    try {
      const values = validate(
        {
          first_name: await ask('First name'),
          last_name: await ask('Last name'),
          email: await ask('Email'),
        },
        {
          first_name: { type: 'text', required: true, max: 80 },
          last_name: { type: 'text', required: true, max: 80 },
          email: { type: 'email', required: true },
        },
      );
      const password = await askSecret('Choose a password, at least 10 characters');
      checkPasswordStrength(password);
      if (password !== (await askSecret('Type it again'))) throw new Error("The passwords don't match.");
      const password_hash = await hashPassword(password);
      await transaction((db) => insertRecord(db, 'users', { ...values, role: 'System Admin', password_hash }, null));
      return console.log('Admin created.');
    } catch (error) {
      const details = Object.entries(error.fields ?? {}).map(([name, text]) => `${name.replace('_', ' ')}: ${text}`);
      console.log(`\n${details.join('\n') || error.message}\nLet's try again.\n`);
    }
  }
}

console.log('\nClinic setup. Press Enter to accept the answer in [brackets].\n');
const { db, client } = await connect();
console.log('Connected to PostgreSQL.');
await makeDatabase(client, 'clinic');
await makeDatabase(client, 'clinic_test');
await client.end();

if (existsSync(ENV_FILE) && !/^y/i.test(await ask('server/.env already exists. Replace it? y/n', 'n'))) {
  console.log('Kept the old server/.env.');
} else {
  await writeFile(ENV_FILE, `PORT=4000
APP_URL=http://localhost:4000

DB_HOST=${db.host}
DB_PORT=${db.port}
DB_USER=${quote(db.user)}
DB_PASSWORD=${quote(db.password)}
DB_NAME=clinic

CLINIC_NAME='Clinic'
CLINIC_TIMEZONE=Asia/Beirut

# Leave SMTP_HOST empty to save emails in server/sent-emails instead of sending them.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM=
`, { mode: 0o600 });
  console.log('Saved server/.env.');
}

// These settings were just typed in, so use them for the rest of the setup.
Object.assign(config.db, db, { database: 'clinic' });
const { pool, transaction } = await import('./db.js');
const { migrate } = await import('./migrate.js');
const { seed } = await import('./seed.js');

await migrate();
await makeAdmin(pool, transaction);
if (/^y/i.test(await ask('\nAdd sample doctors, accounts and appointments? y/n', 'y'))) {
  console.log((await seed()) ? 'Sample data added.' : 'There is already data, so nothing was added.');
}
terminal.close();
await pool.end();
console.log('\nAll done. Start the app with "npm start".');
