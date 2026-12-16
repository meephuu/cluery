-- One table per file: its CREATE TABLE and INSERTs. SQLite dialect. Aim for 50 to 500 rows.
CREATE TABLE residents (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL
);

INSERT INTO residents (id, full_name, address, phone) VALUES
  (1, 'Ida Marsh', '14 Coldwater Lane', '555-0142'),
  (2, 'Tomas Vey', '3 Ferris Row', '555-0177'),
  (3, 'Nell Okafor', '88 Quayside', '555-0121'),
  (4, 'Bram Ostrowski', '14 Coldwater Lane', '555-0190'),
  (5, 'Lena Hart', '201 Mill Street', '555-0163');
