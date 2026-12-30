# Cluery: Case Format

Every weekly case is **handwritten** and lives in its own folder under `cases/`. This file is the contract
between case writers (you and Claude), the build script and the game. If you change the format, update this
file, the template (`cases/_template/`), the schema and the validator (`scripts/cases/`) together.

## Folder

```
cases/
  _template/                          a tiny working case; pnpm cases:new copies it
  2027-01-04-the-missing-ledger/
    case.yaml                         metadata, sources, objectives, hints
    briefing.md                       what the player reads first, witness accounts included
    evidence/
      01-parking-receipt.png          a photo (our own art only)
      01-parking-receipt.md           optional: the photo's caption and what is written on its back
      02-bag-matchbook.md             an evidence bag: the tag in front matter, the officer's note below
      02-bag-matchbook.png            optional: the bagged item's picture (else a placeholder)
    data/
      bellmont-national__accounts.sql          one file per table: CREATE TABLE + INSERTs
      bellmont-national__transactions.sql
      lyrebird__calls.sql
      bbi__persons_of_interest.sql             optional: the bureau's own file, not listed in case.yaml
      bbi__evidence_log.sql
    solution.sql                      reference queries, one per objective
    solution.md                       plain answers, the walkthrough of each query + the write-up
```

- Folder name: `YYYY-MM-DD-<id>`. The date is the **Monday** the case comes out; it
  stays on the desk until Sunday. Unscheduled drafts use `draft-<id>`.
  To schedule a draft, rename the folder and add `date:` to `case.yaml`. Folders starting with `_` or `.`
  are ignored.
- Data files: `<source id>__<table>.sql`, SQLite dialect. Each file must load into an **empty** database on
  its own and create exactly that one table: the player requests tables one at a time. Table names are
  unique across all sources of a case.
- Evidence files: `NN-<name>.md` or `NN-<name>.(png|jpg|webp|avif|svg)`. The number sets the order. The
  title is `title:` in a markdown file's front matter, else the name in title case (`02-parking-receipt.png`
  is "Parking Receipt"). Each piece lies in the case file pile on the desk. Keep the pile small: a photo or
  two and a bag or two.
  - **No papers.** A markdown file on its own (a statement, a report, a clipping) is an error: write what
    it says into `briefing.md` instead, in a sentence or two.
  - **Photo**: an image, shown as a 4x6 print with its title as the handwritten caption. A markdown file
    of the same name (`02-parking-receipt.md`) gives the caption (`title:`) and, as its body, what is
    written on the back; the player turns the photo over to read it. Keep the back to a line: one or two short
    sentences, then the agent's name as a paragraph of its own.
  - **Evidence bag**: `NN-bag-<name>.md`, a physical item in a sealed bag. Front matter: `title` (the item,
    as on the tag), `found` (where), `found_at` (when, as written, e.g. `01:10, 4 January 2027`) and
    `bagged_by`, all text and required. The body is the officer's note: one
    or two short sentences. The item's picture is an image of
    the same name (`NN-bag-<name>.png`); without one the game draws a placeholder (a warning). The player
    turns the bag over to read the printed tag; the case and item numbers come from the case.
  - Text is never part of a picture: captions, tags and notes are real text from the markdown.
- `solution.sql`: one query per objective, each after a line `-- objective: <id>`. Comments may come before
  the first marker. If a block has several statements, the last `SELECT` is the answer.

## case.yaml

```yaml
id: the-missing-ledger # matches the folder name
number: 4 # Case #004, unique across all cases
date: 2027-01-04 # a Monday; scheduled cases only, drafts leave it out
title: The Missing Ledger
difficulty: 1 # 1 (easiest) .. 5 (hardest)
concepts: [select, where, order-by] # SQL the solution needs, from SQL_CONCEPTS in src/case/types.ts
tagline: A bookkeeper vanished with the books. Find out who he met last.

objectives:
  - id: main # every case has a "main" objective: the question in the case report
    prompt: What is the full name of the last person who called Arthur Penn?
    accept: name # how answers are normalised: text | name | number | plate | date
  # optional checkpoint, unlocks the warrant for a protected source
  - id: car
    prompt: What is the plate number of Penn's car?
    accept: plate
    unlocks: [lyrebird]

sources: # organisations shown in the Records Request app
  - id: bellmont-national
    name: Bellmont National Bank
    blurb: Accounts and card transactions.
    tables: [accounts, transactions]
  - id: lyrebird
    name: Lyrebird Telecom
    blurb: Phone subscribers and call logs.
    tables: [subscribers, calls]
    requires_warrant: true # locked until an objective with unlocks: [lyrebird] is solved

hints: # one to a page of the hint pad, read in order. Keep each under about 220 characters
  - Penn paid for parking the night he vanished. The receipt has a time on it.
  - The bank's transactions table has a merchant column. Try the parking garage.
  - Join calls to subscribers on the phone number to turn numbers into names.
```

