---
answers:
  account: ['3951-0446', '39510446', '3951 0446']
  main: Leopold Crewe
walkthrough:
  account:
    clues:
      - Players pay into one of six ordinary bank accounts.
      - The judge wants the one that took in the most money, all told.
      - Not the busiest one, and not the one with the biggest single bet.
    notes:
      - at: GROUP BY paid_into
        note: One pile of deposits for each account.
      - at: ORDER BY SUM(amount) DESC
        note: Add up each pile, the largest first...
      - at: LIMIT 1
        note: ...and keep the top one.
    ruled_out:
      - 1187-5520 was the busiest, but on small change.
      - 2764-9038 took the biggest single bet, $1,900 at two in the morning. One bet doesn't make a big account.
  main:
    clues:
      - Plenty of people get paid out of the six accounts.
      - Only one is paid by all six of them, every Friday.
    notes:
      - at: ON a.account_no = t.counterparty
        note: Turns the number that got paid into a name.
      - at: t.amount < 0
        note: Money going out...
      - at: t.account_no IN (SELECT paid_into FROM deposits)
        note: ...of the site's own accounts. The server's list of deposits names all six.
      - at: GROUP BY t.counterparty
        note: One pile for each person or business paid.
      - at: COUNT(DISTINCT t.account_no)
        note: How many different accounts pay them. Without DISTINCT you count payments.
      - at: (SELECT COUNT(DISTINCT paid_into) FROM deposits)
        note: All of them. It comes to six.
    ruled_out:
      - The Lanternside Exchange got the most money, but from only four of the accounts.
      - Vail Registrations was paid most often, but one of the six never used it.
---

Group the deposits by account and add them up: **3951-0446** took in the most. 1187-5520 was the busiest, but on
small change, and the biggest single bet, $1,900 at two in the morning, went into 2764-9038.

That bought the warrant. The six accounts pay out to all sorts. The Lanternside Exchange got the most money,
but from only four of them. Vail Registrations was paid most often, for the paperwork, but one of the six
never used it. Everyone else is a grocer or a bar.

Group the transfers by counterparty, count the different accounts behind each, and only one is paid by all
six. Every Friday, as promised: **Leopold Crewe**, of Belvedere Road, Highcliff. No police record, a box at the opera, and
according to the site's own books he has never placed a bet.
