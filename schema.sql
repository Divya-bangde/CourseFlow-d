CREATE TABLE IF NOT EXISTS learner_enrollment (
  learner TEXT NOT NULL, course TEXT NOT NULL, enrolled_at TEXT NOT NULL,
  PRIMARY KEY (learner, course)
) STRICT;
CREATE TABLE IF NOT EXISTS learner_bookmark (
  learner TEXT NOT NULL, course TEXT NOT NULL, PRIMARY KEY (learner, course)
) STRICT;
CREATE TABLE IF NOT EXISTS learner_completion (
  learner TEXT NOT NULL, course TEXT NOT NULL, lesson TEXT NOT NULL, completed_at TEXT NOT NULL,
  PRIMARY KEY (learner, course, lesson)
) STRICT;
CREATE TABLE IF NOT EXISTS learner_note (
  learner TEXT NOT NULL, course TEXT NOT NULL, lesson TEXT NOT NULL, body TEXT NOT NULL,
  PRIMARY KEY (learner, course, lesson)
) STRICT;
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY NOT NULL,
  request_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  course TEXT NOT NULL,
  message TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('guidance', 'assistant', 'course')),
  status TEXT NOT NULL CHECK (status IN ('new', 'contacted', 'closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS leads_created ON leads(created_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS workflow_events (
  id INTEGER PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  event TEXT NOT NULL CHECK (event IN ('lead.captured', 'lead.status_changed')),
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS workflow_events_lead ON workflow_events(lead_id, id DESC);

CREATE TRIGGER IF NOT EXISTS capture_lead_event AFTER INSERT ON leads BEGIN
  INSERT INTO workflow_events(lead_id, event, detail, created_at)
  VALUES (new.id, 'lead.captured', 'Inquiry saved and added to the follow-up queue.', new.created_at);
END;

CREATE TRIGGER IF NOT EXISTS change_lead_event AFTER UPDATE OF status ON leads WHEN old.status <> new.status BEGIN
  INSERT INTO workflow_events(lead_id, event, detail, created_at)
  VALUES (new.id, 'lead.status_changed', 'Status changed from ' || old.status || ' to ' || new.status || '.', new.updated_at);
END;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL, expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS admin_sessions_expiry ON admin_sessions(expires_at);

CREATE TABLE IF NOT EXISTS request_limits (
  bucket TEXT NOT NULL, subject TEXT NOT NULL, count INTEGER NOT NULL, expires_at INTEGER NOT NULL,
  PRIMARY KEY (bucket, subject)
) STRICT;
CREATE INDEX IF NOT EXISTS request_limits_expiry ON request_limits(expires_at);
