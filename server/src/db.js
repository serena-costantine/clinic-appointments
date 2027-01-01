import pg from 'pg';
import { config } from './config.js';

// Appointment times are clinic wall-clock times, so keep dates and timestamps
// as plain text and never let the computer's own time zone shift them.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, (value) => value);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export const pool = new pg.Pool(config.db);
pool.on('error', (error) => console.error('Database connection problem:', error.message));

export const query = (text, values) => pool.query(text, values);

// Runs work inside a transaction: everything is saved, or nothing is.
export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
