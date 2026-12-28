-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('004-01', 'Server from the Golden Magpie, still running', 'Back room, 88 Encore Street', '2027-01-22 21:35:00', 'Rupert Haverford'),
  ('004-02', 'Six telephones, one taped to each account number', 'Back room, 88 Encore Street', '2027-01-22 21:50:00', 'Marguerite Oyelaran'),
  ('004-03', 'Copy of the site''s deposits and payouts', 'Bureau office, Ashbury', '2027-01-23 10:15:00', 'Philippa Grantham');
