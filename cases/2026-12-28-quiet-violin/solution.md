---
answers:
  locker: 163
  main: Emeric Stroud
walkthrough:
  locker:
    clues:
      - The man was the last one in the hall, so his was the last locker opened.
      - The log has a locker and a time, in order of locker number.
    notes:
      - at: locker_no
        note: The judge wants a locker number, and nothing else.
      - at: ORDER BY opened_at DESC
        note: By time instead of by locker, the latest first.
      - at: LIMIT 1
        note: The top row is the last locker of the night.
    ruled_out:
      - Locker 240 is the last line of the log, but only because the log goes by number. It was opened in the morning.
      - Locker 88 was opened at 23:19. Somebody opened another one four minutes later.
  main:
    clues:
      - The last locker was number 163, opened at 23:23.
      - Safehold rents the lockers out by the month.
    notes:
      - at: locker_no = 163
        note: The locker in the warrant.
      - at: month = 'December'
        note: Two people have had it since November. He opened it on 26 December.
    ruled_out:
      - Rhoda Pemberton rented locker 163 in November, and gave it up.
---

The station's log runs from locker 1 to locker 240. Turn it round, so that it runs by the clock, and the last
line of the night is 23:23, **locker 163**. That's the door Jonah Tarrant heard.

The number got us the warrant, and Safehold's book got us two names. Rhoda Pemberton had the locker in
November and gave it up. In December it went to **Emeric Stroud**.

Stroud has tuned the Philharmonic's pianos for nine years. He has a key to the artists' door, and nobody ever
noticed him use it. He had been noticing Clara Wyndham for most of that time. By Saturday every ticket
inspector in Bellmont was looking for a woman with a violin, so he let the strings down and left it behind.

He has a cottage on the cliff road. There was a suitcase in the hall, and another beside it, packed with a
woman's clothes, all new. Upstairs is a room with a piano in it, and no handle on the inside of the door.

We heard her from the road. She had been playing the same four bars since Thursday night, as loud as she
could, for anybody at all.
