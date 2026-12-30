-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: plate
-- The porter's four facts: green, a van, ASH-7..2, a Quickline sticker (the hire firm owns it).
SELECT plate
FROM vehicles
WHERE colour = 'green'
  AND body = 'van'
  AND plate LIKE 'ASH-7%2'
  AND owner = 'Quickline Van Hire';

-- objective: main
-- On hire at 23:52: went out before the alarm, came back after it.
SELECT customer_name
FROM rentals
WHERE plate = 'ASH-7302'
  AND out_at <= '2027-01-03 23:52:00'
  AND returned_at >= '2027-01-03 23:52:00';
