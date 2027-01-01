import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { query } from '../db.js';

const MAX_TRIES = 5;
const folder = process.env.EMAIL_FOLDER || fileURLToPath(new URL('../../sent-emails', import.meta.url));

export const sendsEmail = Boolean(config.smtp.host);

const smtp = sendsEmail
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      requireTLS: config.smtp.port === 587,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.password } : undefined,
    })
  : null;

// Pass the transaction as db, so the email is only queued if the booking is saved.
export async function queueEmail(db, { to, kind, appointmentId = null, subject, text, html }) {
  await db.query(
    `INSERT INTO emails (appointment_id, kind, to_email, subject, body_text, body_html)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [appointmentId, kind, to, subject, text, html],
  );
}

async function deliver(email) {
  if (smtp) {
    await smtp.sendMail({
      from: { name: config.clinicName, address: config.mailFrom },
      to: { name: '', address: email.to_email },
      subject: email.subject,
      text: email.body_text,
      html: email.body_html,
    });
    return 'Sent';
  }
  // No SMTP settings yet: save the email as a page that can be opened in a browser.
  await mkdir(folder, { recursive: true });
  const safeName = email.to_email.replace(/[^a-z0-9]+/gi, '-');
  const top = `<!-- To: ${email.to_email.replace(/-->/g, '')} | ${email.subject.replace(/-->/g, '')} -->\n`;
  const name = `${String(email.id).padStart(5, '0')}-${email.kind}-${safeName}.html`;
  await writeFile(join(folder, name), top + email.body_html);
  return 'Saved';
}

let running = null;

// Sends everything that is waiting. A failed email is tried again later, up to 5 times.
export function sendWaitingEmails() {
  running ??= (async () => {
    for (;;) {
      const { rows: [email] } = await query(`
        UPDATE emails SET status = 'Sending', tries = tries + 1, next_try_at = now() + interval '5 minutes'
        WHERE id = (
          SELECT id FROM emails WHERE status IN ('Waiting', 'Sending') AND next_try_at <= now()
          ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
        ) RETURNING *`);
      if (!email) return;
      try {
        const status = await deliver(email);
        // The text is no longer needed, and password links should not stay in the database.
        await query(
          `UPDATE emails SET status = $2, sent_at = now(), last_error = NULL,
             body_text = NULL, body_html = NULL WHERE id = $1`,
          [email.id, status],
        );
      } catch (error) {
        console.error(`Email ${email.id} was not sent:`, error.message);
        await query(
          `UPDATE emails SET status = $2, last_error = $3,
             next_try_at = now() + make_interval(mins => $4) WHERE id = $1`,
          [email.id, email.tries >= MAX_TRIES ? 'Failed' : 'Waiting', error.message.slice(0, 500), 2 ** email.tries],
        );
      }
    }
  })().finally(() => { running = null; });
  return running;
}

// Starts sending without making the user wait.
export const sendSoon = () => {
  sendWaitingEmails().catch((error) => console.error('Email queue problem:', error.message));
};

export function startEmailQueue() {
  sendSoon();
  return setInterval(sendSoon, 30 * 1000);
}
