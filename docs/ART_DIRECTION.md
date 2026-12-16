# Cluery: Art Direction

**Tech-noir desk.** A warm, lamp-lit noir desk covered in paper evidence, with one high-tech terminal glowing
cool on the right. Old-world paper meets modern agency tech. References are in
[references/](references/README.md); the computer's look comes from `mood/06-lamp-lit-desk-retro-terminal.jpg`.

## Camera and layout

- **Nearly top-down view**, about 80° rather than straight down: the desk plane leans away, so its far
  edge is narrower than its near edge (`TILT` in `src/desk/layout.ts`). Style from the flat-lay
  references (`mood/01-*` and `mood/04-*`).
- **Desk surface**: the wood photo in `public/art/desk/wood.webp` (grain running across), darkened.
- Left half: the two case folders (Daily Case on top, Story Mode peeking out behind).
  Right half: the computer, with pen, notebook and coffee mug in front of it.
- Interaction = **camera moves**: clicking an object zooms or slides it towards the viewer. No page changes.
- **2.5D, not 3D**: flat layers with CSS 3D transforms (perspective, flips) and Motion. No 3D engine.
- The desk is a fixed **16:9 scene (1600×900 units)** scaled to fit the window; extra space is more desk.
- **Medium clutter**: the clickable objects stand out; a few props around them (ashtray, the Evening
  Lantern, a pen, the coffee mug, a coffee ring or two). Not the crowded pile of the flat-lay references.
- Hover: the object lifts, its shadow softens, and a small typed paper tag names it.
- Back to the desk: click the desk around the object, press Esc, or use the "put it down" tab.
- Desktop first (min ~1280 px wide). On small screens, show a simplified stacked layout (folders, then
  computer) rather than a shrunken desk.

## Lighting (the most important part)

- One **warm desk lamp**, off-screen at the top left (the lamp itself isn't drawn), throws a warm pool
  over the case folders; the rest of the desk falls off into deep brown-black. **Moody**: more
  contrast than `mood/01-*`, not as dark as `mood/06-*`. Documents always stay readable, and anything
  the player picks up sits above the light.
- **No blind stripes** (tried, removed: they read as a pattern painted on top).
- The **hologram** is the only cool light: it is darkened far less than the desk and spills soft teal
  onto the desk around the computer.
- Every shadow falls away from the lamp: further from it means longer, softer and fainter, taller
  objects cast longer ones, and a hovered object lifts (bigger, softer shadow). See `src/desk/light.ts`.
- **No dust in the light** (tried, removed).

## Palette (starting point, tune in code)

| Token         | Use                        | Value                                |
| ------------- | -------------------------- | ------------------------------------ |
| `desk-wood`   | desk surface               | `#3b2618` → `#1a100a` (lit → shadow) |
| `paper`       | documents                  | `#efe6d2`                            |
| `manila`      | folders                    | `#c9a46a`                            |
| `ink`         | text on paper              | `#1d1b18`                            |
| `stamp-red`   | stamps, red string, CLOSED | `#a3201c`                            |
| `lamp`        | warm light                 | `#ffcf8a`                            |
| `screen-glow` | terminal light             | `#4fe3d0`                            |
| `screen-bg`   | terminal background        | `#081414`                            |
| `sticky`      | sticky notes               | `#e9d36b`                            |

Keep saturation low everywhere except stamp red and screen glow: those two are the accents.

## Typography

| Role                  | Style                         | Candidates (free, self-host)               |
| --------------------- | ----------------------------- | ------------------------------------------ |
| Documents, case text  | Typewriter                    | Special Elite, Courier Prime               |
| Stamps, folder titles | Condensed, distressed stencil | Black Ops One, Bebas Neue + grunge texture |
| Handwritten notes     | Hand                          | Caveat, Reenie Beanie                      |
| Terminal / SQL        | Monospace                     | JetBrains Mono, IBM Plex Mono              |
| Small UI labels       | Clean sans                    | Inter                                      |

## The computer

- **Body** from `mood/06-*`: a chunky dark-metal keyboard base with a few accent keys and small status
  lights. Modern and sleek, not a beige 80s PC.
- **The screen is a hologram**: a flat panel of light projected up from an emitter strip on the base,
  translucent, floating in the air. No glass or bezel. Seen from above at the desk, it shows a tiny live
  start screen; clicking the computer dives the camera in until the hologram fills the view, flat.
- Screen UI: high-tech, **soft teal** (never a strong neon), with more colours for accents (amber, violet,
  coral, white), not just monochrome. Faint scanlines and a gentle glow. Readability comes first, so
  effects stay subtle and can be turned off.
- The in-game OS has its own fictional agency branding (our own logo, not a real agency).

## Paper and props

- Paper has texture, slight rotation (±2°), paper clips, tape, coffee rings, folds.
- Photos are polaroid or 4x6 prints with white borders and handwritten captions.
- Case folders: manila with a tab, a red stamp title ("CASE FILE #042"), and a "STATUS: OPEN / CLOSED" stamp.
- Solving a case: the **CLOSED stamp** slams onto the folder (motion + sound).

## Assets

- **Never ship the reference images.** They are other people's work.
- Make our own: illustrated or AI-generated desk/prop art you have the rights to, exported as layered
  transparent **WebP/PNG** (desk, lamp light, each prop separate so it can animate and cast a shadow).
- Where possible, build things in CSS/SVG instead of images (paper, folders, stamps, terminal UI) so they stay
  sharp and themeable.
- Accessibility: all text on documents must be real text (selectable, scalable), not baked into images.
  Respect `prefers-reduced-motion`.
