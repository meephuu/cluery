-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('002-01', 'Man''s felt hat, W.P. on the band', '31 Pawn Street, pavement', '2026-12-18 18:40:00', 'Celestine Okoro'),
  ('002-02', 'Stamped letter to a sister in Port Osbourne, not posted', '31 Pawn Street, gutter', '2026-12-18 18:45:00', 'Celestine Okoro');
