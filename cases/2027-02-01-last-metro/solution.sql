-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: card
-- Opened 508 in the doctor's window, and isn't the card Vail had used since he checked in.
SELECT card_id
FROM key_card_log
WHERE room = 508
  AND door = 'room'
  AND used_at BETWEEN '2027-01-30 22:45:00' AND '2027-01-30 23:30:00'
  AND card_id <> (
    SELECT k.card_id
    FROM key_card_log AS k
    JOIN guests AS g ON g.room = k.room
    WHERE g.guest_name = 'Conrad Vail'
      AND k.used_at >= g.check_in
    ORDER BY k.used_at
    LIMIT 1
  );

-- objective: main
-- A suspect whose phone was silent for over 20 minutes across 23:07, and who wasn't on the metro.
WITH silences AS (
  SELECT
    phone,
    pinged_at,
    LAG(pinged_at) OVER (PARTITION BY phone ORDER BY pinged_at) AS previous
  FROM tower_pings
)
SELECT p.full_name
FROM persons_of_interest AS p
JOIN subscribers AS s ON s.full_name = p.full_name
JOIN silences AS q ON q.phone = s.phone
WHERE p.role = 'suspect'
  AND q.previous < '2027-01-30 23:07:26'
  AND q.pinged_at > '2027-01-30 23:07:26'
  AND julianday(q.pinged_at) - julianday(q.previous) > 20.0 / (24 * 60)
  AND NOT EXISTS (
    SELECT 1
    FROM taps AS t
    JOIN sparrow_cards AS c ON c.card_no = t.card_no
    WHERE c.holder = p.full_name
      AND t.tapped_at BETWEEN '2027-01-30 22:00:00' AND '2027-01-31 01:00:00'
  );
