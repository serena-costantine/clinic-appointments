// Dates are "2026-01-31" and times are "14:30", always in clinic time.

const asDate = (date) => new Date(`${date}T00:00:00Z`);
const show = (date, options) => asDate(date).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

export const showDate = (date) => show(date, { day: 'numeric', month: 'short', year: 'numeric' });
export const showDay = (date) => show(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const showShortDay = (date) => show(date, { weekday: 'short', day: 'numeric' });
export const showDateTime = (moment) =>
  new Date(moment).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

export function showTime(time) {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export const today = (timeZone) => new Date().toLocaleDateString('en-CA', { timeZone });

export function addDays(date, days) {
  const result = asDate(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export const startOfWeek = (date) => addDays(date, -((asDate(date).getUTCDay() + 6) % 7));

export const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function showLength(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ');
}
