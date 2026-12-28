# Cluery: The World

Where the cases happen: the places, the organisations and the people who recur from case to case. Every
name here is fictional. Case writers use these names and tables instead of inventing new ones, so players
come to know them.

## States

The game has three states. **Only Bellmont is in use for now**: every case happens there. Candela and
Harrington are reserved for later: cases don't go there until they are added on the roadmap. (The Ashbury
district of Little Candela is named after the state and can be used.)

| State      | Status   |
| ---------- | -------- |
| Bellmont   | In use   |
| Candela    | Reserved |
| Harrington | Reserved |

## Places

- **Bellmont**: the state.
- **Ashbury**: Bellmont's big city, where most cases happen.

### Districts of Ashbury

| District       | What it's like                                                |
| -------------- | ------------------------------------------------------------- |
| Saltgate       | The docks: warehouses, ferries, night shifts                  |
| Old Town       | Cobbled streets, pawnshops, jazz bars                         |
| Copper Row     | The financial district: the banks, Lyrebird's headquarters    |
| Highcliff      | Old money: big houses, private security                       |
| Northgate      | Rail yards and factories                                      |
| Lanternside    | Neon, clubs and theatres                                      |
| Little Candela | A neighbourhood named after the neighbouring state of Candela |

## Organisations

Each regular organisation has a fixed name, a fixed source id (used in `case.yaml` and data file names)
and a fixed set of tables, below. Case writers use these instead of inventing new ones. One-off
businesses (a jeweller, a van hire firm) are made up per case.

Every case shows every regular organisation in the Records Request app. Tables a case doesn't supply get
stand-in data (`world/filler/`, see [CASE_FORMAT.md](CASE_FORMAT.md)). Names, blurbs and table lists for
the game are in `src/world/organisations.ts`: keep it in step with this file.

| Organisation                           | Source id           | Level | Role in the game                                   |
| -------------------------------------- | ------------------- | ----- | -------------------------------------------------- |
| Bellmont Bureau of Investigation (BBI) | `bbi`               | State | The player's agency: its own files are on file     |
| Ashbury Police Department (APD)        | `apd`               | City  | City police: patrols, first reports, local arrests |
| The Bellmont Clarion                   | (none)              | State | Serious morning paper: clippings in evidence       |
| The Evening Lantern                    | (none)              | City  | Ashbury's evening paper, louder headlines          |
| Bellmont Motor Registry                | `motor-registry`    | State | Vehicles and driving licences                      |
| Ashbury Civic Registry                 | `civic-registry`    | City  | Who lives where, who owns what                     |
| Bellmont National Bank                 | `bellmont-national` | State | The big modern bank                                |
| Meridian Trust                         | `meridian-trust`    | State | An old private bank, with its own way of doing it  |
| Lyrebird Telecom                       | `lyrebird`          | State | The phone company                                  |
| Ashbury Parking Authority              | `parking-authority` | City  | Parking tickets                                    |
| Bellmont Turnpike Authority            | `turnpike`          | State | Toll gates on the state roads                      |
| Ashbury Rapid Transit (ART)            | `art`               | City  | Metro and buses, paid with the Sparrow Card        |
| The Halcyon                            | `halcyon`           | City  | Grand hotel on Exchange Square: art deco, ballroom |
| Bellmont Superior Court                | (none)              | State | Signs the warrants (Judge Honora Steele)           |

## The detective

- **The player is an agent of the BBI**, working out of the Bureau's Ashbury office. Cases come to the BBI
  when they cross the state or outgrow the city; the Ashbury PD files the first report and hands over.
- **Bureau Chief Dolores Vane** runs the office and assigns the cases. Dry, demanding, fair.
- **Judge Honora Steele** of the Bellmont Superior Court signs the bureau's warrants. Every warrant row
  names her.
- **The desk newspaper is The Evening Lantern**: read at night under the lamp, loud headlines that tease
  this week's case. The Bellmont Clarion still turns up in evidence.

## The thread

One small detail runs through the first five cases, never needed to solve any of them: **Vail Registrations**,
40 Bellfounders Walk, Old Town, phone 555-0940. Conrad Vail sells company names, false names and a letterbox.
He turns up in the records of cases 2, 3 and 4 as someone the crooks paid or rang, and case 5 is about him
(30 January 2027). Later cases can mention him only in the past.

## Tables

These are the columns every case uses for each organisation's tables. A case offers only the tables it
needs, and may leave out columns it doesn't need, but never renames a column or gives it another meaning.
A new table or column is added here first, then used.

**Conventions**

