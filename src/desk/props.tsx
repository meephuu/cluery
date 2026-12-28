// Props on the desk. The pen opens the case report once a case is open (Desk.tsx). The mug fills with coffee as
// the player gets closer to an answer. Not clickable yet: the newspaper gets this week's teaser (#t31).
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect } from 'react'
import { useInvestigation } from '../investigation/investigation'
import { coffeeHeight, coffeePath, MUG, surfaceRadius } from './coffee'
import { LAYOUT, place } from './layout'
import { castShadow } from './light'
import { UNCAP } from './penMotion'
import { paperStyle } from './textures'

/** Polar point around a centre, in degrees (0 = right, 90 = down). */
function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}

/** How much a surface facing `deg` faces the lamp (top left, so 225°): 1 = straight at it, -1 = away. */
function facingLamp(deg: number): number {
  return Math.cos(((deg - 225) * Math.PI) / 180)
}

/** A chip knocked out of the enamel, showing the dark steel under it. */
function EnamelChip({ at, r, size = 1 }: { at: number; r: number; size?: number }) {
  const [x, y] = polar(95, 95, r, at)
  return (
    <path
      transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${at}) scale(${size})`}
      d="M-5 -5 q3 -3 7 -1 q4 3 2 7 q-1 4 -6 3 q-5 -2 -3 -9z"
      fill="#25272b"
      stroke="#f6efe0"
      strokeOpacity="0.35"
      strokeWidth="0.8"
    />
  )
}

/**
 * How far the rim's shadow reaches across the floor of the mug, away from the lamp. The higher the coffee
 * stands, the less of it falls on the coffee.
 */
const RIM_SHADOW = { x: 25, y: 19 }

/**
 * Coffee mug from straight above: a chipped cream enamel camp mug, straight-sided, black coffee, handle to the
 * right. The coffee shows how close the player is to an answer: a last puddle at first, up to the rim once
 * they've found it. It rises while the player is looking at the desk (`watched`), so what they did at the
 * computer shows on the way out.
 */
export function Mug({ watched }: { watched: boolean }) {
  const { closeness } = useInvestigation()
  const reduce = useReducedMotion()
  const level = useMotionValue(closeness)
  useEffect(() => {
    if (!watched || level.get() === closeness) return
    const rise = animate(
      level,
      closeness,
      reduce ? { duration: 0 } : { delay: 0.8, duration: 1.4, ease: [0.3, 0, 0.3, 1] },
    )
    return () => rise.stop()
  }, [watched, closeness, level, reduce])
  const outline = useTransform(level, coffeePath)
  const surface = useTransform(level, surfaceRadius)
  const shadowX = useTransform(level, (l) => MUG.x + RIM_SHADOW.x * (1 - 0.8 * coffeeHeight(l)))
  const shadowY = useTransform(level, (l) => MUG.y + RIM_SHADOW.y * (1 - 0.8 * coffeeHeight(l)))
  const middle = { cx: MUG.x, cy: MUG.y }

  return (
    <svg
      role="img"
      aria-label={`Coffee mug, ${Math.round(closeness * 100)}% full. It fills up as you get closer to an answer.`}
      viewBox="0 0 220 190"
      style={{ ...place(LAYOUT.mug), filter: castShadow(LAYOUT.mug, { height: 1.6 }) }}
    >
      <defs>
        {/* The lip: lit from the lamp at top left. */}
        <radialGradient id="mug-enamel" cx="32%" cy="28%" r="80%">
          <stop offset="0" stopColor="#fbf4e4" />
          <stop offset="0.55" stopColor="#e2d6bd" />
          <stop offset="1" stopColor="#a8987c" />
        </radialGradient>
        {/* The inside wall, going straight down: the side under the lamp is in shadow, the far side lit. */}
        <linearGradient id="mug-wall" x1="0.12" y1="0.18" x2="0.88" y2="0.82">
          <stop offset="0" stopColor="#5f523f" />
          <stop offset="0.45" stopColor="#a39478" />
          <stop offset="1" stopColor="#f1e7d1" />
        </linearGradient>
        <linearGradient id="mug-floor" x1="0.15" y1="0.2" x2="0.85" y2="0.8">
          <stop offset="0" stopColor="#c3b496" />
          <stop offset="1" stopColor="#dccfb4" />
        </linearGradient>
        {/* The corner where the floor meets the wall gets less light. */}
        <radialGradient id="mug-corner">
          <stop offset="0.8" stopColor="#2a1a0c" stopOpacity="0" />
          <stop offset="1" stopColor="#2a1a0c" stopOpacity="0.42" />
        </radialGradient>
        <radialGradient id="mug-coffee" gradientUnits="userSpaceOnUse" cx="122" cy="98" r="80">
          <stop offset="0" stopColor="#3f2313" />
          <stop offset="0.6" stopColor="#26140a" />
          <stop offset="1" stopColor="#160a05" />
        </radialGradient>
        <clipPath id="mug-surface">
          <motion.circle {...middle} r={surface} />
        </clipPath>
        <filter id="mug-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        {/* The handle bar is round: lit along its lamp-side edge, darker underneath. */}
        <linearGradient id="mug-handle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8f0df" />
          <stop offset="0.45" stopColor="#ddd0b5" />
          <stop offset="1" stopColor="#9a8a6e" />
        </linearGradient>
        <linearGradient id="mug-rim-light" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Handle, seen from straight above: just the top edge of the loop, a short straight bar. */}
      <rect x="166" y="86" width="44" height="18" rx="7" fill="url(#mug-handle)" />
      <rect x="172" y="88.5" width="34" height="2.5" rx="1.25" fill="#fff" opacity="0.5" />
      <path d="M204 100 q3 -1 4 1 q-1 3 -4 2z" fill="#25272b" opacity="0.8" />

      {/* The rolled lip, and inside it the wall down to the floor. */}
      <circle {...middle} r={MUG.rim} fill="url(#mug-enamel)" />
      <circle {...middle} r={MUG.inside} fill="url(#mug-wall)" />
      <circle {...middle} r={MUG.inside} fill="none" stroke="#1c1006" strokeOpacity="0.4" />
      {/* The tide mark of earlier cups on the wall. */}
      <circle {...middle} r="73.5" fill="none" stroke="#7a4d2a" strokeOpacity="0.3" />
      <circle {...middle} r={MUG.floor} fill="url(#mug-floor)" />
      <circle {...middle} r={MUG.floor} fill="url(#mug-corner)" />
      <circle {...middle} r={MUG.floor} fill="none" stroke="#3a2412" strokeOpacity="0.4" />

      {/* What the coffee left behind as it ran off: a thin brown film, and drops of it. */}
      <path
        d={coffeePath(0)}
        fill="#7a4a26"
        opacity="0.3"
        stroke="#7a4a26"
        strokeWidth="7"
        filter="url(#mug-soft)"
      />
      {DROPS.map((d) => (
        <g key={d}>
          <path
            d={d}
            fill="url(#mug-coffee)"
            stroke="#8a5530"
            strokeOpacity="0.8"
            strokeWidth="1.4"
          />
        </g>
      ))}
      <path
        d="M66 112.5 q6 -2 12 0.5"
        fill="none"
        stroke="#ffe6c0"
        strokeOpacity="0.45"
        strokeWidth="1.3"
        strokeLinecap="round"
      />

      {/* The coffee: a puddle until it covers the floor, then wall to wall. Where it is thin, at its edge, the
          light comes through it brown. */}
      <motion.path data-testid="coffee" d={outline} fill="url(#mug-coffee)" />
      <motion.path
        d={outline}
        fill="none"
        stroke="#9a6236"
        strokeOpacity="0.75"
        strokeWidth="1.8"
      />

      {/* The rim's shadow, on whatever lies at the height of the coffee. */}
      <g clipPath="url(#mug-surface)">
        <motion.circle
          cx={shadowX}
          cy={shadowY}
          r={MUG.inside + 50}
          fill="none"
          stroke="#0c0502"
          strokeOpacity="0.5"
          strokeWidth="100"
          filter="url(#mug-soft)"
        />
      </g>

      {/* The lamp caught in the coffee, and a few bubbles by the wall. */}
      <ellipse
        cx="136"
        cy="86"
        rx="17"
        ry="6.5"
        fill="#ffd9a0"
        opacity="0.2"
        transform="rotate(52 136 86)"
        filter="url(#mug-soft)"
      />
      <path
        d="M131 73 q9 7 12 19"
        fill="none"
        stroke="#ffe6c0"
        strokeOpacity="0.5"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {[
        [152, 108, 1.7],
        [154, 100, 1.1],
        [147, 115, 1.2],
      ].map(([x, y, r]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={r}
          fill="none"
          stroke="#c08a5a"
          strokeOpacity="0.6"
          strokeWidth="0.7"
        />
      ))}

      {/* A dried drip over the rim, and the light along the rim's lit edge. */}
      <path d="M163 120 q6 2 9 7 q1 4 -3 4 q-3 -3 -8 -6z" fill="#4a2814" opacity="0.75" />
      <circle {...middle} r="83" fill="none" stroke="url(#mug-rim-light)" strokeWidth="2" />

      {/* Chips from years on a precinct desk. */}
      <EnamelChip at={208} r={81} size={0.6} />
      <EnamelChip at={292} r={81.5} size={0.42} />
      <EnamelChip at={118} r={81} size={0.5} />
    </svg>
  )
}

/** The drops left on the mug's floor beside the last puddle. */
const DROPS = [
  'M59 113 C57 107 67 106 76 108.5 C85 111 94 113.5 94 117.5 C93 122 89 127 80 127 C69 128 60.5 122 59 113Z',
  'M112.5 131.5 q8 -2.5 15 -0.5 q3 3 -0.5 6 q-8 1.5 -14 0.300 q-4 -2.800 -0.5 -5.800z',
]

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

/** The cut facets around the ashtray's outer slope, each lit by how much it faces the lamp. */
const ASHTRAY_FACETS = Array.from({ length: 28 }, (_, i) => {
  const step = 360 / 28
  const a0 = i * step
  const a1 = a0 + step
  const pts = [
    polar(70, 70, 51, a0),
    polar(70, 70, 64, a0),
    polar(70, 70, 64, a1),
    polar(70, 70, 51, a1),
  ]
  const lit = facingLamp(a0 + step / 2)
  const fill =
    i % 2 === 0
      ? `rgba(255,252,240,${(0.03 + 0.16 * Math.max(0, lit)).toFixed(2)})`
      : `rgba(10,22,20,${(0.02 + 0.05 * Math.max(0, -lit)).toFixed(2)})`
  return { d: `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')} Z`, fill }
})

