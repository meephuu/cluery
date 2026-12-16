# Cluery: Case Format

Every daily case is **handwritten** and lives in its own folder under `cases/`. This file is the contract
between case writers (you and Claude), the build script and the game. If you change the format, update this
file, the template (`cases/_template/`), the schema and the validator (`scripts/cases/`) together.

## Folder

```
cases/
  _template/                          a tiny working case; pnpm cases:new copies it
  2027-01-04-the-missing-ledger/
    case.yaml                         metadata, sources, objectives, hints
    briefing.md                       what the player reads first
    evidence/
      01-witness-statement.md         text evidence (markdown)
      02-parking-receipt.png          image evidence (our own art only)
      03-newspaper-clipping.md
    data/
      bellmont-national__accounts.sql          one file per table: CREATE TABLE + INSERTs
      bellmont-national__transactions.sql
      lyrebird__calls.sql
    solution.sql                      reference queries, one per objective (never shipped)
    solution.md                       plain answers + the write-up (never shipped)
```

- Folder name: `YYYY-MM-DD-<id>`. The date is the day the case runs. Unscheduled drafts use `draft-<id>`.
  To schedule a draft, rename the folder and add `date:` to `case.yaml`. Folders starting with `_` or `.`
  are ignored.
- Data files: `<source id>__<table>.sql`, SQLite dialect. Each file must load into an **empty** database on
  its own and create exactly that one table: the player requests tables one at a time. Table names are
  unique across all sources of a case.
- Evidence files: `NN-<name>.md` or `NN-<name>.(png|jpg|webp|avif|svg)`. The number sets the order. The
  title is `title:` in a markdown file's front matter, else the name in title case (`02-parking-receipt.png`
  is "Parking Receipt").
- `solution.sql`: one query per objective, each after a line `-- objective: <id>`. Comments may come before
  the first marker. If a block has several statements, the last `SELECT` is the answer.

## case.yaml

```yaml
id: the-missing-ledger # matches the folder name
number: 4 # Case #004, unique across all cases
date: 2027-01-04 # scheduled cases only; drafts leave it out
title: The Missing Ledger
difficulty: 1 # 1 (Mon) .. 5 (Sun)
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

hints: # each costs one sip of coffee, shown in order
  - Penn paid for parking the night he vanished. The receipt has a time on it.
  - The bank's transactions table has a merchant column. Try the parking garage.
  - Join calls to subscribers on the phone number to turn numbers into names.
```

Ids are lower-case words joined by dashes. Unknown keys are errors, so a typo never goes unnoticed.

Regular organisations (the bank, the phone company, the registries…) keep the source id, name and table
columns given in [WORLD.md](WORLD.md). Only one-off businesses are invented per case.

## solution.md

```md
---
answers: # plain answers by objective id; the build hashes them
  main: Vera Lisle
  car: [ASH-4471, ASH 4471] # a list accepts any of them
---

The write-up: how the case is solved, step by step.
```

Neither the answers nor the write-up ship. The write-up is for the newspaper's "yesterday's solution"
(roadmap #t31), which still has to decide how to ship it only once the day is over.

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
  hashes, sources with each table's SQL, hints.
- `<id>/evidence/*`: evidence images.
- `schedule.json`: every scheduled case by date (id, number, title, difficulty, tagline). The dev server also
  lists drafts, with `date: null`, after them.

`pnpm dev` compiles on start, includes drafts and recompiles on every change under `cases/`; errors are
logged and the broken case is left out. `pnpm build` leaves drafts out and fails on any error.

## Writing checklist

- [ ] Briefing states the objective clearly in one sentence.
- [ ] Each starting fact is in the evidence (time, place, partial plate…).
- [ ] Every table has a reason to exist; at least one table is a red herring or noise.
- [ ] Data is realistic: 50 to 500 rows per table, varied names, plausible timestamps.
- [ ] The answer is **unique**: each query in `solution.sql` returns exactly one row.
- [ ] Red herrings are ruled out by a clue, never by luck.
- [ ] Difficulty matches the weekday; `concepts` lists what the solution needs.
- [ ] Regular organisations and their columns match [WORLD.md](WORLD.md); the case is set in Bellmont.
- [ ] No real people, brands or places; no gore.
- [ ] `pnpm cases:validate` passes.

## What the validator checks

`pnpm cases:validate [folder...]` checks every case, drafts included. Errors fail it; warnings don't.

1. Folder name, `id` and `date` agree. `case.yaml` matches the schema (types, required fields, no unknown
   keys, known SQL concepts and answer kinds). Ids, case numbers and dates are unique across cases.
2. Objectives: a `main` exists; `unlocks` names sources that have `requires_warrant: true`; every warrant
   source is unlocked by some objective; at least one source is open from the start.
3. `briefing.md` exists; evidence files are named as above. Every listed table has a data file and every
   data file is listed. Each data file loads into an empty database and creates exactly its table.
4. `solution.md` has a readable answer for every objective, `solution.sql` a query for every objective.
5. The case is solved the way a player can: starting with the open sources, each objective's query runs
   with only the tables available so far, and a solved checkpoint adds the sources it unlocks. Every
   objective must be reached, return **exactly one row and one column**, and match its answer.
6. Warnings: tables outside 50 to 500 rows, no hints, no evidence, gaps in the schedule.
