CREATE TABLE calls (
  id INTEGER PRIMARY KEY,
  caller TEXT NOT NULL, -- the number that dialled
  callee TEXT NOT NULL,
  started_at TEXT NOT NULL, -- local time, YYYY-MM-DD HH:MM:SS
  duration_s INTEGER NOT NULL
);

INSERT INTO calls (id, caller, callee, started_at, duration_s) VALUES
  (1, '555-0142', '555-0177', '2027-01-03 18:02:00', 64),
  (2, '555-0121', '555-0142', '2027-01-03 19:40:00', 310),
  (3, '555-0142', '555-0163', '2027-01-03 21:15:00', 25),
  (4, '555-0190', '555-0142', '2027-01-03 22:05:00', 12), -- the landlord calls her: not a call she made
  (5, '555-0177', '555-0121', '2027-01-03 23:30:00', 98);
