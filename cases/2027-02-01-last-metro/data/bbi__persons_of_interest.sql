-- The bureau's own file: on the player's terminal from the start, no request needed.
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- victim, witness, suspect or missing
  link TEXT NOT NULL, -- how they are tied to the case
  added_on TEXT NOT NULL -- YYYY-MM-DD
);

INSERT INTO persons_of_interest (id, full_name, role, link, added_on) VALUES
  (1, 'Conrad Vail', 'victim', 'Company registrar, 40 Bellfounders Walk; found dead in room 508, The Halcyon', '2027-01-31'),
  (2, 'Isolde Farraday', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (3, 'Crispin Holloway', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (4, 'Marguerite Sable', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (5, 'Ottoline Drake', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (6, 'Lionel Ashcombe', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (7, 'Philomena Wraxall', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (8, 'Jerome Tennant', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (9, 'Beatrix Colquhoun', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (10, 'Silas Merriweather', 'suspect', 'Client of Vail''s; at his dinner on 30 January', '2027-01-31'),
  (11, 'Agatha Rusk', 'witness', 'Chambermaid at The Halcyon; found him on Sunday morning', '2027-01-31');
