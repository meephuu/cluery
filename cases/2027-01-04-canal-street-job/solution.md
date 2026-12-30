---
answers:
  plate: ASH-7302
  main: Corin Ashdown
walkthrough:
  plate:
    clues:
      - A dark green van, says the night porter.
      - The plate starts ASH-7 and ends in 2. He lost the middle in the rain.
      - A Quickline sticker in the back window, the kind the hire vans carry.
    notes:
      - at: colour = 'green'
        note: One condition for each thing the porter saw. First, the colour.
      - at: body = 'van'
        note: A van, not a car.
      - at: plate LIKE 'ASH-7%2'
        note: Half a plate is enough. The % stands for whatever he couldn't read.
      - at: owner = 'Quickline Van Hire'
        note: The sticker. A hire van belongs to the hire firm.
    ruled_out:
      - ASH-7182 is Dale Fenwick's, reported stolen the morning before. A plumber's van carries no hire sticker.
      - ASH-7392 belongs to Docklands Couriers. No sticker there either.
  main:
    clues:
      - The getaway van is ASH-7302, and Quickline rents it out.
      - The alarm at Mercer's went off at 23:52 on Sunday 3 January.
    notes:
      - at: plate = 'ASH-7302'
        note: Only the getaway van.
      - at: out_at <= '2027-01-03 23:52:00'
        note: It went out before the alarm...
      - at: returned_at >= '2027-01-03 23:52:00'
        note: ...and came back after it. Both together mean it was out at 23:52.
    ruled_out:
      - Martha Quill had the same van that Sunday, but she brought it back at 19:05.
---

The night porter gave us more than he thought: a green van, a plate that starts ASH-7 and ends in
**2**, and a Quickline sticker in the back window.

Three green vans in the Motor Registry fit the plate. Dale Fenwick's old Carthorse, ASH-7182, looks
tempting: it was reported stolen the morning before, just like the Lantern said. But Fenwick's van is his
own, and a plumber's van doesn't carry a hire sticker. Neither does ASH-7392, which belongs to Docklands
Couriers. Only one of the three is Quickline's: **ASH-7302**, a Marlow Hauler.

That plate got us the warrant. Quickline rented ASH-7302 out three times that weekend. Martha Quill had it
on Sunday, but she brought it back at 19:05, nearly five hours before the alarm. The next customer took
it at 20:10 and returned it at 06:40 on Monday, early, with the mud still on the wheels.

The van was on hire to **Corin Ashdown** when the trays went.
