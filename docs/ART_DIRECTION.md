# Cluery: Art Direction

**Tech-noir desk.** A warm, lamp-lit noir desk covered in paper evidence, with one high-tech terminal glowing
cool on the right. Old-world paper meets modern agency tech. References are in
[references/](references/README.md); the computer's look comes from `mood/06-lamp-lit-desk-retro-terminal.jpg`.

## Camera and layout

- **Nearly top-down view**, 87° rather than straight down: the desk plane leans away, so its far
  edge is narrower than its near edge (`TILT` in `src/desk/layout.ts`). Style from the flat-lay
  references (`mood/01-*` and `mood/04-*`).
- **Desk surface**: the wood photo in `public/art/desk/wood.webp` (grain running across), darkened.
- Left half: the two case folders (Weekly Case on top, Story Mode peeking out behind).
  Right half: the computer, with the notebook (an open reporter's spiral pad the player can move about
  on free desk), pen and coffee mug in front of it.
- Interaction = **camera moves**: clicking an object zooms or slides it towards the viewer. No page changes.
- **2.5D, not 3D**: flat layers with CSS 3D transforms (perspective, flips) and Motion. No 3D engine.
- The desk is a fixed **16:9 scene (1600×900 units)** scaled to fit the window; extra space is more desk.
- **Medium clutter**: the clickable objects stand out; a few props around them (ashtray, the Evening
  Lantern, a pen, the coffee mug, a coffee ring or two). Not the crowded pile of the flat-lay references.
- Hover: the object lifts, its shadow softens, and a small typed paper tag names it.
- Back from the computer: click the desk around the screen, press Esc, or use the "put it down" tab. The
  case file has no way back: once opened it stays open.
- Desktop first (min ~1280 px wide), and tablets. On phones a card says the game is best on a bigger screen;
  "Play anyway" shows the shrunken desk.

## Lighting (the most important part)

