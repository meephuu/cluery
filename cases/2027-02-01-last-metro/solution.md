---
answers:
  card: [KC-7046, KC7046, KC 7046, '7046']
  main: Ottoline Drake
walkthrough:
  card:
    clues:
      - Whoever went up used a key card, and the hotel can cut a second one for any room.
      - The doctor says between 22:45 and 23:30 on Saturday night.
    notes:
      - at: room = 508
        note: Cards made for Vail's room...
      - at: door = 'room'
        note: ...used on its own door, not the lift or the pool.
      - at: BETWEEN '2027-01-30 22:45:00' AND '2027-01-30 23:30:00'
        note: The doctor's window.
      - at: card_id <> (
        note: Any card but the one in the brackets, which is Vail's own.
      - at: k.used_at >= g.check_in
        note: His is the card that first opened 508 after he checked in.
    ruled_out:
      - KC-3391 opened the door at 22:49. It had been Vail's since Friday.
  main:
    clues:
      - The second card, KC-7046, opened the door at 23:07.
      - A phone that's on checks in with a tower at least every twenty minutes.
      - It goes quiet in the metro tunnels, or switched off in somebody's pocket.
    notes:
      - at: LAG(pinged_at) OVER (PARTITION BY phone ORDER BY pinged_at)
        note: Puts each ping beside the one before it from the same phone.
      - at: p.role = 'suspect'
        note: The nine guests.
      - at: q.previous < '2027-01-30 23:07:26'
        note: The last ping came before the door opened...
      - at: q.pinged_at > '2027-01-30 23:07:26'
        note: ...and the next one after.
      - at: '> 20.0 / (24 * 60)'
        note: Longer than twenty minutes. Julian days count in days, so twenty minutes is 20 / 1440.
      - at: NOT EXISTS (
        note: Nobody whose own Sparrow Card was tapped that night. They were in the tunnels.
    ruled_out:
      - Isolde Farraday and Lionel Ashcombe went quiet too, but they tapped in at Exchange Square and out again. They were on the metro.
      - Crispin Holloway lied about the metro, but his phone was awake in Lanternside all night.
      - Jerome Tennant's phone was off at nine o'clock, during the soup. Silas Merriweather was above ground by 23:01.
---

Two cards worked the door of 508 that weekend. Vail's own, KC-3391, had been his since he checked in on Friday, and
let him in at 22:49. The other, **KC-7046**, was used once, at **23:07**.

That minute is the whole case. Put every ping beside the one before it, and look for silences longer than
twenty minutes that cover 23:07. Among the nine there are three: Isolde Farraday, Lionel Ashcombe and
Ottoline Drake. (Jerome Tennant's phone was off too, but at nine o'clock, during the soup. Silas Merriweather
was back above ground by one minute past eleven.)

Now the metro. Farraday and Ashcombe tapped in at Exchange Square before their phones went quiet and tapped out
as they came back. They were in the tunnels, where they said they were. Crispin Holloway told us the metro too, and
his card never moved, but his phone was awake in Lanternside all night. He lied about a nightclub, not a murder.

**Ottoline Drake**'s card wasn't tapped at all that Saturday. Her phone went dark in Copper Row and woke up in
Highcliff, just like a train ride. She had only forgotten to buy the ticket.

The page cut out of Vail's client book was hers. It turned up in her grate, mostly ash. You could still read the
heading: _payments due_.
