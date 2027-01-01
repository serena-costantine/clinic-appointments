CREATE TABLE accounts (
  id                      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_number          text GENERATED ALWAYS AS
                            ('ACC-' || lpad(id::text, greatest(6, length(id::text)), '0')) STORED,
  first_name              text NOT NULL,
  last_name               text NOT NULL,
  email                   text NOT NULL,
  phone                   text NOT NULL,
  second_phone            text,
  date_of_birth           date,
  gender                  text,
  address                 text,
  city                    text,
  country                 text,
  blood_type              text,
  allergies               text,
  medical_notes           text,
  emergency_contact_name  text,
  emergency_contact_phone text,
  insurance_provider      text,
  insurance_policy_number text,
  status                  text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  owner_id                integer REFERENCES users (id) ON DELETE RESTRICT,
  created_at              timestamptz NOT NULL DEFAULT now(),
  created_by              integer REFERENCES users (id) ON DELETE SET NULL,
  updated_at              timestamptz NOT NULL DEFAULT now(),
  updated_by              integer REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX accounts_name ON accounts (lower(last_name), lower(first_name));
CREATE INDEX accounts_owner ON accounts (owner_id);
