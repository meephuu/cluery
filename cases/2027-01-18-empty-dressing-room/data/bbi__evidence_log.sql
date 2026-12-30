-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL, -- where it was found
  found_on TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL -- the agent who logged it (agents.full_name)
);

INSERT INTO evidence_log (item_no, description, found_at, found_on, logged_by) VALUES
  ('006-01', 'Silver shoe, left foot', 'Dressing room 1, Vesper Theatre', '2027-01-15 09:10:00', 'Marguerite Oyelaran'),
  ('006-02', 'Stage-door book: no visitors signed in after the second show', 'Stage door, Marquee Street', '2027-01-15 09:40:00', 'Celestine Okoro'),
  ('006-03', 'Lyrebird line trace refused without a warrant: ransom call at 01:20 to 555-0186', 'Bureau office, Ashbury', '2027-01-15 11:05:00', 'Imelda Szymanski');
