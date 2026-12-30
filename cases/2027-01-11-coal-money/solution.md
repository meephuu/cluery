---
answers:
  account: ['6640-2917', '66402917', '6640 2917']
  main: Cornelius Strake
walkthrough:
  account:
    clues:
      - The invoice was settled between Monday 14 and Sunday 20 December.
      - It was the largest payment the Fund made that week.
    notes:
      - at: BETWEEN '2026-12-14 00:00:00' AND '2026-12-20 23:59:59'
        note: That week only, up to the last second of Sunday.
      - at: ORDER BY amount DESC
        note: The largest first...
      - at: LIMIT 1
        note: ...and keep only the top one.
    ruled_out:
      - Bigger bills sit on either side of that week. The hall roof, paid on the 21st, is one of them.
  main:
    clues:
      - The coal money went into account 6640-2917, the Pellworth Coal Company.
      - A company account is only a coat for money to wear. Somebody took it off.
    notes:
      - at: DISTINCT
        note: However often he was paid, name him once.
      - at: ON a.account_no = t.counterparty
        note: A counterparty is only a number. The accounts table gives it a name.
      - at: t.account_no = '6640-2917'
        note: The coal company's account.
      - at: t.amount < 0
        note: Money out is negative.
      - at: a.type = 'personal'
        note: A person, not a business.
    ruled_out:
      - The printer was paid for the invoice, and Vail Registrations for the name and the letterbox. Both are businesses.
---

The largest payment between 14 and 20 December was $14,600 to the **Pellworth Coal Company**, paid into
account **6640-2917**. Bigger bills sit on either side of that week, the hall roof on the 21st among them, but
those were real.

The number got us the warrant. Pellworth's account was opened on 1 December, had no customers and sold no
coal. The morning after the money arrived, $14,000 of it left again. The company's other payments went to
businesses: a printer, for the invoice, and Vail Registrations, which rents out names and a letterbox at
40 Bellfounders Walk. Only one went to a person.

Join the counterparty to the accounts and the number turns into **Cornelius Strake**. The Fund's own list of
members has him too. He's the auditor. He had passed the books himself.
