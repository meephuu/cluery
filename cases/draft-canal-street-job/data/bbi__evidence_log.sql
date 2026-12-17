-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('001-01', 'Rear door lock, forced with a bar', '27 Canal Street, rear door', '2027-01-04 00:35:00', 'Marguerite Oyelaran'),
  ('001-02', 'Photographs of tyre marks by the bins, too washed out to cast', 'Lantern Alley, behind 27 Canal Street', '2027-01-04 00:50:00', 'Marguerite Oyelaran'),
  ('001-03', 'Three empty display trays', '27 Canal Street, shop floor', '2027-01-04 01:10:00', 'Marguerite Oyelaran'),
  ('001-04', 'Alarm log from the monitoring company: alarm at 23:52', 'Mercer''s Jewellers, alarm panel', '2027-01-04 08:30:00', 'Imelda Szymanski');
