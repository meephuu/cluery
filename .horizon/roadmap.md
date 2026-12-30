# Roadmap

<!--
Managed by Horizon. Format:
  ## Milestone {#m1 status:active|planned|done start:YYYY-MM-DD due:YYYY-MM-DD}
  - [ ] Task {#t1 priority:high|medium|low due:YYYY-MM-DD tags:a,b}
    Indented plain lines under a task are its description.
    - [ ] Indented checkboxes are subtasks.
Task states: [ ] todo, [/] in progress, [x] done, [-] cancelled.
New milestones and tasks can leave out the {#id}; Horizon adds one.
-->

## v0.1 Foundations {#m1 status:done start:2026-12-16}
- [x] Plan the project and write design docs {#t1 tags:docs}
  GAME_DESIGN, TECH_STACK, CASE_FORMAT, ART_DIRECTION, IDEAS, README, CLAUDE.md.
  - [x] Organise mood board and layout sketch into docs/references
  - [x] Choose tech stack
- [x] Scaffold the app {#t2 priority:high tags:setup}
  - [x] Vite + React + TypeScript (strict) with pnpm
  - [x] Tailwind CSS, oxlint, Prettier
  - [x] Vitest and Playwright set up
  - [x] git init and first commit
- [x] Upgrade Node to 22+ and bump Vitest and jsdom {#t50 priority:low tags:setup}
  Node 20 is end-of-life; Vitest 4 and jsdom 29 are pinned only because of it.
- [x] SQL engine in the browser {#t3 priority:high tags:sql}
  sql.js running inside a Web Worker, with a typed client API.
  - [x] Load a table from a .sql file
  - [x] Run a query and return columns, rows and errors
  - [x] Reset the database
  - [x] Stop runaway queries (timeout) and recover from crashes
  - [x] Schema listing for autocomplete and the Schema Viewer
- [x] Case pipeline {#t4 priority:high tags:cases}
  - [x] Case template folder (cases/_template)
  - [x] case.yaml schema and types
  - [x] Build script: cases/ to public/cases/*.json and schedule.json, answers hashed
  - [x] Validator: solution queries return one row that matches the answer hash
  - [x] pnpm cases:new script
  - [x] Vite plugin: compile cases on dev and build, recompile on edit
- [x] Write a sample case for development {#t5 tags:cases}
  Small Monday-level case with 2 organisations, used to build and test every feature.
  cases/2027-01-04-canal-street-job: a checkpoint that unlocks a warrant, three text evidence files, a red herring.

## v0.2 The Desk {#m2 status:done}
- [x] Name the world: city, districts and recurring organisations {#t51 priority:high tags:docs,cases}
  Do this before the desk art, which shows the names (newspaper masthead, police stamps, letterheads),
  and before writing the case backlog, so the same organisations and tables recur across cases.
  - [x] Choose the states: Bellmont (in use), Candela and Harrington (reserved for later)
  - [x] Write docs/WORLD.md: city and districts, police precinct and chief, the detective, the newspaper
  - [x] Regular organisations with fixed names and table schemas (bank, phone company, motor registry, city records, parking, hotel)
  - [x] Rename the placeholders: Harrow is a real London borough, MetroTel is close to real telecom brands
  - [x] Update the sample case, cases/_template and the CASE_FORMAT.md example to match
  - [x] Add docs/WORLD.md to "Read before working" in CLAUDE.md
- [x] Desk scene layout (folders left, computer right) {#t6 priority:high tags:ui}
  Fixed 1600×900 scene scaled to fit; CSS/SVG props (ashtray, pen, mug, the Evening Lantern); hover tags.
- [x] Lighting: lamp pool, vignette, blind stripes, screen glow {#t7 tags:ui,art}
  Moody lamp pool from the top left over the folders, hologram glow, shadows cast away from the lamp,
  no blind stripes or dust (both tried and dropped at the user's request (src/desk/Lighting.tsx, light.ts).
- [x] Improve Object Design {#t49 tags:myself,procreate}
- [x] Daily Case folder object with hover and open animation {#t8 tags:ui}
- [x] Story Mode folder as a sealed placeholder {#t9 tags:ui}
- [x] Computer object with zoom-in camera move {#t10 tags:ui}
  Keyboard base after mood/06 with a hologram screen; the camera dives in until the hologram fills the view.
- [x] Props: coffee mug, pen, notebook {#t11 tags:ui,art}
  - [x] Coffee mug: chipped cream enamel, straight top-view handle
  - [x] Pen: capped black-lacquer fountain pen with gold clip and bands
  - [x] Cut-glass ashtray, moved to the right of the computer
  - [x] Notebook: open reporter's spiral pad, blank ruled pages; drag it about on free desk
- [x] Fonts, colour tokens and paper textures {#t12 tags:art}
  Fonts and colour tokens in src/styles/index.css, paper and stamp textures in src/desk/textures.ts.
- [x] Desk art assets (own art, layered WebP) {#t13 tags:art}
  Own art for the computer and the wood (public/art/desk); the other props are drawn in code.

## v0.3 Playable Case {#m3 status:done start:2026-12-17}
- [x] Load today's case from the schedule by local date {#t15 priority:high tags:cases}
  Falls back to a Cold Case from the archive when the schedule runs out.
  pickCase in src/case/load.ts: daily, cold (a past case, the same all day) or draft; the folder reads COLD CASE. Dev only: ?date= and ?case=.
- [x] Case file viewer: briefing and evidence (documents, photos) {#t16 priority:high tags:ui}
  - [x] Open the Daily Case folder in place on the desk; it stays open (opening it starts the case)
  - [x] Bureau paperwork: briefing, case card and schedule of enclosures as formal letterhead forms
  - [x] Evidence bags: physical items (key, matchbook, phone) in a sealed bag with a printed evidence tag
    Item is our own art; the tag (case no., item no., found where/when, bagged by) is real text, never in the image.
    Pick up and turn over to read the tag. Works with the magnifying glass (#t32).
  - [x] Every piece of evidence lies in the pile: photos as 4x6 prints with a handwritten caption and notes on the back (src/desk/Evidence.tsx)
  - [x] Fewer documents per case: no typed papers (enclosures), only the schedule listing the photos and bags; witness accounts go in the briefing, the compiler refuses a lone markdown file
  - [x] Canal Street Job: sticker-scrap bag taken out for now (the bag feature stays; the porter's account still gives the Quickline sticker)
  - [x] Read the file up close: a "read the file" label at the head of the open cover's spine ("close the file" at its foot) slides the camera left to frame the whole open folder (cover and all), papers still movable; Esc or the put-down tab goes back
  - [x] The pen: clicking it pulls its cap off (the cap stays on the desk) and the open pen flies onto the case report beside the answer line; put down, it flies back and is capped again
  - [x] Signing: the pen writes the signature on the report (ink runs out under the nib), then rests again; the chief's verdict waits for the ink. Cap comes off in steps: loosen, pull, set down beside, then the pen lifts
  - [x] Evidence bag in the case format: evidence/NN-bag-<name>.md with item image and tag fields in front matter, officer's note as body; update CASE_FORMAT.md, schema, validator, template
- [x] In-game OS shell on the computer {#t17 tags:computer}
  - [x] Bureau desktop: BBI seal, three app icons, taskbar with case and clock, draggable app windows
  - [x] Full-screen dive: the hologram straightens and grows to fill the window, then hands over
  - [x] Real app contents in the windows (#t18, #t19, #t20)
  - [x] Windows resize from any edge or corner, minimize to the taskbar, maximize (button or double-click), and reopen where they were
- [x] Records Request app: browse organisations, request tables {#t18 priority:high tags:computer}
  Directory + detail window; tables requested one at a time with a short filing beat, then loaded into
  the case database (src/investigation). Warrant sources are listed but sealed.
  - [x] Show every organisation, each with its own emblem (src/desk/OrgEmblem.tsx)
  - [x] Stand-in data for regular tables a case doesn't supply (world/filler, pnpm world:filler)
- [x] Grow the stand-in data to full size (50+ rows a table) {#t52 tags:cases}
  world/filler is one simulated city: 50 to 490 rows a table, with habits (commuters, payday, night burglaries) and links between tables.
- [x] Query Terminal: CodeMirror SQL editor, run, results grid, errors in noir voice {#t19 priority:high tags:computer,sql}
  Editor above, results below. CodeMirror loads with the terminal (a plain text box if it can't);
  Ctrl/Cmd+Enter runs; writes stay until "Restore tables"; errors in voice with SQLite's message and close names.
  - [x] CodeMirror editor, Run, results grid, plain error messages
  - [x] Autocomplete from requested tables
  - [x] Restore tables (undo the player's writes)
  - [x] Errors in the game's voice
  - [x] Query history
  - [x] On/off setting for suggestions (saved with progress, on by default)
  - [x] Suggest bare column names from the tables in the query's FROM, not only after "table."
- [x] Schema Viewer app {#t20 tags:computer}
  Received tables by organisation; columns, types, keys, shared columns ("also in") and the first 5 rows
  in a ResultGrid the Query Terminal can reuse.
- [x] The bureau's own tables, on file from the start {#t53 tags:computer,cases}
  BBI first in Records Request, no request needed: persons_of_interest and evidence_log per case,
  known_offenders and agents bureau-wide (world/bureau/), warrants kept by the game.
  - [x] Schemas in WORLD.md, judge Honora Steele
  - [x] world/bureau/ files and the sample case's files
  - [x] Build and validator: bureau source, checks, solutions see the bureau
  - [x] Load on first use of the computer; granted warrants become rows
  - [x] "On file" in Records Request
- [x] Case report form and answer checking {#t21 priority:high tags:ui}
  The pen picks up Form BBI-7 (src/desk/CaseReport.tsx): the main question, a handwritten answer, a signature,
  signing files it with the chief, stamped RETURNED (counted) or ACCEPTED. Checkpoint questions go on the warrant form (#t22).
- [x] Checkpoints and warrants that unlock protected sources {#t22 priority:high tags:cases}
  Bank and phone records stay locked until a checkpoint question is solved. "Apply for a warrant" in
  Records Request opens a court application (src/desk/WarrantApplication.tsx) with the checkpoint as grounds:
  DENIED (counted) or GRANTED; the signed warrant shows on screen, then lies in the case file.
  - [x] Locked source state in the Records Request app
  - [x] Checkpoint answers unlock sources listed in unlocks:
  - [x] Warrant granted moment (stamped document)
- [x] CLOSED stamp on solve, with a result screen {#t23 tags:ui}
  Accepted report goes down, the folder shuts, CLOSED slams onto the cover; then the chief's memo
  (src/desk/CaseClosed.tsx) with time on the case and queries run. The pen brings the memo back; the shut folder opens again.
  - [x] Folder shuts and takes the CLOSED stamp
  - [x] Chief's closing memo with time on the case and queries run
  - [x] Count queries run per case, until solved
- [x] E2E test: play the sample case start to finish {#t24 tags:test}

## v1.0 Launch {#m5 status:active}
- [x] Go weekly: a new case every Monday, on the desk until Sunday {#t54 priority:high tags:cases}
  Weekly first, not daily. A week with no new case brings back a Cold Case, oldest first (pickCase in src/case/load.ts).
- [x] Write the first 5 cases {#t55 priority:high tags:cases}
  Easy to hard, one crime each, one a week from Monday 4 January 2027. The e2e tests play them all. Now cases 4 to 8:
  three easier ones come before them (below).
  - [x] Case 4: The Canal Street Job (4 January): theft; WHERE and LIKE
  - [x] Case 5: The Coal Money (11 January): fraud; sorting, BETWEEN and a first JOIN
  - [x] Case 6: The Empty Dressing Room (18 January): kidnapping; JOINs across organisations
  - [x] Case 7: The House Always Wins (25 January): illegal betting site; GROUP BY and HAVING
  - [x] Case 8: The Last Metro (1 February): murder; subqueries, a CTE and a window function
- [x] Three easier cases before those five, from very easy to easy {priority:high tags:cases}
  For players new to SQL. One new thing each, and the older cases keep their weeks.
  - [x] Case 1: The Coat on Hook 118 (14 December): a missing typist; one WHERE
  - [x] Case 2: The Ticket on Pawn Street (21 December): a witness taken; AND, and a second query
  - [x] Case 3: The Quiet Violin (28 December): a missing violinist; ORDER BY, LIMIT and the first warrant
  - [x] Evidence pictures
- [x] Put the code on GitHub {#t56 priority:high tags:setup}
- [ ] CI: typecheck, lint, test, e2e, validate cases {#t37 priority:high tags:setup}
- [/] Deploy to Cloudflare Workers {#t38 priority:high tags:setup}
  Workers & Pages, Create application, From Git repository, meephuu/cluery. Build command `pnpm build`; wrangler.jsonc serves
  `dist`. Node comes from .nvmrc. Steps: docs/DEPLOY.md.
  Live since 30 December 2026: https://cluery.phu-anuntaworasakul.workers.dev/
  - [ ] Play one case on a real iPad on the live site
- [x] Save progress per case in localStorage {#t25 priority:high tags:state}
  A reload brings the desk back as it was: report, warrants, tables, windows and papers. "Start over" on the
  open folder clears one case. Time on the case counts only while the game is in view.
- [x] Hints in the notebook; the coffee shows how close you are {#t28 priority:high tags:ui}
  One hint to a page. The mug starts at the dregs and fills with the evidence, then to the top when a query
  finds the answer.
- [x] Onboarding for first-time players (short how-to-play) {#t39 priority:high tags:ui}
  - [x] Say what the coffee shows, and that the notebook holds the hints
- [x] How it was solved: the solution to read once a case is over, and giving up {priority:high tags:ui,cases}
  src/desk/Solution.tsx, from the walkthrough in each case's solution.md. "I can't solve this one" on the report closes
  the case as UNSOLVED. The solution ships in its own encoded file, loaded only when it is opened.
  - [x] Walkthrough in the case format, checked against the reference queries
  - [x] Walkthroughs for every launch case
  - [x] The player's own query beside the reference one
- [x] Small-screen message: best on a bigger screen {#t14 tags:ui}
- [x] Real art for evidence: bagged items and photos (placeholder SVGs and a drawn stand-in for now) {#t57 tags:art}
  Only what the launch cases need.
- [/] README for visitors: GIF, live link, how it's built {#t58 tags:docs}
  Written, with screenshots and a spoiler warning. The live link is in; the GIF is left.
- [x] Logo and tab icon: the query prompt {tags:art}
  public/favicon.svg, with an .ico and an iPad home screen version.
- [x] Link preview: description and picture when the link is shared {tags:ui}
  Tags in index.html, picture in public/preview.jpg. They hold the full live address: change them if it changes.

## Later {#m4 status:planned}
- [x] Archive of past cases (filing cabinet) {#t30 priority:high tags:ui}
- [ ] Keep the weekly cases coming after the first eight {#t36 tags:cases}
- [ ] Stats: time, queries run, hints used, wrong answers {#t26 tags:state}
- [ ] Streak tracking {#t27 tags:state}
- [ ] Spoiler-free share card {#t29 tags:ui}
  Cups of coffee show the hints used.
- [ ] Newspaper: this week's teaser, last week's solution {#t31 tags:ui,cases}
  - [ ] Headline and teaser fields in the case format
  - [ ] Show last week's solution write-up inside
  - [x] Ship each solution.md write-up (cases/<id>/solution.txt, see CASE_FORMAT.md)
- [ ] Magnifying glass on photo evidence {#t32 tags:ui}
  Drag over a photo to reveal small hidden details (plate, time, name) used as query inputs.
  - [ ] Hidden detail regions in the case format
- [ ] Evidence board with red string {#t33 tags:ui}
  Either its own view (corkboard on the office wall) or the result/stats screen showing the
  investigation path: sources requested, key rows pinned, string between them. Decide when building.
- [ ] Notebook with pinned query results {#t34 tags:ui}
- [ ] iPad and touch pass {#t59 tags:ui}
  Hover tags don't show on touch, and the on-screen keyboard can cover the report's signature line.
- [ ] Performance pass: WASM and art loading {#t40 tags:perf}
- [ ] Sound effects and settings (sound, motion, scanlines) {#t35 priority:low tags:audio}
- [ ] Supabase auth and cloud saves {#t41 priority:low tags:online}
- [ ] Global stats per case {#t42 priority:low tags:online}
- [ ] Leaderboards {#t43 priority:low tags:online}
- [ ] Story Mode: outline the long case and its chapters {#t44 priority:low tags:story}
- [ ] Story Mode: SQL curriculum mapped to chapters {#t45 priority:low tags:story,sql}
- [ ] Story Mode: Detective's Manual (in-game SQL reference) {#t46 priority:low tags:story}
- [ ] Story Mode: chapter progression and saves {#t47 priority:low tags:story,state}
- [ ] Story Mode: write chapters {#t48 priority:low tags:story}
