import { showDateTime } from '../lib/format.js';
import { useLoad } from '../lib/useLoad.js';
import { Badge } from './basics.jsx';

const names = { booked: 'Booked', moved: 'Changed', cancelled: 'Cancelled' };

// The emails that were sent about one appointment.
export function EmailList({ id, version }) {
  const { data } = useLoad(`/appointments/${id}/emails?v=${version}`);
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">Emails</h2>
      <ul className="mt-3 space-y-3">
        {data?.map((email) => (
          <li key={email.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block truncate">{email.to_email}</span>
              <span className="text-sm text-soft">{names[email.kind]} · {showDateTime(email.sent_at ?? email.created_at)}</span>
            </span>
            <Badge>{email.status}</Badge>
          </li>
        ))}
        {data?.length === 0 && <li className="text-soft">No emails yet.</li>}
      </ul>
    </section>
  );
}
