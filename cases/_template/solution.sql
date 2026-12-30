-- Reference queries: the player reads them in the solution once the case is over. One per objective, each after a line "-- objective: <id>".
-- Each must return exactly one row and one column: the answer.

-- objective: phone
SELECT phone FROM residents WHERE full_name = 'Ida Marsh';

-- objective: main
SELECT r.full_name
FROM calls AS c
JOIN residents AS r ON r.phone = c.callee
WHERE c.caller = (SELECT phone FROM residents WHERE full_name = 'Ida Marsh')
ORDER BY c.started_at DESC
LIMIT 1;
