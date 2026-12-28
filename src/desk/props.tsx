// Props on the desk. The pen opens the case report once a case is open (Desk.tsx). The mug fills with coffee as
// the player gets closer to an answer. Not clickable yet: the newspaper gets this week's teaser (#t31).
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'
import { useInvestigation } from '../investigation/investigation'
import { pictureAt, pictureSpot, SHEET_SIZE } from './coffee'
import { LAYOUT, place } from './layout'
import { castShadow } from './light'
import { UNCAP } from './penMotion'
import { Smoke } from './Smoke'
import { Tag } from './Tag'
import { paperStyle } from './textures'

/** How long the mug's tag stays up after a tap. */
const TAG_AFTER_TAP_MS = 2500

/**
 * Coffee mug from straight above: a chipped cream enamel camp mug, straight-sided, black coffee, handle to the
 * right. The coffee shows how close the player is to an answer: a last puddle at first, up to the rim once
 * they've found it. It rises while the player is looking at the desk (`watched`), so what they did at the
 * computer shows on the way out. Pointed at or tapped, its tag gives the progress as a number.
 */
export function Mug({ watched }: { watched: boolean }) {
  const { bundle, closeness } = useInvestigation()
  const percent = Math.round(closeness * 100)
  const [pointed, setPointed] = useState(false)
  /** Tapped: a finger can't stay pointing at it, so the tag stays up a moment by itself. Counts the taps. */
  const [tapped, setTapped] = useState(0)
  useEffect(() => {
    if (!tapped) return
    const t = window.setTimeout(() => setTapped(0), TAG_AFTER_TAP_MS)
    return () => window.clearTimeout(t)
  }, [tapped])
  const reduce = useReducedMotion()
  const picture = useMotionValue(pictureAt(closeness))
  useEffect(() => {
    const to = pictureAt(closeness)
    if (!watched || picture.get() === to) return
    const rise = animate(
      picture,
      to,
      reduce ? { duration: 0 } : { delay: 0.8, duration: 1.4, ease: [0.3, 0, 0.3, 1] },
    )
    return () => rise.stop()
  }, [watched, closeness, picture, reduce])
  // Each picture fades into the next over it.
  const under = useTransform(picture, (p) => pictureSpot(Math.floor(p)))
  const over = useTransform(picture, (p) => pictureSpot(Math.floor(p) + 1))
  const mix = useTransform(picture, (p) => p % 1)
  const sheet = {
    backgroundImage: `url(${import.meta.env.BASE_URL}art/desk/mug.webp)`,
    backgroundSize: SHEET_SIZE,
  }

  return (
    <motion.div
      role="img"
      onHoverStart={() => setPointed(true)}
      onHoverEnd={() => setPointed(false)}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') setTapped((n) => n + 1)
      }}
      aria-label={`Coffee mug, ${percent}% full. It fills up as you get closer to an answer.`}
      style={{
        ...place(LAYOUT.mug),
        filter: `brightness(1.18) ${castShadow(LAYOUT.mug, { height: 1.6 })}`,
      }}
    >
      <motion.div
        data-testid="coffee"
        className="absolute inset-0"
        style={{ ...sheet, backgroundPosition: under }}
      />
      <motion.div
        className="absolute inset-0"
        style={{ ...sheet, backgroundPosition: over, opacity: mix }}
      />
      <Tag at={{ x: 30, y: 176 }} shown={watched && (pointed || tapped > 0)}>
        {bundle ? `Case progress · ${percent}%` : 'Coffee'}
      </Tag>
    </motion.div>
  )
}

/** Pulling the cap off: a small nudge loosens it, it slides off the nib, then it is set down beside. */
const CAP_OFF = {
  y: [0, -6, -UNCAP.pull, -UNCAP.pull + 6],
  x: [0, 0, 0, UNCAP.aside.x],
  rotate: [0, 0, 0, UNCAP.aside.rotate],
}

/** Putting it back: picked up and lined up with the pen, then pushed home. */
const CAP_ON = {
  y: [-UNCAP.pull + 6, -UNCAP.pull, -UNCAP.pull, 0],
  x: [UNCAP.aside.x, 0, 0, 0],
  rotate: [UNCAP.aside.rotate, 0, 0, 0],
}

/**
 * A black-lacquer fountain pen with a gold clip, bands and finial. `fill`: drawn to fill its parent (a
 * DeskObject that places it and casts its shadow) instead of lying in its own spot. `cap`: on, pulled
 * off along the pen (showing the gold nib under it), or not drawn at all. `body`: draw the pen itself,
 * or only its cap (the cap left on the desk while the pen is over on the case report).
 */
