# Cluery: Tech Stack

**Short version:** a static single-page web app. Vite + React + TypeScript, SQLite running in the browser via
WebAssembly, and cases shipped as files. No server is needed to play. Accounts come later through Supabase.

## Decisions

| Area            | Choice                                                                             | Why                                                                                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language        | **TypeScript** (strict)                                                            | Case data, SQL results and game state all have shapes worth typing.                                                                                                                                         |
| Build / dev     | **Vite**                                                                           | Fast dev server, simple static build, first-class WASM and Web Worker support.                                                                                                                              |
| UI              | **React**                                                                          | Huge ecosystem (editor, animation, state), and Claude writes it well.                                                                                                                                       |
| Package manager | **pnpm**                                                                           | Fast, strict.                                                                                                                                                                                               |
| SQL engine      | **SQLite in the browser** (`sql.js`, run inside a **Web Worker**)                  | Real SQL with no server: every player gets their own throwaway database. About 690 KB of WASM (340 KB gzipped). SQLite syntax is what most tutorials teach. A worker keeps the UI smooth while queries run. |
| SQL editor      | **CodeMirror 6** + `@codemirror/lang-sql`                                          | Light (much smaller than Monaco), easy to theme as a terminal, autocomplete fed from the case schema.                                                                                                       |
| Styling         | **Tailwind CSS** + plain CSS for textures and lighting                             | Fast layout work. Paper textures, blend modes and lamp light are easier in plain CSS.                                                                                                                       |
| Animation       | **Motion** (`motion/react`, formerly Framer Motion)                                | Folder opening, camera zoom to the computer, the stamp slamming down, coffee level.                                                                                                                         |
| State           | **Zustand** with the `persist` middleware                                          | Small and simple. `persist` writes progress, streaks and stats to `localStorage`.                                                                                                                           |
| Routing         | **React Router** (or none at first)                                                | Only a few views: desk, case, archive. The desk "camera" can be state, not routes.                                                                                                                          |
| Fonts           | Plain sans for documents, monospace for the terminal, condensed stencil for stamps | See [ART_DIRECTION.md](ART_DIRECTION.md). Self-host with `@fontsource/*`.                                                                                                                                   |
| Sound (later)   | **Howler.js**                                                                      | Typing, paper, stamp, rain and jazz loops.                                                                                                                                                                  |
| Unit tests      | **Vitest**                                                                         | Same config as Vite.                                                                                                                                                                                        |
| E2E tests       | **Playwright**                                                                     | Play a whole sample case in a real browser.                                                                                                                                                                 |
| Lint / format   | **oxlint** + **Prettier**                                                          | oxlint ships with the Vite template and is much faster than ESLint.                                                                                                                                         |
| Hosting         | **Cloudflare Workers** static assets (see Hosting options)                         | Free static hosting with a global CDN.                                                                                                                                                                      |
| CI              | **GitHub Actions**                                                                 | Typecheck, lint, test, and **validate every case** on each push.                                                                                                                                            |
| Later: accounts | **Supabase** (Auth + Postgres)                                                     | Cloud saves, leaderboard, and stats per case, without running our own server.                                                                                                                               |

## Hosting options

Cluery builds to plain static files (HTML, JS, WASM, JSON, images), so any static host works.
**Decided: Cloudflare Workers, static assets only** (first planned as Pages; new projects now go to Workers). `wrangler.jsonc`
serves `dist/`. Setup steps: [DEPLOY.md](DEPLOY.md).
The table below is kept for reference.

| Host                                    | Free tier                              | Good                                                                                                                             | Watch out                                                                                                       |
| --------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Pages / Workers** (chosen) | Generous; static traffic is not billed | Fast global CDN, preview URL per branch, custom domain + HTTPS free, room to add Workers (e.g. serve the case of the week) later | Dashboard is busier than the others. Cloudflare now steers new projects to Workers static assets; either works. |
| **Vercel**                              | Hobby plan                             | Easiest setup, preview per pull request, great Vite support                                                                      | Hobby plan is **non-commercial only**: ads or paid features later means a paid plan. Bandwidth limits.          |
| **Netlify**                             | Free plan                              | Similar to Vercel, simple, previews                                                                                              | Monthly usage limits on the free plan.                                                                          |
| **GitHub Pages**                        | Free                                   | Simplest if the code is on GitHub; deploy with an Action                                                                         | No preview deploys; private repos need a paid GitHub plan; no server-side extras ever.                          |
| **Firebase Hosting**                    | Spark plan                             | Fine if we chose Firebase instead of Supabase for accounts                                                                       | Ties us to Google's stack; we chose Supabase.                                                                   |

All of them serve `.wasm` correctly and work with Supabase later. Switching host later is easy because the site
is static: only the deploy step changes.

## Why SQLite in the browser (and not a server database)

- The game is a static site: free to host, nothing to keep running, works offline once loaded.
- Each player can run any query, even destructive ones, on their own copy: nothing is shared or at risk.
- Requesting a table from an organisation just runs that table's `CREATE TABLE` + `INSERT` SQL in the worker.

Alternatives considered:

- **PGlite** (Postgres in WASM): good if we want Postgres syntax, but about 3 MB, more than SQLite.
  Reconsider for Story Mode if we want to teach Postgres-specific features.
- **DuckDB-WASM**: great for analytics but large, and its dialect is less common for learners.
- **Server-side database**: needs a backend, sandboxing and abuse protection. Not worth it for a puzzle game.

