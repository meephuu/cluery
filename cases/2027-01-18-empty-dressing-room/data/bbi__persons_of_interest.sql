-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- victim, witness, suspect or missing
  link TEXT NOT NULL, -- how they are tied to the case
  added_on TEXT NOT NULL -- YYYY-MM-DD
);

INSERT INTO persons_of_interest (id, full_name, role, link, added_on) VALUES
  (1, 'Liliane Aubry', 'missing', 'Singer at the Vesper Theatre; last seen in her dressing room on 14 January', '2027-01-15'),
  (2, 'Bertrand Quayle', 'witness', 'Manager of the Vesper; took the ransom call at home on 555-0186', '2027-01-15'),
  (3, 'Josiah Pike', 'witness', 'Stage-door keeper; saw a blue car leave', '2027-01-15');
