// The case's evidence as it lies in the open case file: papers, photos (4x6 prints with a handwritten
// caption, notes on the back) and physical items in sealed evidence bags, with the printed tag on the
// back. Photos and bags turn over with a button; text is always real text, never part of a picture.
import { motion, useReducedMotion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { caseLabel } from '../case/load'
import type { EvidenceItem } from '../case/types'
import { Fields, Label } from './forms'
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
  if (item.kind === 'image') return <EvidencePhoto item={item} />
  return <EvidencePaper item={item} number={number} caseNumber={caseNumber} />
}

const itemNo = (n: number) => String(n).padStart(2, '0')

/** A typed enclosure: the incident report, a statement, a clipping. */
function EvidencePaper({
  item,
  number,
  caseNumber,
}: {
  item: EvidenceItem
  number: number
  caseNumber: number
}) {
  return (
    <article className="px-7 py-6 font-typed text-[13px] leading-[1.55] text-ink">
      <div className="flex items-baseline justify-between border-b border-ink/30 pb-1.5">
        <Label>Enclosure {itemNo(number)}</Label>
        <span className="text-[11px] text-ink/60">{caseLabel(caseNumber)}</span>
      </div>
      <h3 className="mt-3 mb-2 text-[16px] leading-snug font-bold">{item.title}</h3>
      <div className="space-y-2.5 [&_li]:ml-4 [&_li]:list-disc [&_strong]:font-bold">
        <Markdown>{item.body ?? ''}</Markdown>
      </div>
    </article>
  )
}

/**
 * Two faces, front and back, and a button to turn between them. The turn is a flip in 3D, or a quick
 * swap with reduced motion. Only the face up can be read by a screen reader.
 */
function TwoSided({
  front,
  back,
  turnLabel,
  className = '',
}: {
  front: ReactNode
  back: ReactNode
  /** What turning it over shows, e.g. "read the tag". */
  turnLabel: string
  className?: string
}) {
  const reduce = useReducedMotion()
  const [turned, setTurned] = useState(false)
  const face = 'absolute inset-0 [backface-visibility:hidden]'
  return (
    <div className={`relative h-full w-full [perspective:1400px] ${className}`}>
      {reduce ? (
        <motion.div
          key={String(turned)}
          className="absolute inset-0"
          initial={{ opacity: 0.3 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          {turned ? back : front}
        </motion.div>
      ) : (
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          initial={false}
          animate={{ rotateY: turned ? 180 : 0 }}
          transition={{ duration: 0.5, ease: [0.3, 0.1, 0.2, 1] }}
        >
          <div className={face} aria-hidden={turned} inert={turned}>
            {front}
          </div>
          <div
            className={face}
            style={{ transform: 'rotateY(180deg)' }}
            aria-hidden={!turned}
            inert={!turned}
          >
            {back}
          </div>
        </motion.div>
      )}
      <button
        type="button"
        aria-label={turned ? 'Turn it back over' : `Turn it over: ${turnLabel}`}
        className="absolute right-2 bottom-2 z-10 cursor-pointer rounded-[2px] border border-ink/30 bg-[#f6f1e4]/90 px-2 py-0.5 font-typed text-[11px] text-ink/75 shadow-[1px_2px_3px_rgba(0,0,0,0.25)] outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-[#e9d36b]"
        onClick={() => setTurned((t) => !t)}
      >
        ↻ Turn over
      </button>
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
  if (!item.body) return front
  const back = (
    <div
      className="h-full px-5 py-4 font-hand text-[22px] leading-[1.15]"
      style={{
        backgroundColor: '#ece7db',
        backgroundImage: PAPER_GRAIN,
        backgroundSize: '240px 240px',
        color: '#1f2a4d',
      }}
    >
      <div className="space-y-1.5">
        <Markdown>{item.body}</Markdown>
      </div>
    </div>
  )
  return <TwoSided front={front} back={back} turnLabel="read the back" />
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
      className="absolute inset-0 overflow-hidden rounded-[6px]"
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
        className="absolute inset-x-3 top-[28px] bottom-3 overflow-y-auto px-4 py-3 font-doc text-[11.5px] leading-[1.45] text-ink shadow-[1px_2px_4px_rgba(0,0,0,0.25)]"
        style={{
          backgroundColor: '#f4f1ea',
          backgroundImage: PAPER_GRAIN,
          backgroundSize: '240px 240px',
        }}
      >
        <div className="flex items-baseline justify-between border-b-2 border-stamp-red/70 pb-1">
          <span className="text-[10px] font-semibold tracking-[0.2em] text-stamp-red uppercase">
            Evidence tag
          </span>
          <span className="text-[10px] tracking-[0.1em] text-ink/60 uppercase">Do not open</span>
        </div>
        <Fields
          className="mt-2 grid-cols-[76px_1fr]! [&_dd]:font-typed [&_dd]:text-[11.5px] [&_dd]:leading-snug"
          gap="gap-y-1"
          rows={[
            ['Case no.', caseLabel(caseNumber)],
            ['Item no.', itemNo(number)],
            ['Item', item.title],
            ['Found', tag?.found ?? ''],
            ['Date / time', tag?.foundAt ?? ''],
            ['Bagged by', tag?.baggedBy ?? ''],
          ]}
        />
        <Label className="mt-2.5 block">Officer’s note</Label>
        <div className="mt-0.5 space-y-1.5 pb-6 font-typed text-[12px] leading-snug">
          <Markdown>{item.body ?? ''}</Markdown>
        </div>
      </div>
    </Bag>
  )
  return <TwoSided front={front} back={back} turnLabel="read the tag" />
}
