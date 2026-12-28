# Cluery

_A SQL detective game for the web._

Sit at a detective's desk, read the case file, request database tables from the organisations involved, and
query them with SQL until the data gives up the answer.

- **Case of the Week**: a new handwritten case every Monday, the same for everyone.
- **Story Mode** (coming later): a long investigation that teaches SQL from zero.

> Status: planning. See the roadmap in [`.horizon/roadmap.md`](.horizon/roadmap.md).

## Docs

| Doc                                     | What's in it                                              |
| --------------------------------------- | --------------------------------------------------------- |
| [Game design](docs/GAME_DESIGN.md)      | Modes, core loop, the desk, the computer, writing rules   |
| [Tech stack](docs/TECH_STACK.md)        | Chosen tools, why, folder layout, case delivery           |
| [Case format](docs/CASE_FORMAT.md)      | How to write a weekly case, and what the validator checks |
| [Art direction](docs/ART_DIRECTION.md)  | Look, lighting, palette, fonts, assets                    |
| [Ideas](docs/IDEAS.md)                  | Unscheduled feature and prop ideas                        |
| [References](docs/references/README.md) | Mood board and layout sketch                              |

## Stack

Vite, React, TypeScript, SQLite in the browser (sql.js in a Web Worker), CodeMirror 6, Tailwind CSS, Motion,
Zustand. Static hosting; no server needed to play.