Ids are lower-case words joined by dashes. Unknown keys are errors, so a typo never goes unnoticed.

Regular organisations (the bank, the phone company, the registries…) keep the source id, name and table
columns given in [WORLD.md](WORLD.md). Only one-off businesses are invented per case, and their tables
can't take a regular table's name.

**Every case lists every organisation.** `sources:` holds only the organisations the case supplies data
for. The build adds the other regular organisations (open, with their usual blurb from
`src/world/organisations.ts`), and gives any regular table the case doesn't supply **stand-in data** from
`world/filler/`. So the player sees the same directory in every case and has to work out which records
matter. Stand-in rows that share a key value (a name, plate, phone, address, account number…) with the
case's own data are dropped, so stand-in records never join onto the real trail. The stand-in data is
generated by `scripts/world/filler.ts`: run `pnpm world:filler` after changing it.

**The bureau's files are on file.** The build puts the BBI (`bbi`, the player's agency) first in every
case, its tables loaded from the start with no request. They're described in [WORLD.md](WORLD.md):

- `data/bbi__persons_of_interest.sql` and `data/bbi__evidence_log.sql`: optional, CREATE TABLE + INSERTs
  with the columns in WORLD.md. Only what the bureau knows when the case opens, never the answer. Missing
  means an empty table.
- `data/bbi__known_offenders.sql` and `data/bbi__agents.sql`: optional INSERTs only, added to the
  bureau-wide rows in `world/bureau/`.
- `warrants` can't be supplied: the game fills it as warrants are granted.

Don't list `bbi` under `sources:`, and don't give a one-off table a bureau table's name.

## solution.md

```md
---
answers: # plain answers by objective id; the build hashes them
  main: Vera Lisle
  car: [ASH-4471, ASH 4471] # a list accepts any of them; the first is the one shown
walkthrough: # how each question is answered, by objective id
  car:
    clues: # what the case file says that leads there
      - Penn paid for parking at 21:40. The receipt is in the file.
    notes: # on parts of this objective's query in solution.sql
      - at: merchant = 'Lantern Garage' # copied from the query
        note: Only the garage on the receipt.
    ruled_out: # optional: the near-misses, and what rules each one out
      - ASH-4417 parked there too, but in the morning.
  main:
    # the same
---

The write-up: how the case is solved, step by step.
```

This is what the player reads once the case is over, solved or given up on (`src/desk/Solution.tsx`). Every
objective needs a walkthrough:

- `at` is a part of the query exactly as it stands in `solution.sql`: on one line, in the query only once, and not
  overlapping another note's. The game marks it and numbers the notes in the order of the query.
- Keep a note to a sentence or two. Say why the part is there, not what the SQL keyword means
  in general. Four to six notes to a query.
- Comment lines at the top of a query are for case writers and are left out of the game.
- A `: ` or a leading `>` or `*` in YAML text needs quotes around it.

The write-up tells the whole story from the first lead to the ending, in 100 to 200 words. The solution ships in a file
of its own (see "Compiled output"), never in the case bundle. The newspaper's "last week's solution" (roadmap #t31)
can use the same file.

## Normalising answers

Before hashing (in the build script) and before comparing (in the game), with `normaliseAnswer` in
`src/lib/answers.ts`:

