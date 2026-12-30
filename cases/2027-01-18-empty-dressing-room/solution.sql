-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: plate
-- A blue car, through Gate 4 between 23:00 and 23:30, paid in cash.
SELECT v.plate
FROM toll_crossings AS c
JOIN vehicles AS v ON v.plate = c.plate
WHERE c.gate = 'Gate 4 Highcliff Road'
  AND c.crossed_at BETWEEN '2027-01-14 23:00:00' AND '2027-01-14 23:30:00'
  AND c.paid_by = 'cash'
  AND v.colour = 'blue'
  AND v.body = 'car';

-- objective: main
-- The line that rang at 01:20, the address its card was posted to, and who there works for the theatre.
SELECT r.full_name
FROM calls AS c
JOIN subscribers AS s ON s.phone = c.caller
JOIN residents AS r ON r.address = s.address
WHERE c.callee = '555-0186'
  AND c.started_at BETWEEN '2027-01-15 01:15:00' AND '2027-01-15 01:25:00'
  AND r.occupation IN ('driver', 'stagehand', 'usher');
