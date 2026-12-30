-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: account
-- The biggest payment of the week before Christmas.
SELECT paid_into
FROM payments
WHERE paid_at BETWEEN '2026-12-14 00:00:00' AND '2026-12-20 23:59:59'
ORDER BY amount DESC
LIMIT 1;

-- objective: main
-- Money out of the coal company's account, to a person and not a business.
SELECT DISTINCT a.holder
FROM transactions AS t
JOIN accounts AS a ON a.account_no = t.counterparty
WHERE t.account_no = '6640-2917'
  AND t.amount < 0
  AND a.type = 'personal';