| `accept` | Rule                                                                                                             |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| `text`   | trim, lower-case, collapse spaces                                                                                |
| `name`   | as `text`, also drop accents and apostrophes, turn other punctuation into spaces, strip leading titles (mr, dr…) |
| `number` | parse as a number, ignoring spaces, commas and currency signs (`$1,200.50` = `1200.5`)                           |
| `plate`  | upper-case, remove spaces, dashes and dots                                                                       |
| `date`   | parse to `YYYY-MM-DD` from ISO dates, datetimes or `4 January 2027`; `04/01/2027` is refused as ambiguous        |

An answer that can't be read (`twelve` as a number) is "unreadable", not wrong, so the game can say why.
The shipped hash is `sha256:<hex>` of `cluery\n<case id>\n<objective id>\n<normalised answer>`.

## Compiled output

`pnpm cases:build` (and the Vite plugin) write `public/cases/`, which is gitignored and never edited:

- `<id>.json`: a `CaseBundle` (`src/case/types.ts`): metadata, briefing, evidence, objectives with answer
  hashes, sources with each table's SQL (the bureau first, `onFile: true`), hints.
- `<id>/evidence/*`: evidence images.
- `<id>/solution.txt`: a `CaseSolution`, the answers, reference queries and write-up, as base64 (`src/lib/solution.ts`).
  The game fetches it only when the player opens the solution. It is not secret: giving up has to work without the
  answer, so whoever decodes the file can read it. Base64 only keeps it from being read by accident.
- `schedule.json`: every scheduled case by date (id, number, title, difficulty, tagline). The dev server also
  lists drafts, with `date: null`, after them.

`pnpm dev` compiles on start, includes drafts and recompiles on every change under `cases/` or `world/`; errors are
logged and the broken case is left out. `pnpm build` leaves drafts out and fails on any error.

## Writing checklist

- [ ] Briefing states the objective clearly in one sentence, on its own last line in bold. Bold nothing else:
      the game sets bold text on a line of its own.
- [ ] Each starting fact is in the briefing or the evidence (time, place, partial plate…).
- [ ] Every table has a reason to exist; at least one table is a red herring or noise.
- [ ] Data is realistic: 50 to 500 rows per table, varied names, plausible timestamps.
- [ ] The answer is **unique**: each query in `solution.sql` returns exactly one row.
- [ ] Red herrings are ruled out by a clue, never by luck.
- [ ] `difficulty` is honest; `concepts` lists what the solution needs.
- [ ] Regular organisations and their columns match [WORLD.md](WORLD.md); the case is set in Bellmont.
- [ ] No real people, brands or places; no gore.
- [ ] `pnpm cases:validate` passes.

## What the validator checks

`pnpm cases:validate [folder...]` checks every case, drafts included. Errors fail it; warnings don't.

1. Folder name, `id` and `date` agree. `case.yaml` matches the schema (types, required fields, no unknown
   keys, known SQL concepts and answer kinds). A date is a Monday. Ids, case numbers and dates are unique across cases.
2. Objectives: a `main` exists; `unlocks` names sources that have `requires_warrant: true`; every warrant
   source is unlocked by some objective; at least one source is open from the start. A regular
   organisation keeps its name and lists only its own tables; a one-off source uses no regular or bureau
   table name; `bbi` isn't listed.
3. `briefing.md` exists; evidence files are named as above, at most one picture per name, no markdown file stands alone, and every
   evidence bag has its tag (`found`, `found_at`, `bagged_by`) and a note. Every listed table has a data file and every
   data file is listed. Each data file loads into an empty database and creates exactly its table.
   `bbi__` files name a bureau table the case may supply; rows for a bureau-wide table are INSERTs only.
4. `solution.md` has a readable answer and a walkthrough for every objective, and a write-up; `solution.sql` has a query
   for every objective. Every note's `at` is in its query exactly once, and no two overlap.
5. The case is solved the way a player can: starting with the bureau's files and the open sources, each objective's query runs
   with only the tables available so far, and a solved checkpoint adds the sources it unlocks. Every
   objective must be reached, return **exactly one row and one column**, and match its answer.
6. Warnings: tables outside 50 to 500 rows, no hints, no evidence, an evidence bag with no picture,
   weeks missing from the schedule, no `bbi__persons_of_interest.sql` or `bbi__evidence_log.sql`.
