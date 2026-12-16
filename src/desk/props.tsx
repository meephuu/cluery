// Decorative props on the desk. Not clickable yet: the mug becomes the hint system (#t28), the pen opens
// the case report (#t21) and the newspaper gets today's teaser (#t31).
import { useReducedMotion } from 'motion/react'
import { LAYOUT, place } from './layout'
import { castShadow } from './light'
import { paperStyle } from './textures'

/** Coffee mug from above: cream enamel, dark coffee, a handle to the right. */
export function Mug() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 220 190"
      style={{ ...place(LAYOUT.mug), filter: castShadow(LAYOUT.mug, { height: 1.6 }) }}
    >
      <defs>
        <radialGradient id="mug-rim" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#f3ead8" />
          <stop offset="1" stopColor="#bfb19a" />
        </radialGradient>
        <radialGradient id="coffee" cx="42%" cy="40%" r="65%">
          <stop offset="0" stopColor="#5a3420" />
          <stop offset="0.7" stopColor="#2e180c" />
          <stop offset="1" stopColor="#1c0e06" />
        </radialGradient>
      </defs>
      {/* Handle */}
      <path
        d="M160 70 q52 8 50 30 q-2 22 -50 28"
        fill="none"
        stroke="#cfc3ad"
        strokeWidth="18"
        strokeLinecap="round"
      />
      <path
        d="M160 70 q52 8 50 30 q-2 22 -50 28"
        fill="none"
        stroke="#e8dfcc"
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Rim and coffee */}
      <circle cx="95" cy="95" r="84" fill="url(#mug-rim)" />
      <circle cx="95" cy="95" r="70" fill="url(#coffee)" />
      {/* Crema ring and a highlight */}
      <circle
        cx="95"
        cy="95"
        r="66"
        fill="none"
        stroke="#7a4a2a"
        strokeOpacity="0.5"
        strokeWidth="3"
      />
      <ellipse
        cx="72"
        cy="70"
        rx="22"
        ry="10"
        fill="#fff"
        opacity="0.14"
        transform="rotate(-30 72 70)"
      />
    </svg>
  )
}

/** A black fountain pen with a gold band. */
export function Pen() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 30 270"
      style={{ ...place(LAYOUT.pen), filter: castShadow(LAYOUT.pen, { height: 0.6 }) }}
    >
      <defs>
        <linearGradient id="pen-body" x1="0" x2="1">
          <stop offset="0" stopColor="#0d0d0f" />
          <stop offset="0.45" stopColor="#3a3a40" />
          <stop offset="1" stopColor="#0d0d0f" />
        </linearGradient>
        <linearGradient id="pen-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#7a5a20" />
          <stop offset="0.5" stopColor="#e8c977" />
          <stop offset="1" stopColor="#7a5a20" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="22" height="120" rx="10" fill="url(#pen-body)" />
      <rect x="22" y="14" width="4" height="70" rx="2" fill="url(#pen-gold)" />
      <rect x="4" y="120" width="22" height="12" fill="url(#pen-gold)" />
      <path d="M5 132 h20 l-2 90 q-8 10 -16 0 z" fill="url(#pen-body)" />
      <path d="M8 222 h14 l-7 44 z" fill="url(#pen-gold)" />
      <line x1="15" y1="232" x2="15" y2="262" stroke="#3a2a10" strokeWidth="1" />
    </svg>
  )
}

/** A heavy glass ashtray with a cigarette resting on the rim and a thread of smoke. */
export function Ashtray() {
  const reduce = useReducedMotion()
  return (
    <div aria-hidden style={place(LAYOUT.ashtray)}>
      <svg
        viewBox="0 0 140 140"
        className="absolute inset-0"
        style={{ filter: castShadow(LAYOUT.ashtray, { height: 1.1 }) }}
      >
        <defs>
          <radialGradient id="glass" cx="38%" cy="32%" r="75%">
            <stop offset="0" stopColor="#9fb3b0" stopOpacity="0.75" />
            <stop offset="1" stopColor="#3d4a48" stopOpacity="0.85" />
          </radialGradient>
        </defs>
        <circle cx="70" cy="70" r="64" fill="url(#glass)" />
        <circle cx="70" cy="70" r="46" fill="#2a2a28" />
        <circle
          cx="70"
          cy="70"
          r="46"
          fill="none"
          stroke="#c9d6d3"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        {/* Ash */}
        <ellipse cx="62" cy="78" rx="18" ry="11" fill="#7d7a74" opacity="0.8" />
        <ellipse cx="78" cy="64" rx="10" ry="6" fill="#9a968e" opacity="0.6" />
        {/* Cigarette on the rim */}
        <g transform="rotate(-35 70 70)">
          <rect x="70" y="64" width="62" height="10" rx="2" fill="#efe9dc" />
          <rect x="114" y="64" width="18" height="10" rx="2" fill="#c98b4a" />
          <rect x="62" y="64" width="9" height="10" rx="2" fill="#6a6660" />
          <circle cx="63" cy="69" r="3" fill="#ff7a3c" opacity="0.85" />
        </g>
      </svg>
      {!reduce && (
        <div
          className="absolute h-[90px] w-[40px]"
          style={{
            left: 30,
            top: -40,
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

/** Old coffee rings soaked into the wood. */
export function CoffeeRings() {
  return (
    <svg
      aria-hidden
      className="absolute"
      style={{ left: 760, top: 40, width: 150, height: 150 }}
      viewBox="0 0 150 150"
    >
      <circle
        cx="75"
        cy="75"
        r="56"
        fill="none"
        stroke="#120904"
        strokeOpacity="0.45"
        strokeWidth="5"
        strokeDasharray="250 18 60 24"
      />
      <circle
        cx="88"
        cy="88"
        r="52"
        fill="none"
        stroke="#120904"
        strokeOpacity="0.25"
        strokeWidth="3"
        strokeDasharray="120 30 90 60"
      />
    </svg>
  )
}
