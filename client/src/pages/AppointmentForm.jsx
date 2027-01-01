import { useState } from 'react';
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES, DEFAULT_MINUTES, NEW_APPOINTMENT_STATUSES } from '../../../shared/options.js';
import { Button, FormError, Loading, ObjectIcon, Problem } from '../components/basics.jsx';
import { Field } from '../components/Field.jsx';
import { useMessage } from '../components/Messages.jsx';
import { api } from '../lib/api.js';
import { showDay, showLength, showTime, today, toMinutes, toTime } from '../lib/format.js';
import { objects } from '../lib/objects.js';
import { goTo, useUrl } from '../lib/router.jsx';
import { useSession } from '../lib/session.jsx';
import { useLoad } from '../lib/useLoad.js';

export function AppointmentFormPage({ id }) {
  const { data, error, reload } = useLoad(id ? `/appointments/${id}` : null);
  if (error) return <Problem error={error} onRetry={reload} />;
  if (id && !data) return <Loading />;
  return <AppointmentForm appointment={data} />;
}

function AppointmentForm({ appointment }) {
  const say = useMessage();
  const { clinic, emailNote } = useSession();
  const { params } = useUrl();
  const [values, setValues] = useState(() => appointment ?? {
    account_id: Number(params.get('account_id')) || null,
    doctor_id: Number(params.get('doctor_id')) || null,
    date: params.get('date') ?? today(clinic.timezone),
    start_time: params.get('start_time') ?? '',
    type: 'Consultation',
    status: 'Scheduled',
    reason: '',
    notes: '',
    cancellation_reason: '',
  });
  const [minutes, setMinutes] = useState(() =>
    appointment ? toMinutes(appointment.end_time) - toMinutes(appointment.start_time) : DEFAULT_MINUTES);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);

  const ready = values.doctor_id && /^\d{4}-\d\d-\d\d$/.test(values.date);
  const free = useLoad(ready
    ? `/doctors/${values.doctor_id}/free-times?date=${values.date}&minutes=${minutes}${values.account_id ? `&account_id=${values.account_id}` : ''}${appointment ? `&ignore=${appointment.id}` : ''}`
    : null);
  const times = free.loading ? [] : free.data?.times ?? [];

  // The time this appointment already has is always fine to keep.
  const unchanged = appointment
    && ['doctor_id', 'account_id', 'date', 'start_time'].every((name) => values[name] === appointment[name])
    && minutes === toMinutes(appointment.end_time) - toMinutes(appointment.start_time);
  const taken = values.start_time && ready && free.data && !free.loading && !unchanged && !times.includes(values.start_time);

  const set = (name) => (value) => setValues((old) => ({ ...old, [name]: value }));
  const field = (more) => (
    <Field field={more} value={values[more.name]} error={problem?.fields?.[more.name]} onChange={set(more.name)} />
  );

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const { account_id, doctor_id, date, start_time, type, status, reason, notes, cancellation_reason } = values;
    const body = {
      account_id, doctor_id, date, start_time, type, status, reason, notes, cancellation_reason,
      end_time: start_time ? toTime(toMinutes(start_time) + minutes) : null,
    };
    try {
      const saved = appointment
        ? await api.patch(`/appointments/${appointment.id}`, body)
        : await api.post('/appointments', body);
      say(appointment ? 'Appointment saved.' : `Appointment booked. ${emailNote('The client and the doctor will get an email.')}`);
      goTo(`/appointments/${saved.id}`);
    } catch (error) {
      setProblem(error);
      setBusy(false);
      free.reload();
      window.scrollTo(0, 0);
    }
  };

  const lengths = [...new Set([15, 30, 45, 60, 90, 120, minutes])].sort((a, b) => a - b);
  const groups = [
    ['Morning', times.filter((time) => time < '12:00')],
    ['Afternoon', times.filter((time) => time >= '12:00')],
  ];
  const timeError = problem?.fields?.start_time ?? problem?.fields?.end_time;

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-4xl">
      <div className="flex items-center gap-4">
        <ObjectIcon object={objects.appointments} />
        <h1 className="text-2xl font-bold">{appointment ? `Edit ${appointment.appointment_number}` : 'New appointment'}</h1>
      </div>
      <div className="mt-5"><FormError>{problem?.message}</FormError></div>

      <div className="card mt-5 divide-y divide-line">
        <div className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
          {field({ name: 'account_id', label: 'Account', type: 'lookup', object: 'accounts', required: true })}
          {field({ name: 'doctor_id', label: 'Doctor', type: 'lookup', object: 'doctors', required: true })}
          {field({ name: 'date', label: 'Date', type: 'date', required: true })}
          <label className="font-semibold">
            Length
            <select className="input mt-1 font-normal" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
              {lengths.map((length) => <option key={length} value={length}>{showLength(length)}</option>)}
            </select>
          </label>
        </div>

        <fieldset className="p-5">
          <legend className="float-left mb-1 w-full text-lg font-bold">Time</legend>
          <div className="clear-both">
            {values.start_time ? (
              <p>
                <strong>{showTime(values.start_time)} to {showTime(toTime(toMinutes(values.start_time) + minutes))}</strong>
                {ready && <>, {showDay(values.date)}</>}
              </p>
            ) : (
              <p className="text-soft">{ready ? 'Choose a free time.' : 'Choose a doctor and a date to see the free times.'}</p>
            )}
            {taken && <p role="alert" className="mt-1 font-medium text-danger">This time is not free. Please choose another one.</p>}
            {timeError && !taken && <p className="mt-1 font-medium text-danger">{timeError}</p>}
            {free.error && <p className="mt-1 text-danger">{free.error.message}</p>}
            {ready && free.loading && <p className="mt-3 text-soft">Looking for free times…</p>}
            {ready && free.data && !free.loading && !times.length && <p className="mt-3 text-soft">No free times on this day. Try another date or a shorter length.</p>}
            {groups.map(([name, list]) => list.length > 0 && (
              <div key={name} className="mt-4">
                <h3 className="text-sm font-semibold text-soft">{name}</h3>
                <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
                  {list.map((time) => {
                    const chosen = time === values.start_time;
                    return (
                      <button
                        key={time}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => set('start_time')(time)}
                        className={`rounded-md border py-2 font-medium tabular-nums ${chosen ? 'border-brand bg-brand text-white' : 'border-[#aab3c3] hover:border-brand hover:bg-brand-light'}`}
                      >
                        {showTime(time)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
          {field({ name: 'type', label: 'Type', type: 'choice', options: APPOINTMENT_TYPES, required: true })}
          {field({ name: 'status', label: 'Status', type: 'choice', options: appointment ? APPOINTMENT_STATUSES : NEW_APPOINTMENT_STATUSES, required: true })}
          {values.status === 'Cancelled' && field({ name: 'cancellation_reason', label: 'Cancellation reason', wide: true })}
          {field({ name: 'reason', label: 'Reason for the visit', wide: true })}
          {field({ name: 'notes', label: 'Notes', type: 'long', wide: true, help: 'The reason and the notes are never put in emails.' })}
        </div>

        <div className="flex justify-end gap-3 p-5">
          <Button onClick={() => window.history.back()}>Cancel</Button>
          <Button type="submit" look="main" disabled={busy}>{busy ? 'Saving…' : appointment ? 'Save' : 'Book appointment'}</Button>
        </div>
      </div>
    </form>
  );
}
