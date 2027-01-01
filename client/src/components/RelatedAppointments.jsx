import { showDate, showTime } from '../lib/format.js';
import { objects } from '../lib/objects.js';
import { Link } from '../lib/router.jsx';
import { useLoad } from '../lib/useLoad.js';
import { Badge, ObjectIcon } from './basics.jsx';

// The appointments of one account or one doctor.
export function RelatedAppointments({ filter, id }) {
  const { data, error } = useLoad(`/appointments?${filter}=${id}&pageSize=8`);
  const other = filter === 'account_id' ? 'doctor_name' : 'account_name';

  return (
    <section className="card">
      <h2 className="flex items-center gap-2 border-b border-line px-5 py-4 text-lg font-bold">
        <ObjectIcon object={objects.appointments} small />
        Appointments {data && `(${data.total})`}
      </h2>
      {error && <p className="p-5 text-danger">{error.message}</p>}
      <ul>
        {data?.rows.map((item) => (
          <li key={item.id} className="border-b border-line last:border-0">
            <Link to={`/appointments/${item.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#f7f8fb]">
              <span>
                <span className="block font-semibold text-brand">{showDate(item.date)}, {showTime(item.start_time)}</span>
                <span className="text-soft">{item.type} · {filter === 'account_id' && 'Dr. '}{item[other]}</span>
              </span>
              <Badge>{item.status}</Badge>
            </Link>
          </li>
        ))}
      </ul>
      {data?.total === 0 && <p className="px-5 py-6 text-soft">No appointments yet.</p>}
      {data?.total > data?.rows.length && (
        <Link to={`/appointments?${filter}=${id}`} className="block border-t border-line px-5 py-3 font-semibold text-brand hover:underline">View all</Link>
      )}
    </section>
  );
}
