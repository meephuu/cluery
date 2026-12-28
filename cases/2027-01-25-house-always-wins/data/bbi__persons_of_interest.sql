-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- victim, witness, suspect or missing
  link TEXT NOT NULL, -- how they are tied to the case
  added_on TEXT NOT NULL -- YYYY-MM-DD
);

INSERT INTO persons_of_interest (id, full_name, role, link, added_on) VALUES
  (1, 'Gilbert Sowerby', 'victim', 'Machinist, Northgate; lost his savings on the Golden Magpie', '2027-01-22'),
  (2, 'Edna Sowerby', 'witness', 'His wife; brought us the bank slips', '2027-01-22'),
  (3, 'Delphine Holt', 'suspect', 'Arrested at a cash machine on 22 January; one of the six account holders', '2027-01-23');
