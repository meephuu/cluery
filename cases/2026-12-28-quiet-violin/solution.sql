-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: locker
-- The latest time in Saturday's log.
SELECT locker_no
FROM locker_log
ORDER BY opened_at DESC
LIMIT 1;

-- objective: main
-- The locker, in the month it was opened.
SELECT renter_name
FROM locker_rentals
WHERE locker_no = 163
  AND month = 'December';
