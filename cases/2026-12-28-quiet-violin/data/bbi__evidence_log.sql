-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('003-01', 'Violin in its case, C. Wyndham inside the lid, strings let down', 'Ashbury Central, left-luggage hall, bench', '2026-12-26 23:55:00', 'Desmond Achebe'),
  ('003-02', 'Concert programme, 24 December, folded once', 'Inside the violin case', '2026-12-27 00:10:00', 'Marguerite Oyelaran');
