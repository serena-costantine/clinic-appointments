import { config } from '../config.js';

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout({ hello, intro, rows = [], button, outro }) {
  const text = [
    `Hello ${hello},`,
    intro,
    rows.map(([label, value]) => `${label}: ${value}`).join('\n'),
    button ? `${button.label}: ${button.url}` : '',
    outro,
    config.clinicName,
  ].filter(Boolean).join('\n\n');

  const table = rows
    .map(([label, value]) => `<tr>
      <td style="padding:8px 16px 8px 0;color:#5b6678">${escapeHtml(label)}</td>
      <td style="padding:8px 0;font-weight:600">${escapeHtml(value)}</td></tr>`)
    .join('');
  const html = `<!doctype html><html><body style="margin:0;background:#eef1f6;padding:24px;font-family:Segoe UI,Arial,sans-serif;color:#1b2436">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:8px;padding:28px">
    <p>Hello ${escapeHtml(hello)},</p>
    <p>${escapeHtml(intro)}</p>
    ${table && `<table style="border-collapse:collapse;margin:16px 0">${table}</table>`}
    ${button ? `<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="background:#2846b8;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">${escapeHtml(button.label)}</a></p>` : ''}
    ${outro ? `<p style="color:#5b6678">${escapeHtml(outro)}</p>` : ''}
    <p>${escapeHtml(config.clinicName)}</p>
  </div></body></html>`;
  return { text, html };
}

const showDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });

const showTime = (time) => {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

const words = {
  booked: ['Appointment booked', 'is booked'],
  moved: ['Appointment changed', 'has changed. These are the new details'],
  cancelled: ['Appointment cancelled', 'is cancelled'],
};

// The reason for the visit and medical notes are left out on purpose: email is not private enough.
export function appointmentEmail(kind, person, appointment) {
  const [title, sentence] = words[kind];
  const client = person === 'client';
  const subject = `${title}: ${showDate(appointment.date)}, ${showTime(appointment.start_time)}`;
  const whose = client
    ? `Your appointment with Dr. ${appointment.doctor_name}`
    : `Your appointment with ${appointment.account_name}`;
  return {
    subject,
    ...layout({
      hello: client ? appointment.account_name : `Dr. ${appointment.doctor_name}`,
      intro: `${whose} ${sentence}.`,
      rows: [
        ['Date', showDate(appointment.date)],
        ['Time', `${showTime(appointment.start_time)} to ${showTime(appointment.end_time)}`],
        client ? ['Doctor', `Dr. ${appointment.doctor_name}`] : ['Client', appointment.account_name],
        ...(appointment.room ? [['Room', appointment.room]] : []),
        ['Number', appointment.appointment_number],
      ],
      outro: client && kind !== 'cancelled' ? "If you can't come, please contact the clinic." : '',
    }),
  };
}

export function passwordEmail(user, token) {
  return {
    subject: 'Reset your password',
    ...layout({
      hello: user.first_name,
      intro: 'Someone asked to reset your password. If it was you, choose a new one.',
      button: { label: 'Choose a password', url: `${config.appUrl}/set-password#${token}` },
      outro: "This link works for 1 hour. If you didn't ask for this, ignore this email.",
    }),
  };
}
