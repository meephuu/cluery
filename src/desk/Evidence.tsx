// The case's evidence as it lies in the open case file: photos (4x6 prints with a handwritten
// caption, notes on the back) and physical items in sealed evidence bags, with the printed tag on the
// back. Photos and bags turn over with a button; text is always real text, never part of a picture.
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useState, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { caseLabel } from '../case/load'
import type { EvidenceItem } from '../case/types'
import { Fields } from './forms'
import { PAPER_GRAIN } from './textures'

/** A case's evidence item, drawn for the case file pile. `number` is its place in the list, from 1. */
export function EvidenceContent({
  item,
  number,
  caseNumber,
}: {
  item: EvidenceItem
  number: number
  caseNumber: number
}) {
  if (item.kind === 'bag')
    return <EvidenceBag item={item} number={number} caseNumber={caseNumber} />
  return <EvidencePhoto item={item} />
}

const itemNo = (n: number) => String(n).padStart(2, '0')

/** How long a photo or bag takes to turn over, in seconds. */
const TURN_S = 0.75

/** A photo's or bag's shadow on the desk: it falls further away, and softer, the higher (0 to 1) it is held. */
const shadow = (high: number) =>
  `${3 + 15 * high}px ${5 + 22 * high}px ${10 + 24 * high}px rgba(0,0,0,${0.3 - 0.06 * high})`

/** How far it is from lying flat, at `turn` degrees: 0 flat on the desk, 1 standing on its edge. */
const heightAt = (turn: number) => Math.abs(Math.sin((turn * Math.PI) / 180))

/** Whether the front faces the player at `turn` degrees. */
const isFrontUp = (turn: number) => Math.cos((turn * Math.PI) / 180) > 0

/**
 * Two faces, front and back, and a button to turn between them. It is picked up off the desk, turned over
 * in the air, always the same way round, and laid down again: its shadow slides out from under it and the
 * lamp light runs across it as it turns. With reduced motion the sides just swap. Only the face up can be
 * read by a screen reader.
 */
