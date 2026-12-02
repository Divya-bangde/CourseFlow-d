CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS student_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id),
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS student_sessions_expiry ON student_sessions(expires_at);
