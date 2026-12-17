-- Bureau-wide: the same in every case. A case may add rows with data/bbi__agents.sql (INSERTs only).
-- The player is Agent A-1147; their own name is still to decide (docs/WORLD.md), so they are not listed.
CREATE TABLE agents (
  agent_no TEXT PRIMARY KEY, -- e.g. A-1147
  full_name TEXT NOT NULL,
  rank TEXT NOT NULL,
  office TEXT NOT NULL,
  joined_on TEXT NOT NULL
);

INSERT INTO agents (agent_no, full_name, rank, office, joined_on) VALUES
  ('A-0003', 'Dolores Vane', 'Bureau Chief', 'Ashbury', '1996-09-02'),
  ('A-0218', 'Marguerite Oyelaran', 'Evidence Technician', 'Ashbury', '2004-03-15'),
  ('A-0377', 'Ambrose Lindgren', 'Senior Special Agent', 'Ashbury', '2008-11-03'),
  ('A-0512', 'Celestine Okoro', 'Special Agent', 'Ashbury', '2012-06-18'),
  ('A-0640', 'Rupert Haverford', 'Special Agent', 'Ashbury', '2015-01-12'),
  ('A-0791', 'Imelda Szymanski', 'Records Clerk', 'Ashbury', '2017-08-28'),
  ('A-0855', 'Desmond Achebe', 'Special Agent', 'Ashbury', '2019-04-01'),
  ('A-0902', 'Philippa Grantham', 'Forensic Accountant', 'Ashbury', '2020-10-05'),
  ('A-1033', 'Lucius Montague', 'Special Agent', 'Port Osbourne', '2022-02-14'),
  ('A-1101', 'Winifred Ashe', 'Field Agent', 'Ashbury', '2025-09-01');
