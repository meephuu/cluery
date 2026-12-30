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
  (1, 'Ivy Fennimore', 'missing', 'Typist, 24; last seen leaving work on Copper Street on Thursday 10 December', '2026-12-14'),
  (2, 'Agatha Birch', 'witness', 'Ivy Fennimore''s landlady; knew the latchkeys', '2026-12-14');
