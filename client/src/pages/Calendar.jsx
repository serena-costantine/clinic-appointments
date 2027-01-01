import { CLINIC_CLOSES, CLINIC_OPENS } from '../../../shared/options.js';
import { Button, ButtonLink, Problem } from '../components/basics.jsx';
import { addDays, showDate, showDay, showShortDay, showTime, startOfWeek, today, toMinutes, toTime } from '../lib/format.js';
import { placeInLanes } from '../lib/lanes.js';
import { goTo, Link, useUrl } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';
import { useLoad } from '../lib/useLoad.js';

const OPEN = toMinutes(CLINIC_OPENS);
const CLOSE = toMinutes(CLINIC_CLOSES);
const HOUR = 80; // height of one hour in pixels
const hours = Array.from({ length: (CLOSE - OPEN) / 60 }, (_, i) => toTime(OPEN + i * 60));
const position = (time) => ((toMinutes(time) - OPEN) / 60) * HOUR;

const colors = {
  Scheduled: 'border-l-[#2846b8] bg-[#e3e9fc]',
  Confirmed: 'border-l-[#1d8354] bg-[#d9f1e4]',
  Completed: 'border-l-[#7a8598] bg-[#e4e8ee]',
  'No-show': 'border-l-[#b97406] bg-[#fdeccb]',
};