- Organisations don't share ids, as in real life. Tables connect through what both sides record: a
  **name**, **phone**, **plate**, **licence number** or **address**. Joining on those is the skill.
- Times are `TEXT` as `YYYY-MM-DD HH:MM:SS`, local time. Dates are `TEXT` as `YYYY-MM-DD`. Money is
  `REAL` in dollars.
- Column names are lower case with underscores. Table names are unique across organisations, so any of
  them can be loaded together in one case.
- Plates look like `ASH-0417`: `ASH` for Ashbury, other three-letter codes for the rest of Bellmont.
  Phones look like `555-0142`. Licence numbers look like `BL-482913`.

### Bellmont Bureau of Investigation (`bbi`)

The player's own agency. Its tables are **on file**: in the case database from the start, never requested,
and listed first in the Records Request app. A case never lists `bbi` under `sources:`. Three kinds:

- **The case's file**: `persons_of_interest` and `evidence_log`. A case supplies them as
  `data/bbi__<table>.sql` (CREATE TABLE + INSERTs), holding only what the bureau knows when the case opens,
  never the answer. Leave one out and it's an empty table (the validator warns).
- **Bureau-wide**: `known_offenders` and `agents`, the same in every case, in `world/bureau/`. A case may
  add rows with `data/bbi__<table>.sql`, INSERTs only. Keep offenders' records away from the case's crime,
  or they become a red herring nothing rules out.
- **Kept by the game**: `warrants` starts empty; the game adds a row each time a checkpoint wins a warrant.

The player is Agent A-1147 and isn't in `agents` until their name is decided.

```sql
CREATE TABLE persons_of_interest (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL,       -- victim, witness, suspect or missing
  link TEXT NOT NULL,       -- how they are tied to the case
  added_on TEXT NOT NULL    -- YYYY-MM-DD
);

CREATE TABLE evidence_log (
  item_no TEXT PRIMARY KEY, -- case number and item, e.g. 001-03
  description TEXT NOT NULL,
  found_at TEXT NOT NULL,   -- where it was found
  found_on TEXT NOT NULL,   -- YYYY-MM-DD HH:MM:SS
  logged_by TEXT NOT NULL   -- the agent who logged it (agents.full_name)
);

CREATE TABLE known_offenders (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  alias TEXT,               -- street name, NULL if none
  dob TEXT NOT NULL,
  last_address TEXT NOT NULL,
  record TEXT NOT NULL      -- past convictions, in short
);

CREATE TABLE agents (
  agent_no TEXT PRIMARY KEY, -- e.g. A-1147
  full_name TEXT NOT NULL,
  rank TEXT NOT NULL,
  office TEXT NOT NULL,
  joined_on TEXT NOT NULL
);

CREATE TABLE warrants (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,     -- the organisation whose records it opens
  granted_at TEXT NOT NULL, -- YYYY-MM-DD HH:MM:SS, the player's clock
  judge TEXT NOT NULL,
  reason TEXT NOT NULL
);
```

### Ashbury Police Department (`apd`)

```sql
CREATE TABLE incidents (
  id INTEGER PRIMARY KEY,
  reported_at TEXT NOT NULL,
  type TEXT NOT NULL, -- burglary, theft, fraud, missing person, ...
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  summary TEXT NOT NULL,
  officer TEXT NOT NULL
);

CREATE TABLE arrests (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  arrested_at TEXT NOT NULL,
  charge TEXT NOT NULL,
  district TEXT NOT NULL,
  incident_id INTEGER -- the incident it came from, if any
);
```

### Bellmont Motor Registry (`motor-registry`)

```sql
CREATE TABLE vehicles (
  plate TEXT PRIMARY KEY,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  body TEXT NOT NULL, -- car, van, truck or motorbike
  colour TEXT NOT NULL,
  year INTEGER NOT NULL,
  owner TEXT NOT NULL -- a person or a company
);

CREATE TABLE licences (
  licence_no TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  address TEXT NOT NULL,
  height_cm INTEGER NOT NULL,
  eye_colour TEXT NOT NULL,
  issued_on TEXT NOT NULL
);

CREATE TABLE stolen_reports (
  id INTEGER PRIMARY KEY,
  plate TEXT NOT NULL,
  reported_at TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  last_seen TEXT NOT NULL, -- the street it was taken from
  status TEXT NOT NULL -- open or recovered
);
```

### Ashbury Civic Registry (`civic-registry`)

