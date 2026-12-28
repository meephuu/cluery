# Cluery: Ideas Backlog

Every idea suggested so far, kept so nothing is lost.

- ✅ = **chosen by the owner**, scheduled on `.horizon/roadmap.md`.
- ⭐ = Claude's recommendation, strong fit with the core loop, not chosen yet.
- No mark = maybe later.

When an idea is picked, add it to the roadmap and mark it ✅ here.

## Chosen ✅

| Idea                           | Where on the roadmap | Notes                                                                                                                                                                                                                                                                                   |
| ------------------------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coffee mug = how close you are | v1.0 Launch          | Fills with the evidence, to the top when a query finds the answer. Hints are in the notebook.                                                                                                                                                                                           |
| Warrants                       | v0.3 Playable Case   | Protected sources (bank, telecom) unlock by solving a checkpoint question.                                                                                                                                                                                                              |
| Newspaper                      | Later                | Headline teases this week's case; last week's solution printed inside.                                                                                                                                                                                                                  |
| Magnifying glass               | Later                | Drag over photo evidence to reveal small details used in queries.                                                                                                                                                                                                                       |
| Evidence board                 | Later                | Its own view (a corkboard on the office wall, reached by "looking up" from the desk), **or** used as the result/stats screen: after solving, the board shows the investigation path (sources requested, key rows pinned, red string between them) plus the stats. Decide when building. |

## Desk tools and props

- ⭐ **Rolodex as the Records Request app.** Organisations are cards in a Rolodex; flip to one and request
  its tables. Makes "request a table" feel physical.
- ✅ **Coffee mug = how close you are.** Dregs at first; it fills with the evidence and to the top when a query
  finds the answer. The hints are in the notebook instead, one to a page.
- ⭐ **Notebook.** Free-text notes plus a "pin to notebook" button on any query result row. Saved per case.
- ✅ **Newspaper.** The paper teases this week's case in the headline; last week's case solution is printed
  inside. Builds a weekly ritual.
- ⭐ **Typewriter / case report.** The answer is submitted by typing it into a report form; the CLOSED stamp
  slams down on success.
- ✅ **Evidence board with red string.** Pin suspects, places and query results; drag string between them.
  Purely a thinking tool, but very satisfying and on-theme.
- ✅ **Magnifying glass.** Drag over photo evidence to reveal small details (a plate number on a car, a time on a
  clock) that become query inputs. Rewards looking at evidence closely.
- **Fax machine.** Requested tables arrive "by fax" with a short printing animation. Big requests take longer
  (flavour only, a second or two).
- **Phone.** The chief calls at the start (briefing voice line or text) and when you hit a checkpoint.
- **Desk lamp switch.** Toggles light theme and dark ("lamp only") theme.
- **Radio.** Ambient jazz / rain on the window. Off by default.
- **Desk clock.** Shows time spent on the case; the minute hand really moves.
- **Filing cabinet.** Archive of past cases, personal stats, streak calendar.
- **Detective's Manual.** A small SQL reference book on the desk (cheat sheet). Story Mode expands it chapter
  by chapter.

## Gameplay

- ✅ **Warrants.** Some organisations (bank, telecom) need a warrant. You earn it by solving a checkpoint
  question, which turns one case into a short chain of discoveries.
- ⭐ **Weekday difficulty.** Monday easy to Sunday hard, like a newspaper crossword. Only if the game goes daily.
- ⭐ **Spoiler-free share card.** `Cluery #042 CLOSED 14:02  9 queries  1 hint`, with a small icon row.
- **Detective rank.** Titles earned over time (Rookie, Gumshoe, Inspector, Chief) from cases solved and
  efficiency.
- **Efficiency badges.** Solved with no hints, solved in 5 queries or fewer, solved in under 10 minutes.
- **Redacted documents.** Evidence with black bars that unredact when you find the matching fact in the
  data.
- **Suspect lineup.** Final step for some cases: pick the culprit from mugshot cards, then justify the pick
  with one value from the data.
- **Cold Cases.** Harder weekly case (bigger dataset, window functions, CTEs) for experienced players.
- **Query golf.** Optional: the shortest query that returns the answer gets a badge.
- **"Explain my query."** After solving, show a short breakdown of the player's winning query, and compare it
  with the reference solution.

## Story Mode

- A recurring antagonist who leaves "signatures" in the data across chapters.
- New organisations unlock per chapter, so the database grows with the player's skills.
- Each chapter ends with a newspaper front page about your progress.

## Later / online

- Accounts and cloud saves (Supabase).
- Global stats per case ("62% of detectives solved this, median 11 queries").
- Leaderboards with friends.
- Community case editor: players write cases in the same format, curated before publishing.
