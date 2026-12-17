-- Empty unless the case supplies data/bbi__evidence_log.sql (its own CREATE TABLE and INSERTs).
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);