function TwoSided({
  front,
  back,
  turnLabel,
  gloss,
}: {
  front: ReactNode
  back: ReactNode
  /** What turning it over shows, e.g. "read the tag". */
  turnLabel: string
  /** How brightly the light catches it as it turns, 0 to 1. */
  gloss: number
}) {
  const reduce = useReducedMotion()
  const [turns, setTurns] = useState(0)
  const turned = turns % 2 === 1
  const turn = useMotionValue(0)
  const high = useTransform(turn, heightAt)
  const z = useTransform(high, [0, 1], [0, 130])
  const y = useTransform(high, [0, 1], [0, -14])
  const tilt = useTransform(high, [0, 1], [0, 7])
  const lean = useTransform(high, [0, 1], [0, -3])
  const width = useTransform(turn, (t) => Math.max(0.05, Math.abs(Math.cos((t * Math.PI) / 180))))
  const boxShadow = useTransform(high, shadow)
  const dim = useTransform(high, [0, 1], [0, 0.45])
  const glint = useTransform(high, [0, 0.25, 0.8, 1], [0, gloss, gloss * 0.6, 0])
  // The streak of light crosses each side once per half turn.
  const streak = useTransform(turn, (t) => `${100 - (((t + 90) % 180) / 180) * 100}% 0`)
  // The button is on the desk's side of things: out of the way until it lies flat again.
  const button = useTransform(high, [0, 0.3], [1, 0])

  // Which side shows, by the angle: Safari doesn't reliably hide a face turned away (backface-visibility).
  const frontShows = useTransform(turn, (t) => (isFrontUp(t) ? 'visible' : 'hidden'))
  const backShows = useTransform(turn, (t) => (isFrontUp(t) ? 'hidden' : 'visible'))

  const turnOver = () => {
    const next = turns + 1
    setTurns(next)
    if (reduce) turn.set(next * 180)
    else animate(turn, next * 180, { duration: TURN_S, ease: [0.45, 0.05, 0.25, 1] })
  }

  const face = (side: ReactNode, up: boolean, visibility: typeof frontShows, rotateY = 0) => (
    <motion.div
      className="absolute inset-0"
      style={{ visibility, rotateY }}
      aria-hidden={!up}
      inert={!up}
    >
      {side}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#120a05]"
        style={{ opacity: dim }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,transparent_42%,rgba(255,240,214,0.9)_50%,transparent_58%)] bg-size-[300%_100%]"
        style={{ opacity: glint, backgroundPosition: streak }}
      />
    </motion.div>
  )
  return (
    <div className="relative h-full w-full [perspective:1100px]">
      {reduce ? (
        <motion.div
          key={String(turned)}
          className="absolute inset-0"
          style={{ boxShadow: shadow(0) }}
          initial={{ opacity: 0.3 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          {turned ? back : front}
        </motion.div>
      ) : (
        <>
          <motion.div
            aria-hidden
            className="absolute inset-0"
            style={{ boxShadow, scaleX: width }}
          />
          <motion.div
            className="absolute inset-0 [transform-style:preserve-3d]"
            style={{ rotateY: turn, z, y, rotateX: tilt, rotateZ: lean }}
          >
            {face(front, !turned, frontShows)}
            {face(back, turned, backShows, 180)}
          </motion.div>
        </>
      )}
      <motion.button
        type="button"
        aria-label={turned ? 'Turn it back over' : `Turn it over: ${turnLabel}`}
        className="absolute right-2 bottom-2 z-10 cursor-pointer rounded-[2px] border border-ink/30 bg-[#f6f1e4]/90 px-2 py-0.5 font-typed text-[11px] text-ink/75 shadow-[1px_2px_3px_rgba(0,0,0,0.25)] outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-[#e9d36b]"
        style={{ opacity: button }}
        onClick={turnOver}
      >
        ↻ Turn over
      </motion.button>
    </div>
  )
}

/** A 4x6 print: white border, the picture, the caption in ink along the bottom. */
function EvidencePhoto({ item }: { item: EvidenceItem }) {
  const front = (
    <figure className="m-0 flex h-full flex-col bg-[#f4f1ea] px-3 pt-3 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]">
      <img
        src={`${import.meta.env.BASE_URL}${item.src ?? ''}`}
        alt={item.title}
        draggable={false}
        className="block min-h-0 w-full flex-1 bg-[#1e2020] object-cover"
      />
      <figcaption
        className="flex h-[46px] shrink-0 items-center pr-[84px] pl-1 font-hand text-[23px] leading-[0.95]"
        style={{ color: '#1f2a4d', rotate: '-1deg' }}
      >
        {item.title}
      </figcaption>
    </figure>
  )
  if (!item.body)
    return (
      <div className="h-full" style={{ boxShadow: shadow(0) }}>
        {front}
      </div>
    )
  // A line or two in ink, signed underneath.
  const back = (
    <div
      className="flex h-full flex-col justify-center px-7 pb-6 font-hand text-[29px] leading-[1.02]"
      style={{
        backgroundColor: '#ece7db',
        backgroundImage: PAPER_GRAIN,
        backgroundSize: '240px 240px',
        color: '#1f2a4d',
      }}
    >
      <div className="rotate-[-1.5deg] [&>p:last-child:not(:first-child)]:mt-3 [&>p:last-child:not(:first-child)]:text-right [&>p:last-child:not(:first-child)]:text-[25px]">
        <Markdown>{item.body}</Markdown>
      </div>
    </div>
  )
  return <TwoSided front={front} back={back} turnLabel="read the back" gloss={0.55} />
}

/** The printed strip across the top of a bag, under the zip seal. */
function BagStrip() {
  return (
    <div className="absolute inset-x-0 top-[18px] flex h-[22px] items-center justify-between bg-[#f4f1ea]/85 px-3">
      <span className="text-[9px] font-semibold tracking-[0.2em] text-stamp-red uppercase">
        Evidence
      </span>
      <span className="font-doc text-[8.5px] tracking-[0.14em] text-ink/60 uppercase">
        BBI · Sealed
      </span>
    </div>
  )
}

/** The bag itself: clear plastic, a red zip seal, light catching it. Children lie inside. */
function Bag({ children }: { children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(125deg, rgba(255,255,255,0.36) 0%, rgba(255,255,255,0.1) 28%, rgba(255,255,255,0.02) 46%, rgba(255,255,255,0.16) 62%, rgba(255,255,255,0.06) 100%), rgba(214,222,228,0.34)',
        boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.4), inset 0 0 18px rgba(255,255,255,0.12)',
      }}
    >
      {children}
      {/* The zip seal across the top. */}
      <div className="absolute inset-x-0 top-0 h-[18px] bg-stamp-red/85 shadow-[0_1px_0_rgba(255,255,255,0.35)]">
        <div className="absolute inset-x-0 top-[7px] h-[2px] bg-black/25" />
      </div>
      {/* A crease of light down one side. */}
      <div className="pointer-events-none absolute top-0 bottom-0 left-[14%] w-[10px] bg-white/10 blur-[2px]" />
    </div>
  )
}

