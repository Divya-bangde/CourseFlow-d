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
