---
answers:
  plate: ASH-2846
  main: Rufus Calloway
walkthrough:
  plate:
    clues:
      - A blue car left the alley around eleven. A proper car, says Pike, not a van.
      - It went through Gate 4 between 23:00 and 23:30.
      - The driver paid cash and didn't wait for the change.
    notes:
      - at: ON v.plate = c.plate
        note: The toll log knows plates. The registry knows colours. The plate joins them.
      - at: c.gate = 'Gate 4 Highcliff Road'
        note: The gate on the Highcliff road...
      - at: BETWEEN '2027-01-14 23:00:00' AND '2027-01-14 23:30:00'
        note: ...in the half hour the keeper remembers.
      - at: c.paid_by = 'cash'
        note: No change, thank you.
      - at: v.colour = 'blue'
        note: Pike saw the colour...
      - at: v.body = 'car'
        note: ...and he knows a van when he sees one.
    ruled_out:
      - Two more blue cars went through in that half hour. Neither paid cash.
      - A blue van did pay cash, but it was a van.
  main:
    clues:
      - The telephone rang at 01:20 at the manager's home, 555-0186.
      - A prepaid line takes any name, but the card goes out by post. The address has to be real.
      - Only the theatre's own people know that corridor - the stagehands, the ushers, the driver.
    notes:
      - at: ON s.phone = c.caller
        note: Whose line was it? The name here can be a lie.
      - at: ON r.address = s.address
        note: The address can't. Join on that, and see who lives there.
      - at: c.callee = '555-0186'
        note: Calls to the manager...
      - at: BETWEEN '2027-01-15 01:15:00' AND '2027-01-15 01:25:00'
        note: ...at about twenty past one.
      - at: r.occupation IN ('driver', 'stagehand', 'usher')
        note: The jobs a theatre pays for.
    ruled_out:
      - Arthur Penhallow, the name on the line. Nobody of that name lives in Ashbury.
      - A housekeeper, a gardener and a retired gentleman live at 17 Juniper Drive too. None of them works in a theatre.
---

Three blue cars went north or south through Gate 4 in that half hour, but only one paid cash: **ASH-2846**, a
Halden Regent. The van was blue and paid cash, but Pike knows a van when he sees one. The Motor Registry
gives the owner as the Vesper Theatre Company. She was taken away in the theatre's own car.

The plate got us the warrant. The call to 555-0186 at 01:20 came from 555-7719, a prepaid line a week old,
in the name of Arthur Penhallow. Nobody of that name lives in Ashbury. The number had rung Vail Registrations twice
the week before; that's where the name came from.

But the card was posted to 17 Juniper Drive, in Highcliff, on the road beyond Gate 4. Four people live there: a
housekeeper, a gardener, a retired gentleman and a driver. Only one of those works in a theatre. The call was
made by **Rufus Calloway**, who drove Liliane Aubry home every night, until the night he didn't.

She was in the room above the garage, cold and furious and unhurt. She sang on Friday.
