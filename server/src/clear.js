// Deletes test data after showing what will go and asking for a yes. Users are never deleted.
import { createInterface } from 'node:readline/promises';
import { config } from './config.js';
import { pool, transaction } from './db.js';
import { accounts, doctors, samplePhone, sampleLicense } from './seed.js';

// Sample records are found by phone or license number, so they are still found if their email was changed.
const samples = {
  accounts: ['phone', accounts.map((_, i) => samplePhone(i))],
  doctors: ['license_number', doctors.map((_, i) => sampleLicense(i))],
};

async function findRows(db, everything) {
  const find = async (table) => {
    const [column, values] = samples[table];
    const { rows } = await db.query(
      `SELECT id, first_name || ' ' || last_name AS name FROM ${table} WHERE $1 OR ${column} = ANY($2) ORDER BY id`,
      [everything, values],
    );
    return rows;
  };
  const found = { accounts: await find('accounts'), doctors: await find('doctors') };
  const { rows } = await db.query(
    `SELECT id, appointment_number AS name FROM appointments
     WHERE account_id = ANY($1) OR doctor_id = ANY($2) ORDER BY id`,
    [found.accounts.map((row) => row.id), found.doctors.map((row) => row.id)],
  );
  return { appointments: rows, ...found };
}

const terminal = createInterface({ input: process.stdin, output: process.stdout });

console.log(`\nDatabase: ${config.db.database} on ${config.db.host}`);
console.log('\n1 = only the sample doctors and accounts from the setup, and all their appointments');
console.log('2 = ALL accounts, doctors and appointments, also the ones you added');
console.log('Users and logins are kept in both cases.\n');
const choice = (await terminal.question('Choose 1 or 2: ')).trim();

if (!['1', '2'].includes(choice)) {
  console.log('Nothing was deleted.');
} else {
  const found = await findRows(pool, choice === '2');
  const total = Object.values(found).reduce((sum, rows) => sum + rows.length, 0);
  console.log('\nThis will be deleted:');
  for (const [table, rows] of Object.entries(found)) {
    console.log(`  ${rows.length} ${table}${rows.length ? `: ${rows.map((row) => row.name).join(', ')}` : ''}`);
  }
  if (!total) {
    console.log('\nThere is nothing to delete.');
  } else if ((await terminal.question("\nThis can't be undone. Type DELETE to continue: ")).trim() !== 'DELETE') {
    console.log('Nothing was deleted.');
  } else {
    await transaction(async (db) => {
      const ids = (table) => found[table].map((row) => row.id);
      // Nobody gets a cancellation email, and emails still waiting for these appointments are removed.
      await db.query('DELETE FROM emails WHERE appointment_id = ANY($1)', [ids('appointments')]);
      for (const table of ['appointments', 'accounts', 'doctors']) {
        await db.query('DELETE FROM change_log WHERE object = $1 AND record_id = ANY($2)', [table, ids(table)]);
        await db.query(`DELETE FROM ${table} WHERE id = ANY($1)`, [ids(table)]);
      }
    });
    console.log('Done. The test data is deleted.');
  }
}
terminal.close();
await pool.end();
