# Cluery: Game Design

> **Cluery** (clue + query) is a web detective game where the main investigation tool is **SQL**.
> You sit at a detective's desk, read the case file, request database tables from organisations,
> and query them to find the answer.

## 1. Pillars

1. **SQL is the magnifying glass.** Every answer is found by querying data, not by guessing from the story.
   The story gives you leads; the data proves them.
2. **The desk is the interface.** No menus that look like a website. Everything is a physical object
   on a detective's desk: folders, a terminal, a coffee mug, a notebook.
3. **One good case a week.** Short (10 to 20 minutes), handwritten, fair, with a satisfying "got you" moment.
4. **Learn by doing.** Story Mode (later) teaches SQL from zero. Weekly cases let players practise.

## 2. Game modes

### 2.1 Case of the Week (build first)

- One new **handwritten** case every Monday. It stays on the desk until Sunday, and everyone gets the same one.
- Case numbers count up from launch (Case #001, #002…).
- **Launch has eight cases, easy to hard**: the first three teach the game with one new thing each (a single
  `WHERE`; `AND` and a second table; `ORDER BY`, `LIMIT` and the first warrant), and the last ones need joins across
  3 to 4 tables, `GROUP BY`, subqueries and date logic. Later weeks mix the levels.
- In a week with no new case, a past one comes back as a **Cold Case**, oldest first.
- It may go daily later, once there are enough cases.
- Past cases go into the **archive** (a box of files on the desk) so new players can catch up. The eight launch
  cases are in it from the first day; later ones go in when their week begins. A case taken out of it stays on the
  desk until the player chooses another or a new week begins, and each case keeps its own progress.

**Core loop**

```
Read case file  ->  Pick a lead  ->  Request tables from an organisation  ->  Write SQL
      ^                                                                         |
      |                                                                         v
  New lead  <-----------------  Find a name / plate / time in the results  <----+
                                                                                |
                                         Submit the answer on the report  <-----+
```

**What a case contains** (full format in [CASE_FORMAT.md](CASE_FORMAT.md))

- **Briefing**: what happened and the objective ("Find the name of the person who…").
- **Evidence**: photos and bagged items. No typed papers: witness accounts and reports are told in the
  briefing. Briefing and evidence hold the starting facts (a date, a partial plate, a street name).
- **Data sources**: organisations you can request tables from (e.g. Bellmont National Bank, Lyrebird Telecom,
  Bellmont Motor Registry, The Halcyon). Each gives one or more SQL tables. The regulars are in
  [WORLD.md](WORLD.md).
- **Objective(s)**: one final answer, optionally with checkpoint questions on the way.
- **Solution**: the answer, a reference SQL path with notes on it, and the write-up. Used for validation, and read by
  the player once the case is over (below).

**Answering**

- The player fills in the **case report** (a form on the desk), not a raw text box.
- Answers are normalised (trim, case-insensitive) and compared against a stored hash, so the answer is not
  readable in the shipped files.
- Wrong answers cost nothing but are counted in the final stats.

**Giving up and the solution**

- "I can't solve this one", under the signature on the report, gives up on the case at any time, after asking. The case
  closes as **UNSOLVED** (on its folder and in the archive), and no report can be filed on it any more. The computer
  still works, and "start over" brings the case back as new.
- Once a case is over, solved or not, the chief's memo and a slip in the case file lead to **how it was solved**. Each
  question gets a spread: what we knew, the answer and the red herrings on the left; the reference query on the
  right, its parts marked, numbered and explained. Under it is the player's own query, the first that turned up the
  answer. The last page tells the whole story.

**Scoring / stats** (no leaderboard at first, saved in the browser)

- Solved or not, time taken, number of queries run, hints used, wrong submissions.
- Time taken counts only while the game is in view, so a case can be played over a few days.
- Progress is saved per case: coming back, the desk is as the player left it. "Start over" on the open folder
  clears that case, after asking.
- Streak of consecutive weeks solved.
- A **shareable result card** with no spoilers, e.g.
  `Cluery #042  CLOSED  14:02  9 queries  1 hint`.

### 2.2 Story Mode (later, design notes only)

- A long investigation (for example, tracking a serial offender across a city) split into **chapters**.
- Chapter 1 to N double as the **SQL tutorial**: `SELECT` -> `WHERE` -> `ORDER BY` / `LIMIT` -> aggregates ->
  `GROUP BY` / `HAVING` -> `JOIN`s -> subqueries -> `CTE`s -> window functions.
- Each chapter introduces one concept through the story, with a "Detective's Manual" page explaining it.
- The database grows as the story goes on: new organisations become available as you earn warrants.
- Progress saved per chapter.

## 3. The desk (main screen)

Top-down view of a detective's desk, lit by a lamp. Based on the owner's sketch
([references/sketches/desk-layout-sketch.jpg](references/sketches/desk-layout-sketch.jpg)).

```
+----------------------------------------------------------------------+
|  [Story Mode folder]  +-------------+        +--------------------+  |
|   (behind, peeking)   |  CASE FILE  |        |      COMPUTER      |  |
|                       | Weekly Case |        |  (high-tech        |  |
|                       |  #042  OPEN |        |   terminal)        |  |
|                       |             |        +--------------------+  |
|                       |             |                                |
|                       |             |    pen     notebook    coffee  |
|                       +-------------+                                |
+----------------------------------------------------------------------+
     left half: the two game modes            right half: tools & props
```

- **Left half**: two case folders. The Weekly Case folder lies on top; the Story Mode folder peeks out behind it
  (shown as "Coming soon / Sealed" until Story Mode exists). Clicking a folder opens it. Opening the
  Weekly Case folder starts the case: it stays open on the desk while the player works, computer included.
- **Right half**: the computer and tools/props. Clicking the computer zooms in to it, and the screen fills the
  view.
- Hover gives a slight lift and shadow; clicking brings the object closer (camera zoom, not a page change).

### Desk objects and what they do

| Object                     | Role                                                                                                                 | Priority           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Weekly Case folder         | Opens this week's case: briefing, evidence, report form                                                              | Core               |
| Story Mode folder          | Sealed until Story Mode ships                                                                                        | Core (placeholder) |
| Computer                   | SQL terminal, records requests, schema browser                                                                       | Core               |
| Coffee mug                 | **How close you are**: dregs at first, full once you find the answer; pointed at, its tag says "Case progress · 27%" | Core               |
| Pen                        | Opens the **case report** to submit an answer                                                                        | Core               |
| Notebook                   | **Hints**: one handwritten hint to a page, read in order                                                             | Core               |
| Archive box                | Every case so far: how it stands, and the player's time, wrong answers and hints                                     | Core               |
| Welcome memo               | **How to play**: comes up on the first visit, then lies by the computer                                              | Core               |
| Newspaper                  | The headline teases the case; last week's solution is printed in it                                                  | Soon               |
| Desk lamp                  | Toggles light mode ("lights on") and dark mode ("lamp only")                                                         | Nice               |
| Corkboard / evidence board | Pin people, places and results; connect them with red string                                                         | Later              |
| Phone / fax                | Records requests "arrive by fax"; the chief calls with story beats                                                   | Later              |
| Radio                      | Ambient jazz / rain sounds toggle                                                                                    | Later              |

**The welcome memo** is from the chief: five short steps, each beside a sketch of the thing on the desk that does it.
It names the SQL needed but teaches none (that is Story Mode's job). It comes up by itself until the player has
put it down once.

**The coffee** rises with each table the case needs (the ones its reference queries read) and each warrant won,
up to 80%. It fills to the top when a query, run with every warrant in hand, gives a column holding only the
answer. Tables the case doesn't need leave it where it is.

**The hints** are read by clicking the notebook on the desk. It opens on the first hint, or on the last one read,
and turning the page reads the next, without asking. Hints read are counted in the chief's memo.

More ideas: [IDEAS.md](IDEAS.md).

## 4. The computer

A high-tech terminal (see mood image `06-lamp-lit-desk-retro-terminal.jpg`) with an in-game OS.
Apps on it:

1. **Records Request**: a directory of every organisation in Bellmont, each with its emblem. Pick one,
   see what tables it holds, and "request" them. Organisations the case doesn't involve hand over
   stand-in records, so working out who to ask is part of the case. Requested tables appear in your
   database. Some requests may need a **warrant**, which gates the investigation: the player applies to
   the Bellmont Superior Court from the sealed organisation, and the case's checkpoint question is the
   grounds. A wrong answer is DENIED (counted, like a wrong report); the right one brings up the warrant
   signed by Judge Honora Steele, which then lies in the case file on the desk. The BBI, your own agency, comes first: its files (persons of interest, evidence log,
   known offenders, agents, warrants) are already on file, no request needed. Each warrant granted
   becomes a row in `warrants`.
2. **Query Terminal**: SQL editor above (syntax highlighting, autocomplete from the tables you hold,
   Ctrl/Cmd+Enter to run), results grid below. Errors are written in the game's voice, with SQLite's
   own message underneath and close names ("did you mean plate?"). Each case keeps its query history
   (History menu, Alt+Up/Down), and name suggestions can be switched off.
3. **Schema Viewer**: tables, columns, types, and sample rows of everything on file or requested.
4. (Later) **Mail**: messages from the chief, request confirmations, story beats.

Only `SELECT` (and `WITH`) style read queries matter to the game. Writes are allowed and stay until the
player presses "Restore tables", which puts every table back as it was handed over.

## 5. Tone and writing

- Noir voice: dry, short sentences, a little wry. Never gory: no graphic violence or blood.
  Cases range from thefts and frauds to disappearances and the occasional murder, kept off-screen.
- Fictional state (Bellmont), city (Ashbury), companies and people, see [WORLD.md](WORLD.md). No real
  brands, places or people.
- Error messages in voice: _"The records clerk squints at your request. `no such column: plate_no`."_

## 6. Fairness rules for case writers

- Every fact needed to solve the case is either in the evidence or in the data.
- The answer must be **unique**: exactly one row/person fits all the clues.
- Include red herrings (near-misses in the data), but each must be ruled out by a clue.
- The reference solution must run on the shipped data and return the answer (checked by the validator).
