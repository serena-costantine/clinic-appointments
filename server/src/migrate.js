import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { pool, transaction } from './db.js';

const folder = new URL('../migrations/', import.meta.url);

// Runs each .sql file once, in order.
export async function migrate({ quiet = false } = {}) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      name text PRIMARY KEY,
      run_at timestamptz NOT NULL DEFAULT now()
    )`);
  const files = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort();
  const done = new Set((await pool.query('SELECT name FROM migrations')).rows.map((row) => row.name));

  for (const name of files) {
    if (done.has(name)) continue;
    const sql = await readFile(new URL(name, folder), 'utf8');
    await transaction(async (db) => {
      await db.query(sql);
      await db.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
    });
    if (!quiet) console.log(`Ran ${name}`);
  }
  if (!quiet) console.log('Database is up to date.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await migrate();
  await pool.end();
}