export function Pen({
  fill = false,
  cap = 'on',
  body = true,
}: {
  fill?: boolean
  cap?: 'on' | 'off' | 'none'
  body?: boolean
}) {
  const reduce = useReducedMotion()
  return (
    <svg
      aria-hidden
      viewBox="0 0 30 270"
      overflow="visible"
      className={fill ? 'block h-full w-full' : undefined}
      style={
        fill ? undefined : { ...place(LAYOUT.pen), filter: castShadow(LAYOUT.pen, { height: 0.6 }) }
      }
    >
      <defs>
        {/* A round barrel: dark edges, a soft sheen towards the lamp and a sharp glint on it. */}
        <linearGradient id="pen-lacquer" x1="0" x2="1">
          <stop offset="0" stopColor="#030304" />
          <stop offset="0.16" stopColor="#24242b" />
          <stop offset="0.3" stopColor="#5d5d68" />
          <stop offset="0.4" stopColor="#1c1c22" />
          <stop offset="0.78" stopColor="#0b0b0e" />
          <stop offset="0.92" stopColor="#1a1a20" />
          <stop offset="1" stopColor="#020203" />
        </linearGradient>
        <linearGradient id="pen-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#4a3410" />
          <stop offset="0.28" stopColor="#f6e2a0" />
          <stop offset="0.45" stopColor="#c9a24f" />
          <stop offset="0.75" stopColor="#7d5e20" />
          <stop offset="1" stopColor="#3e2c0c" />
        </linearGradient>
      </defs>

      {body && (
        <g>
          {/* Under the cap: the grip, tapering to a gold nib with its slit and breather hole. */}
          <path d="M8 121.6 H22 L20.5 62 Q20 56 15 55 Q10 56 9.5 62 Z" fill="url(#pen-lacquer)" />
          <path d="M15 24 L19.6 44 Q21 52 19.4 58 H10.6 Q9 52 10.4 44 Z" fill="url(#pen-gold)" />
          <line x1="15" y1="25" x2="15" y2="47" stroke="#3a2808" strokeWidth="0.7" />
          <circle cx="15" cy="48.5" r="1.4" fill="#3a2808" />

          {/* Barrel, tapering to a gold end ring and a rounded end. */}
          <path
            d="M6 121.6 H24 L22.6 250 Q22 259 15 261 Q8 259 7.4 250 Z"
            fill="url(#pen-lacquer)"
          />
          <path d="M7.5 242 H22.5 L22.4 247 H7.6 Z" fill="url(#pen-gold)" />
          <line
            x1="10.2"
            y1="125"
            x2="10.6"
            y2="239"
            stroke="#fff"
            strokeOpacity="0.24"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
      )}

      {cap !== 'none' && (
        <motion.g
          initial={false}
          animate={cap === 'off' ? CAP_OFF : CAP_ON}
          transition={
            reduce
              ? { duration: 0 }
              : {
                  duration: UNCAP.duration,
                  times: cap === 'off' ? [0, 0.22, 0.62, 1] : [0, 0.38, 0.5, 1],
                  ease: 'easeInOut',
                }
          }
        >
          <path d="M5 17 Q5 4 15 4 Q25 4 25 17 V120 H5 Z" fill="url(#pen-lacquer)" />
          <ellipse cx="15" cy="7.5" rx="5.5" ry="3" fill="url(#pen-gold)" />
          <rect x="5" y="18" width="20" height="2.5" fill="url(#pen-gold)" />
          <rect x="5" y="103" width="20" height="13" fill="url(#pen-gold)" />
          <line
            x1="5"
            y1="106.5"
            x2="25"
            y2="106.5"
            stroke="#3a2808"
            strokeOpacity="0.7"
            strokeWidth="0.6"
          />
          <line
            x1="5"
            y1="112.5"
            x2="25"
            y2="112.5"
            stroke="#3a2808"
            strokeOpacity="0.7"
            strokeWidth="0.6"
          />

          {/* Clip, with its own little shadow on the cap. */}
          <path
            d="M14.5 22 H18.5 V88 Q18.5 95 16.5 96 Q14.5 95 14.5 88 Z"
            fill="#000"
            opacity="0.55"
          />
          <path d="M13 20 H17 V86 Q17 93 15 94 Q13 93 13 86 Z" fill="url(#pen-gold)" />
          <circle cx="15" cy="91" r="3.3" fill="url(#pen-gold)" />
          <circle cx="14" cy="90" r="1" fill="#fff6d8" opacity="0.8" />

          {/* Its open end, where it meets the barrel. */}
          <rect x="5" y="120" width="20" height="1.6" fill="#000" />

          {/* The glint running down its length. */}
          <line
            x1="9.6"
            y1="10"
            x2="9.6"
            y2="101"
            stroke="#fff"
            strokeOpacity="0.32"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </motion.g>
      )}
    </svg>
  )
}

