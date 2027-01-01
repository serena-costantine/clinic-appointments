import { Badge, ButtonLink, Loading, Problem } from '../components/basics.jsx';
import { showDay, showTime } from '../lib/format.js';
import { Link } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';
import { useLoad } from '../lib/useLoad.js';

const link = 'text-brand hover:underline';

export function Home() {
  const { user } = useSession();
  const { data, error, reload } = useLoad('/home');
  if (error) return <Problem error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { counts, appointments, now } = data;
  const next = appointments.find((item) => item.start_time >= now && ['Scheduled', 'Confirmed'].includes(item.status));
  const numbers = [
    ['Today', counts.today, `/appointments?from=${data.today}&to=${data.today}&sort=starts_at:asc`],
    ['Next 7 days', counts.next_7_days, '/calendar'],
    ['Active accounts', counts.accounts, '/accounts?status=Active'],
    ['Active doctors', counts.doctors, '/doctors?is_active=true'],
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-soft">Hello {user.first_name}</p>
          <h1 className="text-2xl font-bold">{showDay(data.today)}</h1>
        </div>
        <ButtonLink look="main" to="/appointments/new">New appointment</ButtonLink>
      </div>

      <div className="card mt-6 grid grid-cols-2 divide-line max-lg:gap-y-2 lg:grid-cols-4 lg:divide-x">
        {numbers.map(([label, number, to]) => (
          <Link key={label} to={to} className="rounded-lg px-5 py-4 hover:bg-brand-light">
            <span className="block text-3xl font-bold tabular-nums">{number}</span>
            <span className="text-soft">{label}</span>
          </Link>
        ))}
      </div>

      <section className="card mt-6">
        <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Today’s appointments</h2>
        {appointments.length ? (
          <ol>
            {appointments.map((item) => (
              <li key={item.id} className={`grid grid-cols-[6rem_1fr_auto] items-center gap-x-4 border-b border-line px-5 py-3 last:border-0 ${item === next ? 'bg-[#fff4ee]' : ''}`}>
                <Link to={`/appointments/${item.id}`} className="font-bold tabular-nums hover:underline">
                  {showTime(item.start_time)}
                  {item === next && <span className="block text-sm text-appointment">Next</span>}
                </Link>
                <span className="min-w-0">
                  <Link to={`/accounts/${item.account_id}`} className={`${link} font-semibold`}>{item.account_name}</Link>
                  <span className="block text-soft">
                    {item.type} with <Link to={`/doctors/${item.doctor_id}`} className={link}>Dr. {item.doctor_name}</Link>
                    {item.room && ` · ${item.room}`}
                  </span>
                </span>
                <Badge>{item.status}</Badge>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-5 py-8 text-soft">Nothing is booked for today. New bookings for today will show here.</p>
        )}
      </section>
    </>
  );
}
