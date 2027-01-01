-- 'Saved' means it was put in a folder because no SMTP account is set up yet.
-- Emails wait here and are sent after the booking is saved.
CREATE TABLE emails (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id integer REFERENCES appointments (id) ON DELETE SET NULL,
  kind           text NOT NULL,
  to_email       text NOT NULL,
  subject        text NOT NULL,
  body_text      text,
  body_html      text,
  status         text NOT NULL DEFAULT 'Waiting' CHECK (status IN ('Waiting', 'Sending', 'Sent', 'Saved', 'Failed')),
  tries          integer NOT NULL DEFAULT 0,
  next_try_at    timestamptz NOT NULL DEFAULT now(),
  last_error     text,
  sent_at        timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX emails_to_send ON emails (next_try_at) WHERE status IN ('Waiting', 'Sending');
CREATE INDEX emails_appointment ON emails (appointment_id);
