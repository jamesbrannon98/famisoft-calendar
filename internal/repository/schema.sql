CREATE TABLE users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  username       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT    NOT NULL,
  is_admin       INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
) STRICT;

CREATE UNIQUE INDEX users_one_admin ON users (is_admin) WHERE is_admin = 1;

CREATE TABLE family_code (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  code_hash   TEXT    NOT NULL,
  created_at  TEXT    NOT NULL
) STRICT;

CREATE TABLE sessions (
  token_hash  TEXT    PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at  TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL
) STRICT;

CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL DEFAULT '',
  all_day     INTEGER NOT NULL CHECK (all_day IN (0, 1)),
  start_at    TEXT    NOT NULL,
  end_at      TEXT    NOT NULL,
  time_zone   TEXT    NOT NULL,
  location    TEXT    NOT NULL DEFAULT '',
  notes       TEXT    NOT NULL DEFAULT '',
  created_by  INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by  INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL,
  CHECK (start_at <> '' AND start_at < end_at)
) STRICT;

CREATE INDEX events_start_end ON events (start_at, end_at);

CREATE TABLE tasks (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT    NOT NULL,
  notes         TEXT    NOT NULL DEFAULT '',
  due_date      TEXT    NOT NULL DEFAULT '',
  status  TEXT    NOT NULL CHECK (status IN ('toDo', 'inProgress', 'done')),
  sort_order    INTEGER NOT NULL,
  completed_at  TEXT    NOT NULL DEFAULT '',
  created_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL,
  CHECK (title <> '')
) STRICT;

CREATE INDEX tasks_status_order ON tasks (status, sort_order);