/** Where the three cigarette rests are cut into the rim, in degrees. */
const ASHTRAY_RESTS = [110, 230, 350]

/** A heavy cut-glass ashtray: the desk shows through it, its facets catch the lamp, a cigarette burns in a rest. */
export function Ashtray() {
  const reduce = useReducedMotion()
  const [emberX, emberY] = polar(70, 70, 21, ASHTRAY_RESTS[0])
  return (
    <div aria-hidden style={place(LAYOUT.ashtray)}>
      {/* The lamp's light bent through the glass onto the desk, on the side away from the lamp. */}
      <div
        className="absolute mix-blend-screen"
        style={{
          left: 40,
          top: 50,
          width: 130,
          height: 120,
          background:
            'radial-gradient(ellipse 50% 45% at 60% 60%, rgba(255,220,160,0.16), rgba(255,220,160,0) 70%)',
        }}
      />
      <svg
        viewBox="0 0 140 140"
        className="absolute inset-0 overflow-visible"
        style={{ filter: castShadow(LAYOUT.ashtray, { height: 0.9 }) }}
      >
        <defs>
          <radialGradient id="ashtray-glass" cx="45%" cy="45%" r="60%">
            <stop offset="0" stopColor="#d4e2dd" stopOpacity="0.1" />
            <stop offset="1" stopColor="#a9bfb8" stopOpacity="0.3" />
          </radialGradient>
          <radialGradient id="ashtray-floor" cx="58%" cy="60%" r="60%">
            <stop offset="0" stopColor="#3a3c38" stopOpacity="0.12" />
            <stop offset="1" stopColor="#141614" stopOpacity="0.32" />
          </radialGradient>
          <linearGradient id="ashtray-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="0.5" stopColor="#e8f2ee" stopOpacity="0.25" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.4" />
          </linearGradient>
          {/* The inner wall: in shadow on the lamp side, lit on the far side. */}
          <linearGradient id="ashtray-wall" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0c1210" stopOpacity="0.6" />
            <stop offset="0.6" stopColor="#9fb5ae" stopOpacity="0.25" />
            <stop offset="1" stopColor="#f2faf6" stopOpacity="0.7" />
          </linearGradient>
          <radialGradient id="ashtray-ember">
            <stop offset="0" stopColor="#ffd27a" />
            <stop offset="0.4" stopColor="#ff6a2a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ff4a10" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Body, facets and the flat top of the rim. */}
        <circle cx="70" cy="70" r="66" fill="url(#ashtray-glass)" />
        {ASHTRAY_FACETS.map((f) => (
          <path key={f.d} d={f.d} fill={f.fill} />
        ))}
        <circle cx="70" cy="70" r="65" fill="none" stroke="url(#ashtray-rim)" strokeWidth="2.6" />
        <circle cx="70" cy="70" r="66.5" fill="none" stroke="#0a0e0d" strokeOpacity="0.5" />

        {/* The rests: grooves cut through the rim. */}
        {ASHTRAY_RESTS.map((deg) => (
          <g key={deg} transform={`rotate(${deg} 70 70)`}>
            <rect
              x="116"
              y="64.5"
              width="22"
              height="11"
              rx="5.5"
              fill="#0e1312"
              fillOpacity="0.4"
            />
            <line x1="118" y1="65.5" x2="136" y2="65.5" stroke="#fff" strokeOpacity="0.35" />
          </g>
        ))}

        {/* Bowl: the wall, then the floor with a star cut into its underside. */}
        <circle cx="70" cy="70" r="49" fill="none" stroke="url(#ashtray-wall)" strokeWidth="4" />
        <circle cx="70" cy="70" r="47" fill="url(#ashtray-floor)" />
        {Array.from({ length: 8 }, (_, i) => {
          const [x, y] = polar(70, 70, 38, i * 22.5)
          const [x2, y2] = polar(70, 70, 38, i * 22.5 + 180)
          return (
            <line
              key={i}
              x1={x}
              y1={y}
              x2={x2}
              y2={y2}
              stroke="#dfeee9"
              strokeOpacity="0.1"
              strokeWidth="0.8"
            />
          )
        })}

        {/* Ash, and two stubbed-out butts. */}
        <path
          d="M48 72 q6 -12 20 -10 q14 -4 18 8 q6 10 -6 16 q-12 8 -24 2 q-12 -4 -8 -16z"
          fill="#6c6964"
          opacity="0.85"
        />
        <path d="M56 70 q8 -6 16 -2 q6 4 0 8 q-8 4 -14 0z" fill="#8f8b84" opacity="0.7" />
        {[
          { x: 78, y: 54, r: 28 },
          { x: 50, y: 84, r: -52 },
        ].map((b) => (
          <g key={b.x} transform={`translate(${b.x} ${b.y}) rotate(${b.r})`}>
            <rect x="-11" y="-3.5" width="22" height="7" rx="2" fill="#ece5d4" />
            <rect x="2" y="-3.5" width="9" height="7" rx="1.5" fill="#c3864a" />
            <path d="M-11 -3.5 q-4 1 -5 3.5 q1 3 5 3.5z" fill="#4a4743" />
            <rect x="-11" y="-3.5" width="22" height="2" fill="#fff" opacity="0.35" />
          </g>
        ))}

        {/* The lit cigarette resting in a groove, ember over the bowl. */}
        <g transform={`rotate(${ASHTRAY_RESTS[0]} 70 70)`}>
          <rect x="93" y="66" width="52" height="8" rx="2" fill="#f1ebdd" />
          <rect x="93" y="66" width="52" height="2.4" fill="#fff" opacity="0.5" />
          <rect x="128" y="66" width="18" height="8" rx="1.5" fill="#c98b4a" />
          <line x1="128" y1="66" x2="128" y2="74" stroke="#d9b98a" strokeWidth="0.8" />
          <rect x="88" y="66" width="7" height="8" rx="2" fill="#8d8880" />
          <circle cx="89" cy="70" r="11" fill="url(#ashtray-ember)" opacity="0.85" />
          <circle cx="88.5" cy="70" r="3" fill="#ff9a4a" />
          <circle cx="88" cy="69.5" r="1.2" fill="#ffe3a0" />
        </g>

        {/* Glints on the lit edge. */}
        <path
          d={`M${polar(70, 70, 61, 196).join(' ')} A61 61 0 0 1 ${polar(70, 70, 61, 248).join(' ')}`}
          fill="none"
          stroke="#fff"
          strokeOpacity="0.7"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx={polar(70, 70, 58, 222)[0]} cy={polar(70, 70, 58, 222)[1]} r="1.8" fill="#fff" />
        <circle
          cx={polar(70, 70, 50, 300)[0]}
          cy={polar(70, 70, 50, 300)[1]}
          r="1.1"
          fill="#fff"
          opacity="0.7"
        />
      </svg>
      {!reduce && (
        <div
          className="absolute h-[90px] w-[40px]"
          style={{
            left: emberX - 20,
            top: emberY - 88,
            background:
              'radial-gradient(ellipse at 50% 80%, rgba(220,220,215,0.35), transparent 70%)',
            filter: 'blur(6px)',
            animation: 'smoke-rise 6s ease-in-out infinite',
          }}
        />
      )}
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