export function Calendar() {
  const { clinic } = useSession();
  const { params } = useUrl();
  const now = today(clinic.timezone);
  const view = params.get('view') === 'day' ? 'day' : 'week';
  const date = /^\d{4}-\d\d-\d\d$/.test(params.get('date') ?? '') ? params.get('date') : now;
  const doctorId = params.get('doctor') ?? '';

  const first = view === 'day' ? date : startOfWeek(date);
  const last = view === 'day' ? date : addDays(first, 6);
  const doctors = useLoad('/doctors?pageSize=500');
  const { data, error, loading, reload } = useLoad(
    `/appointments?from=${first}&to=${last}&sort=starts_at:asc&pageSize=500${doctorId ? `&doctor_id=${doctorId}` : ''}`);

  const change = (changes) => {
    const next = new URLSearchParams({ view, date, doctor: doctorId, ...changes });
    if (!next.get('doctor')) next.delete('doctor');
    goTo(`/calendar?${next}`, { replace: true });
  };

  const items = (data?.rows ?? []).filter((item) => item.status !== 'Cancelled');
  const allDoctors = doctors.data?.rows ?? [];

  // Week: one column per day. Day: one column per doctor.
  const columns = view === 'week'
    ? Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((day) => ({
        key: day, title: showShortDay(day), isToday: day === now, day, doctorId,
        items: items.filter((item) => item.date === day),
      }))
    : allDoctors
        .filter((doctor) => (doctorId ? String(doctor.id) === doctorId : doctor.is_active || items.some((item) => item.doctor_id === doctor.id)))
        .map((doctor) => ({
          key: doctor.id, title: `Dr. ${doctor.name}`, note: doctor.specialty, day: date, doctorId: doctor.id,
          items: items.filter((item) => item.doctor_id === doctor.id),
        }));

  const bookAt = (column) => (event) => {
    if (event.target !== event.currentTarget) return;
    const half = Math.floor(event.nativeEvent.offsetY / (HOUR / 2));
    const time = toTime(Math.min(OPEN + half * 30, CLOSE - 30));
    const next = new URLSearchParams({ date: column.day, start_time: time });
    if (column.doctorId) next.set('doctor_id', column.doctorId);
    goTo(`/appointments/new?${next}`);
  };

  const step = view === 'day' ? 1 : 7;
  const tab = (name) => `px-4 py-2 font-semibold ${view === name ? 'bg-brand text-white' : 'bg-white text-brand hover:bg-brand-light'}`;

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-soft">{view === 'day' ? showDay(date) : `${showDate(first)} to ${showDate(last)}`}</p>
        </div>
        <label className="text-sm font-semibold">
          Doctor
          <select className="input mt-1 min-w-48 text-[15px] font-normal" value={doctorId} onChange={(event) => change({ doctor: event.target.value })}>
            <option value="">All doctors</option>
            {allDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>Dr. {doctor.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Go to
          <input type="date" className="input mt-1 text-[15px] font-normal" value={date} onChange={(event) => event.target.value && change({ date: event.target.value })} />
        </label>
        <div className="flex overflow-hidden rounded-md border border-[#aab3c3]">
          <button type="button" aria-pressed={view === 'day'} className={tab('day')} onClick={() => change({ view: 'day' })}>Day</button>
          <button type="button" aria-pressed={view === 'week'} className={tab('week')} onClick={() => change({ view: 'week' })}>Week</button>
        </div>
        <div className="flex gap-1">
          <Button aria-label={`Previous ${view}`} onClick={() => change({ date: addDays(date, -step) })}>←</Button>
          <Button onClick={() => change({ date: now })}>Today</Button>
          <Button aria-label={`Next ${view}`} onClick={() => change({ date: addDays(date, step) })}>→</Button>
        </div>
        <ButtonLink look="main" to={`/appointments/new?date=${date < now ? now : date}${doctorId ? `&doctor_id=${doctorId}` : ''}`}>New appointment</ButtonLink>
      </div>

      {(error || doctors.error) && <Problem error={error ?? doctors.error} onRetry={error ? reload : doctors.reload} />}
      {data?.total > data?.rows.length && <p className="mt-4 font-medium text-danger">There are too many appointments to show them all. Choose one doctor.</p>}
      <div className={`card mt-5 overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
        <div className="flex min-w-max">
          <div className="sticky left-0 z-20 w-20 shrink-0 border-r border-line bg-white">
            <div className="h-16 border-b border-line" />
            {hours.map((hour) => (
              <div key={hour} style={{ height: HOUR }} className="pt-1 pr-2 text-right text-sm text-soft tabular-nums">{showTime(hour)}</div>
            ))}
          </div>
          {columns.map((column) => (
            <div key={column.key} className="min-w-36 flex-1 border-r border-line last:border-0">
              <div className={`flex h-16 flex-col items-center justify-center border-b border-line px-2 text-center ${column.isToday ? 'bg-[#fff4ee] text-appointment' : ''}`}>
                <span className="font-bold">{column.title}</span>
                {column.note && <span className="text-sm text-soft">{column.note}</span>}
                {column.isToday && <span className="text-sm font-semibold">Today</span>}
              </div>
              <div
                className="relative cursor-pointer"
                title="Click a free spot to book"
                onClick={bookAt(column)}
                style={{
                  height: hours.length * HOUR,
                  backgroundImage: 'linear-gradient(to bottom, var(--color-line) 1px, transparent 1px)',
                  backgroundSize: `100% ${HOUR}px`,
                }}
              >
                {placeInLanes(column.items).map(({ appointment: item, lane, lanes }) => (
                  <Link
                    key={item.id}
                    to={`/appointments/${item.id}`}
                    title={`${showTime(item.start_time)} to ${showTime(item.end_time)}, ${item.account_name} with Dr. ${item.doctor_name}, ${item.status}`}
                    className={`absolute overflow-hidden rounded border-l-4 px-1.5 py-0.5 text-[13px] leading-tight ring-1 ring-white hover:z-10 hover:ring-brand ${colors[item.status]}`}
                    style={{
                      top: position(item.start_time) + 1,
                      height: Math.max(position(item.end_time) - position(item.start_time) - 2, 15),
                      left: `${(lane / lanes) * 100}%`,
                      width: `${100 / lanes}%`,
                    }}
                  >
                    <span className="block truncate font-semibold">{item.account_name}</span>
                    <span className="block truncate">{showTime(item.start_time)}{view === 'week' && !doctorId && ` · Dr. ${item.doctor_name}`}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {!columns.length && !doctors.loading && <p className="p-10 text-soft">There are no active doctors yet.</p>}
        </div>
      </div>
    </>
  );
}
