-- Optional: the bureau's own file, on the terminal from the start (no request, not listed in case.yaml).
-- Only what the bureau knows when the case opens, never the answer. Leave it out and the table is empty.
-- data/bbi__evidence_log.sql works the same way; bbi__known_offenders.sql and bbi__agents.sql add rows
-- (INSERTs only) to the bureau-wide tables in world/bureau/. See docs/CASE_FORMAT.md.
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- victim, witness, suspect or missing
  link TEXT NOT NULL, -- how they are tied to the case
  added_on TEXT NOT NULL -- YYYY-MM-DD
);

INSERT INTO persons_of_interest (id, full_name, role, link, added_on) VALUES
  (1, 'Ida Marsh', 'missing', 'Cleared out her flat on Coldwater Lane; not seen since', '2027-01-04'),
  (2, 'Bram Ostrowski', 'witness', 'Her landlord; heard her on the phone before she left', '2027-01-04');
