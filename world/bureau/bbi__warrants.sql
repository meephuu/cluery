-- Starts empty in every case: the game adds a row each time a checkpoint wins a warrant.
-- Cases can't supply this table.
CREATE TABLE warrants (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL, -- the organisation whose records it opens
  granted_at TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  judge TEXT NOT NULL,
  reason TEXT NOT NULL
);
