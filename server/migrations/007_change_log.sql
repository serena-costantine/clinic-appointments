CREATE TABLE change_log (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  object     text NOT NULL,
  record_id  integer NOT NULL,
  action     text NOT NULL CHECK (action IN ('Created', 'Updated', 'Deleted')),
  changes    jsonb NOT NULL DEFAULT '{}',
  user_id    integer REFERENCES users (id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX change_log_record ON change_log (object, record_id, changed_at DESC);
