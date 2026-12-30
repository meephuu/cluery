-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('001-01', 'Man''s overcoat, grey wool, no name in the lining', 'The Starlight Ballroom, cloakroom, hook 118', '2026-12-13 02:05:00', 'Winifred Ashe'),
  ('001-02', 'Two latchkeys on a ring', 'Grey overcoat, left pocket', '2026-12-13 02:20:00', 'Marguerite Oyelaran');
