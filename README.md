# Cluery

**A detective game you solve with SQL, in the browser.**

**[Play it here](https://cluery.phu-anuntaworasakul.workers.dev/)** (best on a computer or tablet)

![A detective's desk seen from above: a case folder, a chunky black computer, a notebook, a mug of coffee and an evening paper under lamp light](docs/screenshots/desk.webp)

You sit at a detective's desk at the Bellmont Bureau of Investigation. Read the case file, look over the evidence,
request database tables from the city's organisations, and query them until the data gives up the answer. Then
pick up the pen and sign your report.

- **Case of the Week:** a new case every Monday. The first eight go from very easy to hard: from one coat on one
  hook, found with a single `WHERE`, to a murder in a grand hotel.
- **Real SQL:** every query runs on a real SQLite database, with autocomplete, history and a schema viewer.
- **Warrants:** some records stay locked until you prove a smaller point first.
- **The desk is the interface:** no menus. The coffee mug fills as you get closer to the answer, hints are in the
  notebook, and past cases are in the archive box.
- **Nothing to sign up for:** progress is saved in your browser.

![The game's computer: a query terminal with an SQL query and its results](docs/screenshots/terminal.webp)

> **Spoilers:** the answers to every case are in this repository, in `cases/*/solution.md`, `cases/*/solution.sql`
> and the tests. Play first, read later.

## How it works

It is a static site. There is no server: SQLite is compiled to WebAssembly and each player gets their own
throwaway database.

- **SQL runs in a Web Worker** ([`src/sql`](src/sql)), so the desk stays smooth. A query that runs too long is
  stopped, and the worker is replaced with the player's tables loaded again.
- **Cases are plain files** ([`cases/`](cases)): a briefing, evidence, SQL tables and a solution. A build step
  compiles them into JSON for the game.
- **Every case is proven solvable.** The validator runs each case's solution with only the tables a player
  could have by that point, and checks that it leads to exactly one answer.
- **No answers in the case files.** A case holds only SHA-256 hashes of them. The solution is a file of its own,
  loaded once the player has solved the case or given up on it.
- **The props are 3D renders** made by Python scripts in Blender ([`scripts/art`](scripts/art)): the mug at sixteen
  heights of coffee, the cut-glass ashtray, the archive box and the evidence photos.

**Built with** React, TypeScript, Vite, sql.js, CodeMirror 6, Tailwind CSS, Motion and Zustand. Tested with Vitest
and Playwright, whose tests play every case from the briefing to the signed report.

## Run it

You need Node.js 22.18 or newer and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev
```

Open <http://localhost:5173/?date=2026-12-14> for the first case. `?date=` sets the day while developing.

| Command               | What it does                                                                |
| --------------------- | --------------------------------------------------------------------------- |
| `pnpm build`          | Build the site into `dist/`                                                 |
| `pnpm test`           | Unit tests                                                                  |
| `pnpm e2e`            | Browser tests (the first time, run `pnpm exec playwright install chromium`) |
| `pnpm cases:validate` | Check that every case can be solved and has one answer                      |
| `pnpm cases:new <id>` | Start a new case from the template                                          |

## Docs

- [Game design](docs/GAME_DESIGN.md): the modes, the desk and the rules for a fair case
- [Tech stack](docs/TECH_STACK.md): what was chosen and why, and the folder layout
- [Case format](docs/CASE_FORMAT.md): how to write a case, and everything the validator checks
- [World](docs/WORLD.md): the city, its places and its organisations
- [Art direction](docs/ART_DIRECTION.md): light, colour, type and props
- [Roadmap](.horizon/roadmap.md): what's done and what's next

The city, its companies and its people are fictional.
