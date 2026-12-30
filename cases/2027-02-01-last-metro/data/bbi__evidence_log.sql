-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('008-01', 'Two brandy glasses, one untouched', 'Room 508, The Halcyon', '2027-01-31 09:50:00', 'Marguerite Oyelaran'),
  ('008-02', 'Key card, no room number', 'Ashtray by the fifth-floor lift, The Halcyon', '2027-01-31 10:25:00', 'Desmond Achebe'),
  ('008-03', 'Vail''s client book, one page cut out', 'Desk, 40 Bellfounders Walk', '2027-01-31 14:10:00', 'Ambrose Lindgren');
