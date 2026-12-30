# Cluery

A SQL detective game for the web. The player sits at a top-down detective's desk, reads a case file,
requests database tables from fictional organisations on an in-game computer, and solves the case with SQL.
Two modes: **Case of the Week** (build first, handwritten cases) and **Story Mode** (later, doubles as a SQL
tutorial).

## Read before working

- `docs/GAME_DESIGN.md`: modes, core loop, desk objects, the computer, tone, fairness rules.
- `docs/TECH_STACK.md`: stack, folder layout, how weekly cases are delivered.
- `docs/CASE_FORMAT.md`: the case folder contract. Read it before writing or changing any case,
  the case build script or the validator.
- `docs/WORLD.md`: the states, places and recurring organisations. Read it before writing any case.
  Only the state of Bellmont is in use for now.
- `docs/ART_DIRECTION.md`: look and feel (tech-noir desk, lamp light, high-tech terminal).
- `docs/IDEAS.md`: unscheduled ideas. Don't build these unless they're on the roadmap.
- `docs/references/`: mood images. Reference only, **never ship them or copy them closely**. `mood/` is ignored by git
  (other people's pictures): never commit it.

## Decisions already made

- Static SPA: Vite + React + TypeScript (strict), pnpm. No backend to play.
- SQL runs in the browser: SQLite via `sql.js` inside a Web Worker. SQLite dialect everywhere.
- A new case comes out **every Monday** and runs all week (weekly first, not daily). Launch with 8 cases.
- Cases are **fully handwritten**, one folder per case in `cases/`, compiled to `public/cases/`.
  Never edit `public/cases/` by hand. A case bundle holds only answer hashes; plain answers ship only in the case's
  encoded `solution.txt`, which the game loads once the case is solved or given up on.
- Progress, streaks and stats in `localStorage` (Zustand `persist`). Accounts (Supabase) come later.
- English only.
- Hosting: Cloudflare Workers static assets (`wrangler.jsonc`, auto-deploy from GitHub on push). See `docs/DEPLOY.md`.
- Look: noir desk props + a modern high-tech terminal (see `docs/references/mood/06-*`).

## Commands

`pnpm dev` · `pnpm build` · `pnpm typecheck` · `pnpm lint` · `pnpm format` · `pnpm test` · `pnpm e2e`.
Run typecheck, lint, test before calling work done. Details in `docs/TECH_STACK.md`.

## Conventions

- UI is the desk: interactions are objects and camera moves, not website menus or page navigation.
- Document text is real text, never baked into images. Respect `prefers-reduced-motion`.
- Fictional city, companies and people only. No real brands, no gore.
- Every case must pass `pnpm cases:validate` (solvable, unique answer).

<!-- horizon:start -->

## Project roadmap (managed with Horizon)

This project's roadmap lives in `.horizon/roadmap.md`. While you work:

- When you start a task, change its checkbox to `[/]`. When it's finished, change it to `[x]`.
- Tick subtasks as you complete them.
- If you discover new work, add it as a new task or subtask under the right milestone
  (leave out the `{#id}`, Horizon assigns one).
- Don't rewrite or reorder tasks you're not working on.
- Follow the format described at the top of `.horizon/roadmap.md`.

<!-- horizon:end -->
