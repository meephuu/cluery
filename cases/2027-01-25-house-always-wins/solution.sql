-- Reference queries: the player reads them in the solution once the case is over. One per objective; each returns one row and one column.

-- objective: account
-- The biggest total, not the most deposits or the biggest one.
SELECT paid_into
FROM deposits
GROUP BY paid_into
ORDER BY SUM(amount) DESC
LIMIT 1;

-- objective: main
-- The one counterparty that every one of the site's accounts pays.
SELECT a.holder
FROM transactions AS t
JOIN accounts AS a ON a.account_no = t.counterparty
WHERE t.amount < 0
  AND t.account_no IN (SELECT paid_into FROM deposits)
GROUP BY t.counterparty
HAVING COUNT(DISTINCT t.account_no) = (SELECT COUNT(DISTINCT paid_into) FROM deposits);