## SQL engine (`src/sql/`)

The game talks to SQL only through `createSqlClient()` from `src/sql`. sql.js runs in a Web Worker
(`sql.worker.ts`); the pure logic is in `engine.ts` / `handler.ts` so it is unit-tested in Node.

| Method                               | What it does                                                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `runScript(sql)`                     | Load a requested table (its CREATE TABLE + INSERTs). Remembered for replay.                                          |
| `query(sql, { maxRows, timeoutMs })` | Run the player's SQL. One `ResultSet` per statement (columns, rows, total row count, truncated flag, rows modified). |
| `schema()`                           | Tables, columns, types, row counts (for autocomplete and the Schema Viewer).                                         |
| `restore()`                          | Undo the player's changes: wipe and replay the loaded scripts.                                                       |
| `reset()`                            | Wipe everything, including loaded scripts (switching cases).                                                         |
| `dispose()`                          | Stop the worker.                                                                                                     |

- Errors are `SqlError` with `kind`: `sql` (player's SQL failed: show it, in noir voice), `timeout`, `engine`.
- Queries over the time limit (default 5 s) kill the worker; the client starts a new one and replays the
  loaded tables, so a runaway `WITH RECURSIVE` never freezes the game.
- Results keep at most 1000 rows by default (`truncated: true` past that) but still count every row.
- Open the site with `?debug` to get `window.__cluery.sql` in the browser console.

## Weekly case delivery

Cases are **fully handwritten** and stored in the repo (see [CASE_FORMAT.md](CASE_FORMAT.md)).

- A build step compiles each case folder into one JSON bundle in `public/cases/` plus a `schedule.json`
  that maps each case's Monday to its id.
- The client works out the Monday-to-Sunday week of the player's **local** date, looks it up in the schedule,
  and fetches only that case.
- Answers are stored as **SHA-256 hashes** of the normalised answer, so reading the bundle does not reveal
  the solution. (A determined player could still read future cases' evidence from the network. For a hobby
  game that is fine. A Supabase function could serve the case of the week later if it matters.)
- The **solution** is a file of its own (`<id>/solution.txt`, base64), fetched only when the player opens it once the
  case is over. It can't be locked with the answer: a player may give up on a case without knowing it.
- If the schedule runs out, the game falls back to a "Cold Case" from the archive (one a week, oldest first), so there is
  never a blank week. Before the first case's Monday there is no case.

## Proposed folder layout

```
cluery/
  CLAUDE.md                 instructions for Claude
  README.md
  .horizon/roadmap.md       the roadmap (Horizon)
  docs/                     design docs + visual references
  cases/                    handwritten cases (source of truth)
    _template/
    2027-01-04-canal-street-job/
  world/
    bureau/                 the BBI's tables: bureau-wide rows, schemas of the per-case ones
    filler/                 stand-in data for regular tables a case doesn't supply (generated)
  scripts/
    cases.ts                CLI: cases:build, cases:validate, cases:new
    cases/compile.ts        cases/ -> CaseBundle + schedule, with every validator check
    cases/schema.ts         case.yaml and solution.md schemas (zod)
    cases/vite-plugin.ts    compiles cases on dev/build, recompiles on edit in dev
    world/filler.ts         writes world/filler/ (pnpm world:filler), seeded
  public/
    cases/                  generated, do not edit by hand
    art/                    desk, props, textures (our own assets)
  src/
    app/                    app shell, routes, providers
    desk/                   desk scene + objects (folders, mug, pen, lamp...), and the computer:
                            Desktop.tsx (in-game OS) with its apps (RecordsRequest.tsx, QueryTerminal.tsx
                            with the lazy-loaded SqlEditor.tsx, SchemaViewer.tsx)
    case/                   case file viewer: briefing, evidence, report form
    investigation/          the case's database, table requests and warrants (React context)
    world/organisations.ts  the regular organisations and the bureau: names, tables (shared with scripts/)
    sql/                    sql.js worker + typed client API
    state/                  Zustand stores (progress, current case, settings)
    case/types.ts           shapes of the compiled case files (shared with scripts/)
    lib/                    answer normalising + hashing, date/schedule, helpers
    styles/
  tests/                    Playwright e2e
```

## Requirements

- **Node.js 22.18 or newer** (the project uses Node 24 LTS; see `.nvmrc`). `scripts/` runs TypeScript
  directly with Node's type stripping, so files it imports use `.ts` extensions and type-only syntax. With nvm-windows: `nvm install 24` then `nvm use 24`.
- pnpm.

## Commands

```
pnpm dev              start the dev server (http://localhost:5173)
pnpm build            typecheck + production build to dist/
pnpm preview          serve the built site
pnpm typecheck        TypeScript only
pnpm lint             oxlint
pnpm format           Prettier (write); format:check to check only
pnpm test             unit tests (Vitest, jsdom); test:watch to watch
pnpm e2e              Playwright tests (builds and serves the site itself; the clock is set to 4 January 2027)
pnpm cases:build      cases/ -> public/cases/ (add --drafts to include drafts); dev and build do it too
pnpm cases:validate   check every case, drafts included, is solvable and unique (or name folders)
pnpm cases:new <id>   copy the template to cases/draft-<id> (--date YYYY-MM-DD to schedule it)
pnpm world:filler     regenerate the stand-in data in world/filler/
```
