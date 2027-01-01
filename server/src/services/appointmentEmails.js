import { queueEmail } from './emailQueue.js';
import { appointmentEmail } from './emailTemplates.js';

async function send(db, kind, person, appointment) {
  await queueEmail(db, {
    to: person === 'client' ? appointment.account_email : appointment.doctor_email,
    kind,
    appointmentId: appointment.id,
    ...appointmentEmail(kind, person, appointment),
  });
}

const PEOPLE = [['client', 'account_id'], ['doctor', 'doctor_id']];

// Compares the appointment before and after a change, and tells each person what changed for them.
// before is null for a new appointment, after is null for a deleted one.
export async function emailAboutChange(db, before, after, now) {
  const matters = (item) => item && item.status !== 'Cancelled' && `${item.date} ${item.end_time}:00` >= now;
  const was = matters(before);
  const is = matters(after);

  for (const [person, idField] of PEOPLE) {
    const samePerson = was && is && before[idField] === after[idField];
    if (samePerson) {
      const moved = ['date', 'start_time', 'end_time', 'doctor_id', 'account_id']
        .some((name) => before[name] !== after[name]);
      if (moved) await send(db, 'moved', person, after);
      continue;
    }
    if (was) await send(db, 'cancelled', person, before);
    if (is) await send(db, 'booked', person, after);
  }
}
