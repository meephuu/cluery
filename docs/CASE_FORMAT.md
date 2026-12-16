# Cluery: Case Format

Every daily case is **handwritten** and lives in its own folder under `cases/`. This file is the contract
between case writers (you and Claude), the build script and the game. If you change the format, update this
file, the template and the validator together.

## Folder

```
cases/
  _template/                          copy this to start a case (pnpm cases:new <slug>)
  2027-01-04-the-missing-ledger/
    case.yaml                         metadata, sources, objectives, answer, hints
    briefing.md                       what the player reads first
    evidence/
      01-witness-statement.md         text evidence (markdown)
      02-parking-receipt.png          image evidence (our own art only)
      03-newspaper-clipping.md
    data/
      citybank__accounts.sql          one file per table: CREATE TABLE + INSERTs
      citybank__transactions.sql
      metrotel__calls.sql
    solution.sql                      reference queries, one per objective (never shipped)
    solution.md                       write-up shown the day after
```

- Folder name: `YYYY-MM-DD-slug`. The date is the day the case runs. Unscheduled drafts use `draft-slug`.
- Data files: `<organisation id>__<table>.sql`. SQLite dialect.
- `solution.sql`: one query per objective, each preceded by a line `-- objective: <id>`.

## case.yaml

```yaml
id: the-missing-ledger
number: 4 # Case #004
date: 2027-01-04
title: The Missing Ledger
difficulty: 1 # 1 (Mon) .. 5 (Sun)
concepts: [select, where, order-by] # SQL the solution needs
tagline: A bookkeeper vanished with the books. Find out who he met last.

objectives:
  - id: main
    prompt: What is the full name of the last person who called Arthur Penn?
    answer_hash: 'sha256:3b1f...' # sha256 of the normalised answer
    accept: [name] # how to normalise: name | number | plate | date | text
  # optional checkpoint, unlocks the warrant for a protected source
  - id: car
    prompt: What is the plate number of Penn's car?
    answer_hash: 'sha256:9ac2...'
    accept: [plate]
    unlocks: [metrotel]

sources: # organisations shown in the Records Request app
  - id: citybank
    name: City Bank of Harrow
    blurb: Accounts and card transactions.
    tables: [accounts, transactions]
  - id: metrotel
    name: MetroTel
    blurb: Phone subscribers and call logs.
    tables: [subscribers, calls]
    requires_warrant: true # locked until an objective with unlocks: [metrotel] is solved

hints: # each costs one sip of coffee, shown in order
  - Penn paid for parking the night he vanished. The receipt has a time on it.
  - The bank's transactions table has a merchant column. Try the parking garage.
  - Join calls to subscribers on the phone number to turn numbers into names.
```

## Normalising answers

Before hashing (in the build script) and before comparing (in the game):

| `accept` | Rule                                                       |
| -------- | ---------------------------------------------------------- |
| `text`   | trim, lower-case, collapse spaces                          |
| `name`   | as `text`, also strip titles (mr, mrs, dr) and punctuation |
| `number` | parse as a number (`1,200` = `1200`)                       |
| `plate`  | upper-case, remove spaces and dashes                       |
| `date`   | parse to `YYYY-MM-DD`                                      |

Writers put the plain answer in `solution.md`'s front matter (`answers:`). The build script hashes it, and the
plain text never reaches `public/`.

## Writing checklist

- [ ] Briefing states the objective clearly in one sentence.
- [ ] Each starting fact is in the evidence (time, place, partial plate…).
- [ ] Every table has a reason to exist; at least one table is a red herring or noise.
- [ ] Data is realistic: 50 to 500 rows per table, varied names, plausible timestamps.
- [ ] The answer is **unique**: each query in `solution.sql` returns exactly one row.
- [ ] Red herrings are ruled out by a clue, never by luck.
- [ ] Difficulty matches the weekday; `concepts` lists what the solution needs.
- [ ] No real people, brands or places; no gore.
- [ ] `pnpm cases:validate` passes.

## What the validator checks

1. `case.yaml` matches the schema (types, required fields, known source ids).
2. Every listed table has a data file, and every data file loads into SQLite without errors.
3. For each objective, its query in `solution.sql` runs, returns exactly one row, and the value hashes to
   `answer_hash`.
4. Dates in the schedule are unique and continuous (warns on gaps).
