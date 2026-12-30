-- The bureau's own file: on the player's terminal from the start, no request needed.
-- Only what the bureau already knows when the case opens. Never the answer.
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- victim, witness, suspect or missing
  link TEXT NOT NULL, -- how they are tied to the case
  added_on TEXT NOT NULL -- YYYY-MM-DD
);

INSERT INTO persons_of_interest (id, full_name, role, link, added_on) VALUES
  (1, 'Walter Penrose', 'missing', 'Bookkeeper, 58; due to testify against Gideon Thrale on 22 December', '2026-12-18'),
  (2, 'Gideon Thrale', 'suspect', 'Moneylender, awaiting trial; in a cell since 9 October, so not in the car', '2026-12-18'),
  (3, 'Olga Renshaw', 'witness', 'Lives across from 31 Pawn Street; saw the black car', '2026-12-18');