/** Where the cigarette burns, in the ashtray's box. */
const EMBER = { x: LAYOUT.ashtray.width * 0.436, y: LAYOUT.ashtray.height * 0.675 }

/**
 * A heavy cut-glass ashtray with a burning cigarette, rendered on the desk's own wood
 * (scripts/art/ashtray.py): the picture reaches past the box, with the shadow and the light on the desk
 * around it. The cigarette's light is a picture of its own, so it can brighten and dim. It smokes while the
 * player is looking at the desk (`watched`).
 */
export function Ashtray({ watched }: { watched: boolean }) {
  const reduce = useReducedMotion()
  const picture = (name: string) => ({
    // 240 of the ashtray's units across, where its box is 140.
    inset: `${(-50 / 140) * 100}%`,
    backgroundImage: `url(${import.meta.env.BASE_URL}art/desk/${name}.webp)`,
    backgroundSize: '100% 100%',
  })
  return (
    <div aria-hidden className="pointer-events-none" style={place(LAYOUT.ashtray)}>
      <div className="absolute" style={picture('ashtray')} />
      <div
        className="absolute animate-ember motion-reduce:animate-none"
        style={picture('ashtray-ember')}
      />
      {!reduce && <Smoke from={EMBER} rising={watched} />}
    </div>
  )
}

/** The Evening Lantern, folded, under the mug. Real text. */
export function Newspaper() {
  return (
    <div
      aria-hidden
      className="overflow-hidden px-7 pt-5 text-ink"
      style={{
        ...place(LAYOUT.newspaper),
        ...paperStyle(),
        backgroundColor: '#e4dcc6',
        filter: castShadow(LAYOUT.newspaper, { height: 0.3 }),
      }}
    >
      <div className="flex items-end justify-between border-b-2 border-ink/80 pb-1 font-typed text-[11px] text-ink/70">
        <span>Ashbury · Bellmont</span>
        <span>Evening Edition</span>
        <span>15¢</span>
      </div>
      <p className="mt-1 text-center font-serif text-[44px] leading-none font-black tracking-tight italic">
        The Evening Lantern
      </p>
      <div className="mt-1 border-y border-ink/60 py-0.5 text-center font-typed text-[10px] tracking-[0.3em] text-ink/70">
        ALL THE NEWS AFTER DARK
      </div>
      {/* A standing headline until each case brings its own teaser (#t31). */}
      <p className="mt-3 font-stamp text-[28px] leading-[0.95] tracking-wide">
        RAIN, AND MORE OF IT
      </p>
      <div className="mt-3 grid grid-cols-3 gap-3 font-typed text-[9px] leading-snug text-ink/75">
        {Array.from({ length: 3 }, (_, col) => (
          <div key={col} className="space-y-1.5">
            {Array.from({ length: 9 }, (_, i) => (
              <div
                key={i}
                className="h-[3px] bg-ink/35"
                style={{ width: `${80 + ((i * 7 + col * 5) % 20)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Old coffee rings soaked into the wood: soft, uneven, darker where the coffee pooled at the edge. */
export function CoffeeRings() {
  return (
    <svg
      aria-hidden
      className="absolute"
      style={{ left: 775, top: 575, width: 150, height: 150, filter: 'blur(0.8px)' }}
      viewBox="0 0 150 150"
    >
      <defs>
        <radialGradient id="ring-stain">
          <stop offset="0.86" stopColor="#120904" stopOpacity="0" />
          <stop offset="0.95" stopColor="#120904" stopOpacity="0.32" />
          <stop offset="1" stopColor="#120904" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ring-stain-faint">
          <stop offset="0.88" stopColor="#120904" stopOpacity="0" />
          <stop offset="0.96" stopColor="#120904" stopOpacity="0.16" />
          <stop offset="1" stopColor="#120904" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="70" cy="70" r="58" fill="url(#ring-stain)" />
      <circle cx="70" cy="70" r="54" fill="#120904" fillOpacity="0.05" />
      <circle cx="90" cy="88" r="52" fill="url(#ring-stain-faint)" />
    </svg>
  )
}
