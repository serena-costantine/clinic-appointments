CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  first_name    text NOT NULL,
  last_name     text NOT NULL,
  email         text NOT NULL,
  phone         text,
  role          text NOT NULL DEFAULT 'Regular User' CHECK (role IN ('Regular User', 'System Admin')),
  is_active     boolean NOT NULL DEFAULT true,
  password_hash text,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    integer REFERENCES users (id) ON DELETE SET NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    integer REFERENCES users (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
