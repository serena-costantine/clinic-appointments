import { showDate, showDateTime, showTime } from '../lib/format.js';
import { Link } from '../lib/router.jsx';
import { Badge } from './basics.jsx';

const linkStyle = 'text-brand hover:underline';

// Shows one value of a record the right way for its type.
export function Value({ field, record }) {
  const value = record[field.name];
  if (field.type === 'active') return <Badge>{value ? 'Active' : 'Inactive'}</Badge>;
  if (value === null || value === undefined || value === '') return <span className="text-soft">–</span>;

  switch (field.badge ? 'badge' : field.type) {
    case 'badge': return <Badge>{value}</Badge>;
    case 'email': return <a className={`${linkStyle} break-words`} href={`mailto:${value}`}>{value}</a>;
    case 'phone': return <a className={`${linkStyle} whitespace-nowrap`} href={`tel:${value.replace(/[^\d+]/g, '')}`}>{value}</a>;
    case 'date': return <span className="whitespace-nowrap">{showDate(value)}</span>;
    case 'datetime': return showDateTime(value);
    case 'span': return <span className="whitespace-nowrap">{showTime(record.start_time)} – {showTime(record.end_time)}</span>;
    case 'number': return value.toLocaleString('en');
    case 'long': return <span className="break-words whitespace-pre-wrap">{value}</span>;
    case 'record': return <Link className={linkStyle} to={`/${field.object}/${record[field.idField]}`}>{value}</Link>;
    case 'lookup': return <Link className={linkStyle} to={`/${field.object}/${value}`}>{record[field.nameField]}</Link>;
    default: return <span className="break-words">{value}</span>;
  }
}
