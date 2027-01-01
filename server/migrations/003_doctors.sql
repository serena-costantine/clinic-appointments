CREATE TABLE doctors (
  id                  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  first_name          text NOT NULL,
  last_name           text NOT NULL,
  email               text NOT NULL,
  phone               text,
  license_number      text NOT NULL,
  specialty           text NOT NULL,
  years_of_experience integer CHECK (years_of_experience BETWEEN 0 AND 80),
  consultation_fee    numeric(10, 2) CHECK (consultation_fee >= 0),
  room                text,
  bio                 text,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          integer REFERENCES users (id) ON DELETE SET NULL,
  updated_at          timestamptz NOT NULL DEFAULT now(),
  updated_by          integer REFERENCES users (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX doctors_email_unique ON doctors (lower(email));
CREATE UNIQUE INDEX doctors_license_unique ON doctors (lower(license_number));
