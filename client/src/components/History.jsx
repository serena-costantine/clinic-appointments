import { showDate, showDateTime, showTime } from '../lib/format.js';
import { allFields } from '../lib/objects.js';
import { useLoad } from '../lib/useLoad.js';

function show(value) {
  if (value === null || value === '') return 'empty';
  if (value === true) return 'Active';
  if (value === false) return 'Inactive';
  const text = String(value);
  if (/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(text)) return `${showDate(text.slice(0, 10))}, ${showTime(text.slice(11, 16))}`;
  return text.length > 60 ? `${text.slice(0, 60)}…` : text;
}

const labels = { starts_at: 'Start', ends_at: 'End' };

// Who changed what, and when.
export function History({ object, id, version }) {
  const { data } = useLoad(`/${object.key}/${id}/history?v=${version}`);
  const fields = Object.fromEntries(allFields(object).map((field) => [field.name, field]));

  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">History</h2>
      <ol className="mt-3 space-y-4">
        {data?.map((entry) => (
          <li key={entry.id} className="border-l-2 border-line pl-3">
            <p className="text-sm text-soft">{showDateTime(entry.changed_at)}</p>
            <p>{entry.action} by {entry.user_name ?? 'the system'}</p>
            {Object.entries(entry.changes).map(([name, [before, after]]) => (
              <p key={name} className="text-sm break-words">
                <span className="font-semibold">{labels[name] ?? fields[name]?.label ?? name}</span>
                {/* Linked records are stored as numbers and passwords are secret, so only say that they changed. */}
                {['lookup', 'password'].includes(fields[name]?.type) ? ' changed' : `: ${show(before)} → ${show(after)}`}
              </p>
            ))}
          </li>
        ))}
        {data?.length === 0 && <li className="text-soft">No changes yet.</li>}
      </ol>
    </section>
  );
}
