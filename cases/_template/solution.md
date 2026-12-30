---
# Plain answers by objective id. The game checks against their hashes; the first of a list is the one the
# solution shows.
# A list accepts any of them, e.g. main: [Lena Hart, Lena Hart-Okafor]
answers:
  phone: 555-0142
  main: Lena Hart
# What the player reads once the case is over: for each objective, the clues that lead to it, notes on parts of
# its query in solution.sql (`at` is copied from the query, one line, found there once), and the near-misses.
walkthrough:
  phone:
    clues:
      - Everyone in Ashbury is in the Civic Registry, telephone number and all.
    notes:
      - at: full_name = 'Ida Marsh'
        note: One person, so one row.
  main:
    clues:
      - We want the last number Ida Marsh dialled that night.
    notes:
      - at: ON r.phone = c.callee
        note: Turns the number she dialled into a name.
      - at: c.caller = (
        note: Calls she made. The brackets look up her own number.
      - at: ORDER BY c.started_at DESC
        note: The latest first.
    ruled_out:
      - The landlord's call at 22:05 is later, but he called her.
---

Ida Marsh's number is on file with the Ashbury Civic Registry: **555-0142**. That is enough for a warrant on
Lyrebird Telecom's call logs.

Her last call that night isn't the landlord's at 22:05: he called _her_. The last number she dialled was
555-0163 at 21:15, and the city's residents table says that line belongs to **Lena Hart** of 201 Mill Street.