/** Drawn in place of the item while it has no picture: a plain shape under a pencilled outline. */
function ItemPlaceholder() {
  return (
    <svg viewBox="0 0 120 90" aria-hidden className="h-[55%] w-[70%]">
      <rect x="10" y="10" width="100" height="70" rx="8" fill="#8b847a" />
      <rect
        x="4"
        y="4"
        width="112"
        height="82"
        rx="11"
        fill="none"
        stroke="#f4f1ea"
        strokeOpacity="0.5"
        strokeDasharray="5 5"
      />
    </svg>
  )
}

/** An item in a sealed evidence bag. Turned over: the printed tag and the officer's note. */
function EvidenceBag({
  item,
  number,
  caseNumber,
}: {
  item: EvidenceItem
  number: number
  caseNumber: number
}) {
  const tag = item.tag
  const picture = item.src ? (
    <img
      src={`${import.meta.env.BASE_URL}${item.src}`}
      alt={item.title}
      draggable={false}
      className="block max-h-[62%] max-w-[78%] object-contain"
      style={{ rotate: '-8deg', filter: 'drop-shadow(3px 6px 5px rgba(0,0,0,0.45))' }}
    />
  ) : (
    <ItemPlaceholder />
  )
  const front = (
    <Bag>
      <div
        role="img"
        aria-label={item.src ? undefined : `${item.title} (no picture yet)`}
        className="absolute inset-x-0 top-[40px] bottom-0 flex items-center justify-center"
      >
        {picture}
      </div>
      <BagStrip />
    </Bag>
  )
  const back = (
    <Bag>
      {/* The item, seen faintly through the plastic from behind. */}
      {item.src && (
        <div className="absolute inset-x-0 top-[40px] bottom-0 flex items-center justify-center opacity-20">
          <img
            src={`${import.meta.env.BASE_URL}${item.src}`}
            alt=""
            draggable={false}
            className="block max-h-[62%] max-w-[78%] object-contain"
            style={{ rotate: '8deg', scale: '-1 1' }}
          />
        </div>
      )}
      <div
        className="absolute inset-x-5 top-[74px] rotate-[1deg] px-4 pt-3 pb-3.5 font-doc text-ink shadow-[1px_2px_4px_rgba(0,0,0,0.25)]"
        style={{
          backgroundColor: '#f4f1ea',
          backgroundImage: PAPER_GRAIN,
          backgroundSize: '240px 240px',
        }}
      >
        <p className="flex items-baseline justify-between border-b-2 border-stamp-red/70 pb-1 text-[10px] tracking-[0.1em] text-ink/60 uppercase">
          <span className="font-semibold tracking-[0.2em] text-stamp-red">Evidence</span>
          <span>
            {caseLabel(caseNumber)} · {itemNo(number)}
          </span>
        </p>
        <p className="mt-2 text-[14px] leading-tight font-semibold">{item.title}</p>
        <Fields
          className="mt-2 grid-cols-[52px_1fr]! [&_dd]:font-typed [&_dd]:text-[12px] [&_dd]:leading-snug"
          gap="gap-y-1"
          rows={[
            ['Found', tag?.found ?? ''],
            ['When', tag?.foundAt ?? ''],
          ]}
        />
        <div className="mt-3 font-hand text-[23px] leading-none text-[#1f2a4d]">
          <Markdown>{item.body ?? ''}</Markdown>
          <p className="mt-2 text-right text-[21px]">{tag?.baggedBy}</p>
        </div>
      </div>
    </Bag>
  )
  return <TwoSided front={front} back={back} turnLabel="read the tag" gloss={0.9} />
}
