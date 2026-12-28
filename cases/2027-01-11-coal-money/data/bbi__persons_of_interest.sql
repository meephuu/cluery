-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- victim, witness, suspect or missing
  link TEXT NOT NULL, -- how they are tied to the case
  added_on TEXT NOT NULL -- YYYY-MM-DD
);

INSERT INTO persons_of_interest (id, full_name, role, link, added_on) VALUES
  (1, 'Hester Pryor', 'witness', 'Treasurer of the Saltgate Seamen''s Benevolent Fund; found the empty coal store', '2027-01-11'),
  (2, 'Barnard Oyston', 'witness', 'Chair of the Fund; signed the payment on trust', '2027-01-11');
