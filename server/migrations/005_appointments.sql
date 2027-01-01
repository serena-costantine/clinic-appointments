CREATE EXTENSION IF NOT EXISTS btree_gist;

-- starts_at and ends_at are clinic wall-clock times.
CREATE TABLE appointments (
  id                  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_number  text GENERATED ALWAYS AS
                        ('APT-' || lpad(id::text, greatest(6, length(id::text)), '0')) STORED,
  account_id          integer NOT NULL REFERENCES accounts (id) ON DELETE RESTRICT,
  doctor_id           integer NOT NULL REFERENCES doctors (id) ON DELETE RESTRICT,
  starts_at           timestamp NOT NULL,
  ends_at             timestamp NOT NULL,
  type                text NOT NULL DEFAULT 'Consultation',
  status              text NOT NULL DEFAULT 'Scheduled'
                        CHECK (status IN ('Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-show')),
  reason              text,
  notes               text,
  cancellation_reason text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          integer REFERENCES users (id) ON DELETE SET NULL,
  updated_at          timestamptz NOT NULL DEFAULT now(),
  updated_by          integer REFERENCES users (id) ON DELETE SET NULL,

  CONSTRAINT appointments_end_after_start CHECK (ends_at > starts_at),
  CONSTRAINT appointments_same_day CHECK (starts_at::date = ends_at::date),
  CONSTRAINT appointments_opening_hours CHECK (starts_at::time >= '08:00' AND ends_at::time <= '18:00'),

  -- The database itself refuses overlaps, even if two people save at the same moment.
  -- '[)' means the end is not included, so 10:00-10:30 then 10:30-11:00 is fine.
  CONSTRAINT appointments_doctor_overlap EXCLUDE USING gist
    (doctor_id WITH =, tsrange(starts_at, ends_at, '[)') WITH &&) WHERE (status <> 'Cancelled'),
  CONSTRAINT appointments_account_overlap EXCLUDE USING gist
    (account_id WITH =, tsrange(starts_at, ends_at, '[)') WITH &&) WHERE (status <> 'Cancelled')
);

CREATE INDEX appointments_starts_at ON appointments (starts_at);
CREATE INDEX appointments_account ON appointments (account_id);
CREATE INDEX appointments_doctor ON appointments (doctor_id);
