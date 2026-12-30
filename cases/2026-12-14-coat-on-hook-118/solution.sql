-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: main
-- One hook, one line in the book.
SELECT guest_name
FROM coat_checks
WHERE hook = 118;
