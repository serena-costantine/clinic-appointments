import { query } from '../db.js';

// Table and column names here always come from our own code, never from the request.

const hidden = new Set(['password_hash']);

async function log(db, object, id, action, changes, userId) {
  await db.query(
    'INSERT INTO change_log (object, record_id, action, changes, user_id) VALUES ($1, $2, $3, $4, $5)',
    [object, id, action, changes, userId],
  );
}

export async function insertRecord(db, table, values, userId) {
  const all = { ...values, created_by: userId, updated_by: userId };
  const columns = Object.keys(all);
  const { rows } = await db.query(
    `INSERT INTO ${table} (${columns.join(', ')})
     VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(all),
  );
  await log(db, table, rows[0].id, 'Created', {}, userId);
  return rows[0];
}

export async function updateRecord(db, table, before, values, userId) {
  const changed = Object.keys(values).filter((name) => (before[name] ?? null) !== (values[name] ?? null));
  if (!changed.length) return before;
  const { rows } = await db.query(
    `UPDATE ${table} SET ${changed.map((name, i) => `${name} = $${i + 3}`).join(', ')},
       updated_at = now(), updated_by = $2
     WHERE id = $1 RETURNING *`,
    [before.id, userId, ...changed.map((name) => values[name])],
  );
  const changes = Object.fromEntries(
    changed.filter((name) => !hidden.has(name)).map((name) => [name, [before[name], rows[0][name]]]),
  );
  // The log says that the password changed, but never what it is.
  if (changed.includes('password_hash')) changes.password = [null, null];
  await log(db, table, before.id, 'Updated', changes, userId);
  return rows[0];
}

export async function deleteRecord(db, table, record, userId) {
  await db.query(`DELETE FROM ${table} WHERE id = $1`, [record.id]);
  const name = record.appointment_number ?? `${record.first_name} ${record.last_name}`;
  await log(db, table, record.id, 'Deleted', { name: [name, null] }, userId);
}

export async function lockRecord(db, table, id) {
  const { rows } = await db.query(`SELECT * FROM ${table} WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0];
}

export async function readHistory(table, id) {
  const { rows } = await query(
    `SELECT l.id, l.action, l.changes, l.changed_at, u.first_name || ' ' || u.last_name AS user_name
     FROM change_log l LEFT JOIN users u ON u.id = l.user_id
     WHERE l.object = $1 AND l.record_id = $2
     ORDER BY l.changed_at DESC, l.id DESC LIMIT 50`,
    [table, id],
  );
  return rows;
}
