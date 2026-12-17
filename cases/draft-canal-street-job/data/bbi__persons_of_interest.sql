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
  (1, 'Edwin Mercer', 'victim', 'Owner of Mercer''s Jewellers, 27 Canal Street', '2027-01-04'),
  (2, 'Felix Amadi', 'witness', 'Night porter at the Canalside Hotel; saw the van leave Lantern Alley', '2027-01-04');