```sql
CREATE TABLE residents (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  phone TEXT NOT NULL,
  occupation TEXT NOT NULL,
  moved_in TEXT NOT NULL
);

CREATE TABLE properties (
  address TEXT PRIMARY KEY,
  district TEXT NOT NULL,
  use TEXT NOT NULL, -- home, shop, office, warehouse
  owner TEXT NOT NULL,
  purchased_on TEXT NOT NULL,
  price REAL NOT NULL
);

CREATE TABLE businesses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  owner TEXT NOT NULL,
  registered_on TEXT NOT NULL
);
```

### Bellmont National Bank (`bellmont-national`)

A modern bank: one row per transaction, money out is negative.

```sql
CREATE TABLE accounts (
  account_no TEXT PRIMARY KEY,
  holder TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  opened_on TEXT NOT NULL,
  type TEXT NOT NULL -- personal or business
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  account_no TEXT NOT NULL,
  made_at TEXT NOT NULL,
  kind TEXT NOT NULL, -- card, atm, transfer, deposit
  merchant TEXT, -- for card payments
  amount REAL NOT NULL, -- negative: money out
  counterparty TEXT -- the other account, for transfers
);
```

### Meridian Trust (`meridian-trust`)

An old private bank that keeps a ledger: separate debit and credit columns, a free-text description. The
same kind of data as Bellmont National, shaped another way on purpose.

```sql
CREATE TABLE clients (
  client_no TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  address TEXT NOT NULL,
  opened_on TEXT NOT NULL
);

CREATE TABLE ledger (
  entry_no INTEGER PRIMARY KEY,
  client_no TEXT NOT NULL,
  posted_at TEXT NOT NULL,
  description TEXT NOT NULL, -- e.g. 'Transfer from BNB 4471-0093'
  debit REAL NOT NULL DEFAULT 0, -- money out
  credit REAL NOT NULL DEFAULT 0 -- money in
);
```

### Lyrebird Telecom (`lyrebird`)

```sql
CREATE TABLE subscribers (
  phone TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  address TEXT NOT NULL,
  plan TEXT NOT NULL, -- contract or prepaid
  since TEXT NOT NULL
);

CREATE TABLE calls (
  id INTEGER PRIMARY KEY,
  caller TEXT NOT NULL, -- the number that dialled
  callee TEXT NOT NULL,
  started_at TEXT NOT NULL,
  duration_s INTEGER NOT NULL
);

CREATE TABLE texts (
  id INTEGER PRIMARY KEY,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  body TEXT NOT NULL
);

CREATE TABLE tower_pings ( -- rough location, for harder cases
  id INTEGER PRIMARY KEY,
  phone TEXT NOT NULL,
  pinged_at TEXT NOT NULL,
  tower TEXT NOT NULL,
  district TEXT NOT NULL
);
```

### Ashbury Parking Authority (`parking-authority`)

```sql
CREATE TABLE parking_tickets (
  ticket_no TEXT PRIMARY KEY,
  plate TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  street TEXT NOT NULL,
  district TEXT NOT NULL,
  offence TEXT NOT NULL,
  fine REAL NOT NULL
);
```

### Bellmont Turnpike Authority (`turnpike`)

```sql
CREATE TABLE toll_crossings (
  id INTEGER PRIMARY KEY,
  plate TEXT NOT NULL,
  gate TEXT NOT NULL,
  direction TEXT NOT NULL, -- north, south, east, west
  crossed_at TEXT NOT NULL,
  paid_by TEXT NOT NULL -- tag or cash
);
```

### Ashbury Rapid Transit (`art`)

```sql
CREATE TABLE sparrow_cards (
  card_no TEXT PRIMARY KEY,
  holder TEXT, -- NULL for an anonymous card bought with cash
  registered_on TEXT NOT NULL
);

CREATE TABLE taps (
  id INTEGER PRIMARY KEY,
  card_no TEXT NOT NULL,
  station TEXT NOT NULL,
  line TEXT NOT NULL,
  tapped_at TEXT NOT NULL,
  direction TEXT NOT NULL -- in or out
);
```

### The Halcyon (`halcyon`)

```sql
CREATE TABLE guests (
  booking_no TEXT PRIMARY KEY,
  guest_name TEXT NOT NULL,
  room INTEGER NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  paid_with TEXT NOT NULL -- card or cash
);

CREATE TABLE key_card_log (
  id INTEGER PRIMARY KEY,
  room INTEGER NOT NULL,
  card_id TEXT NOT NULL,
  door TEXT NOT NULL, -- room, lift, service, pool
  used_at TEXT NOT NULL
);
```

## Still to decide

- The detective's own name and rank, or whether the player stays "you". Once decided, add them to
  `world/bureau/bbi__agents.sql` as A-1147.