- One **warm desk lamp**, off-screen at the top left (the lamp itself isn't drawn), throws a warm pool
  over the case folders; the rest of the desk falls off into deep brown-black. **Moody**: more
  contrast than `mood/01-*`, not as dark as `mood/06-*`. Documents always stay readable. The open case
  file lies on the desk under the same light (Stage's `lit` layer); only the computer screen, held up
  to the viewer, sits above it.
- The falloff is **even and gentle**, down to a floor that keeps the far desk (mug, newspaper) readable.
  No second spot of light: it read as a patch pasted on (tried, removed).
- **No blind stripes** (tried, removed: they read as a pattern painted on top).
- The **hologram** is the only cool light: it is darkened far less than the desk and spills soft white
  onto the desk around the computer.
- Every shadow falls away from the lamp: further from it means longer, softer and fainter, taller
  objects cast longer ones, and a hovered object lifts (bigger, softer shadow). See `src/desk/light.ts`.
- **No dust in the light** (tried, removed).

## Palette (starting point, tune in code)

| Token       | Use                        | Value                                |
| ----------- | -------------------------- | ------------------------------------ |
| `desk-wood` | desk surface               | `#3b2618` → `#1a100a` (lit → shadow) |
| `paper`     | documents                  | `#efe6d2`                            |
| `manila`    | folders                    | `#c9a46a`                            |
| `ink`       | text on paper              | `#1d1b18`                            |
| `stamp-red` | stamps, red string, CLOSED | `#a3201c`                            |
| `lamp`      | warm light                 | `#ffcf8a`                            |
| `holo`      | hologram screen, its light | `#f3f5f7` (soft white)               |
| `sticky`    | sticky notes               | `#e9d36b`                            |

Keep saturation low everywhere except stamp red: the hologram is soft white, with small amber, violet
and coral accents for the apps (`holo-amber`, `holo-violet`, `holo-coral`).

## Logo

- **The prompt**: `>_`, a query waiting to be typed. A `lamp` chevron and a red cursor (`#e0402f`, brighter than
  `stamp-red` so it shows when small) on dark wood (`#24160d`). Flat shapes, no text, so it stays sharp in a browser tab.
- The original is `public/favicon.svg`. `favicon.ico` (16, 32 and 48 px) and `apple-touch-icon.png` (180 px, square: iPadOS
  rounds it) are made from it: make them again if it changes.

## Typography

| Role                  | Style                         | Candidates (free, self-host)               |
| --------------------- | ----------------------------- | ------------------------------------------ |
| Bureau paperwork      | Plain government sans         | IBM Plex Sans (`font-doc`)                 |
| Folder covers, tags   | Typewriter                    | Special Elite, Courier Prime               |
| Stamps, folder titles | Condensed, distressed stencil | Black Ops One, Bebas Neue + grunge texture |
| Handwritten notes     | Hand                          | Reenie Beanie (`font-hand`)                |
| Terminal / SQL        | Monospace                     | JetBrains Mono, IBM Plex Mono              |
| Small UI labels       | Clean sans                    | Inter                                      |

The case papers are bureau forms, formal and orderly: a letterhead (seal, bureau, office) over a double
rule, small-caps labels with their values aligned in a column, numbered sections, and tables for lists.
The papers still lie at a slight tilt and keep the red stamp.

## Alerts

- Anything that asks "are you sure?" is an `Alert` (`src/desk/Alert.tsx`): a slip of paper, straight, in the middle of
  the screen, with everything behind it tinted black. Escape and a click on the tint say no.

## Name tags

- Pointed at, an object shows its typed name tag (`src/desk/Tag.tsx`) in front of the whole desk and its light, never
  under another object or past the window's edge. Picking the object up puts the tag away.

## The archive box

- An open, pale yellow cardboard box of case files, wide and low, along the top of the case folders: only its
  labelled front edge shows, the rest is past the scene's edge (taller windows show more). Up close the player
  looks down into it: the pictures of its back and front walls (`scripts/art/archive_box.py`, Blender) with the case
  folders, real text and all, standing between them.

## The computer

- **Body**: the designer's own art, `public/art/desk/computer.webp` (1922×1252, seen from straight
  above): a dark terminal with a projector slot across its top, the BBI seal and Cluery wordmark, and
  an off-white mechanical keyboard. Where the slot sits in the art is in `COMPUTER_ART`
  (`src/desk/layout.ts`); redrawing the art means re-measuring it.
- **The screen is a hologram**: a 16:9 panel of light rising out of the slot, as wide as it, **leaning
  back** (`HOLOGRAM_TILT`, 52.5°) so from above its desktop looks short and wide. No perspective: the far
  edge stays as wide as the near one, a clean rectangle over the terminal's top. Translucent (the wood and the terminal show through); no glass or bezel. Clicking the computer dives
  the camera in while the panel straightens up, turns solid, and grows until it covers the **whole
  window**, edge to edge, whatever the window's shape; the lamp's shading fades on the way in. The
  hologram lays its desktop out at the window's shape, so the full-screen desktop takes over with no
  jump.
- Screen UI: high-tech, **soft white** (never a harsh glare; teal was tried and dropped), with more colours
  for accents (amber, violet, coral), not just monochrome. Faint scanlines and a gentle glow. Readability comes first, so
  effects stay subtle and can be turned off.
- The in-game OS has its own fictional agency branding (our own logo, not a real agency).
- **The home screen is a bureau desktop** (`src/desk/Desktop.tsx`), like a familiar desktop OS:
  near-black screen with the BBI seal in the middle, the three apps (Records Request, Query Terminal,
  Schema Viewer) as icons top left, and a taskbar along the bottom (BBI mark, open apps, the case on
  the desk, BBINET, agent ID, the player's clock). Icons are white line glyphs (one 24-unit grid, 1.5
  stroke, square caps) on near-black square tiles, each with a small accent notch; the selected icon's
  label turns white-on-black. Apps open in windows with square title bars (accent square, glyph, name,
  close), draggable by the bar; Esc closes the front window first. **Corners are sharp: 2px at most.**
  The desk hologram is the same desktop (laid out at 1600×900), scaled down and leaning back,
  mirroring what is open.

## Paper and props

- Paper has texture, slight rotation (±2°), paper clips, tape, coffee rings, folds.
- Props are seen from **straight above**: a mug handle is a short straight bar, not a side-view loop.
  No outlines; edges come from shading. The mug is chipped cream enamel, straight-sided (its floor is
  nearly as wide as its rim), rendered in Blender at sixteen heights of coffee (`scripts/art/mug.py`), from a last
  puddle and two drops to the rim. The pen is a capped black-lacquer
  fountain pen, the ashtray heavy cut glass, rendered in Blender on the desk's own wood (`scripts/art/ashtray.py`), so the grain bends through it: render it again if it moves on the desk or the wood changes.
- Photos are polaroid or 4x6 prints with white borders and handwritten captions. The pictures are black and white
  with film grain and a warm tone, built and rendered in Blender by `scripts/art/evidence.py` (add a scene there for
  a new case). Bagged items are in colour, cut out on nothing. Evidence bags have square corners.
- Case folders: manila with a tab, the BBI seal, typed title/ref/grade lines, and a "STATUS: OPEN / CLOSED"
  stamp. No stamped title across the top: the case number is on the Ref line.
- The Weekly Case folder **opens where it lies**: it does not slide to the middle. The cover swings over to
  the left (plain manila inside) and three loose papers (briefing, case card, evidence list) lie in a
  messy pile on the right half. Pressing a paper brings it to the top; dragging moves it to free desk:
  the left side, below the computer, left of the pen and mug (`OCCUPIED` in `src/desk/layout.ts`). Dropped
  on the computer, ashtray, welcome memo, newspaper, pen or mug, it slides back to the last free spot. The desk is not
  dimmed. Opening it is the start of play, so it **stays open**: nothing closes it, and diving into the
  computer and back leaves it (and wherever the papers were moved) as it was.
- Solving a case: the **CLOSED stamp** slams onto the folder (motion + sound).

## Assets

- **Never ship the reference images.** They are other people's work.
- Make our own: illustrated or AI-generated desk/prop art you have the rights to, exported as layered
  transparent **WebP/PNG** (desk, lamp light, each prop separate so it can animate and cast a shadow).
- Where possible, build things in CSS/SVG instead of images (paper, folders, stamps, terminal UI) so they stay
  sharp and themeable.
- Accessibility: all text on documents must be real text (selectable, scalable), not baked into images.
  Respect `prefers-reduced-motion`.
