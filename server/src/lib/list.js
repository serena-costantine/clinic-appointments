import { query } from '../db.js';
import { ApiError } from './errors.js';

// One list function for every object: search, filters, sorting and pages.
// filters: { name in the URL: (placeholder) => SQL }
// sorts:   { name in the URL: SQL column }
export async function readList(params, { select, from, search, filters, sorts, defaultSort }) {
  const where = [];
  const values = [];
  const add = (value) => `$${values.push(value)}`;

  const words = String(params.search ?? '').trim().slice(0, 100).split(/\s+/).filter(Boolean);
  for (const word of words) {
    const spot = add(`%${word.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(${search.map((column) => `${column} ILIKE ${spot}`).join(' OR ')})`);
  }
  for (const [name, sql] of Object.entries(filters)) {
    const value = params[name];
    if (typeof value === 'string' && value !== '') where.push(sql(add(value)));
  }

  const [sortName, direction] = String(params.sort || defaultSort).split(':');
  const column = Object.hasOwn(sorts, sortName) ? sorts[sortName] : null;
  if (!column) throw new ApiError(400, "Can't sort by that column.");
  const order = direction === 'desc' ? 'DESC NULLS LAST' : 'ASC NULLS LAST';

  const pageSize = Math.min(Math.max(Number.parseInt(params.pageSize, 10) || 20, 1), 500);
  const page = Math.min(Math.max(Number.parseInt(params.page, 10) || 1, 1), 100000);
  const condition = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const { rows: [{ total }] } = await query(`SELECT count(*) AS total ${from} ${condition}`, values);
  const { rows } = await query(
    `SELECT ${select} ${from} ${condition}
     ORDER BY ${column} ${order}, 1 LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    values,
  );
  return { rows, total, page, pageSize };
}
