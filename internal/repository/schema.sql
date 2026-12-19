CREATE TABLE events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL DEFAULT '',
  all_day     INTEGER NOT NULL CHECK (all_day IN (0, 1)),
  start_at    TEXT    NOT NULL,
  end_at      TEXT    NOT NULL,
  time_zone   TEXT    NOT NULL,
  location    TEXT    NOT NULL DEFAULT '',
  notes       TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL,
  CHECK (start_at <> '' AND start_at < end_at)
) STRICT;

CREATE INDEX events_start_end ON events (start_at, end_at);
