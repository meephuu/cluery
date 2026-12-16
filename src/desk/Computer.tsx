import { useReducedMotion } from 'motion/react'
import { caseLabel, type CurrentCase } from '../case/load'
import { BbiSeal } from './BbiSeal'
import { DeskObject } from './DeskObject'
import { COMPUTER_BOX, LAYOUT, type Box } from './layout'

const ACCENT_KEYS = new Set([0, 13, 41, 55])

/**
 * The agent's computer: a chunky dark-metal keyboard base (after mood/06) with an emitter strip that
 * projects the screen as a hologram, floating above it.
 */
export function Computer({
  current,
  onOpen,
  screenOff = false,
}: {
  current: CurrentCase
  onOpen: () => void
  /** Hide the desk hologram while the full-size one is showing in its place. */
  screenOff?: boolean
}) {
  const base = LAYOUT.computerBase
  const holo = LAYOUT.hologram
  const local = (b: Box): React.CSSProperties => ({
    position: 'absolute',
    left: b.x - COMPUTER_BOX.x,
    top: b.y - COMPUTER_BOX.y,
    width: b.width,
    height: b.height,
  })

  return (
    <DeskObject
      box={COMPUTER_BOX}
      label="Use the computer"
      tag="Computer"
      tagAt={{ x: COMPUTER_BOX.width - 70, y: COMPUTER_BOX.height - 18 }}
      onActivate={onOpen}
      shadow={{
        rest: 'drop-shadow(12px 16px 12px rgba(8,4,2,0.6))',
        lifted: 'drop-shadow(22px 30px 22px rgba(8,4,2,0.5))',
      }}
    >
      {/* Light cone from the emitter up to the panel. */}
      <div
        aria-hidden
        style={{
          ...local({
            x: holo.x + 40,
            y: holo.y + holo.height - 6,
            width: holo.width - 80,
            height: base.y - holo.y - holo.height + 14,
          }),
          background: 'linear-gradient(to top, rgba(143,227,214,0.28), rgba(143,227,214,0.04))',
          clipPath: 'polygon(14% 100%, 86% 100%, 100% 0, 0 0)',
          filter: 'blur(2px)',
        }}
      />
      <div style={{ ...local(holo), opacity: screenOff ? 0 : 1, transition: 'opacity 0.2s' }}>
        <Hologram current={current} compact />
      </div>
      <div style={local(base)}>
        <KeyboardBase />
      </div>
    </DeskObject>
  )
}

/** The dark metal base: emitter strip, status lights and a mechanical keyboard. */
function KeyboardBase() {
  return (
    <div
      className="absolute inset-0 rounded-[18px]"
      style={{
        background: 'linear-gradient(170deg, #2c3136 0%, #191c20 45%, #0e1012 100%)',
        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.08), inset 0 -6px 12px rgba(0,0,0,0.6)',
      }}
    >
      {/* Emitter strip */}
      <div
        className="absolute top-[10px] left-[70px] h-[7px] w-[440px] rounded-full"
        style={{
          background: 'linear-gradient(90deg, transparent, #8fe3d6, transparent)',
          boxShadow: '0 0 14px rgba(143,227,214,0.6)',
        }}
      />
      {/* Status lights */}
      <div className="absolute top-[28px] right-[26px] flex gap-[7px]">
        <span className="h-[7px] w-[7px] rounded-full bg-[#8fe3d6] shadow-[0_0_6px_#8fe3d6]" />
        <span className="h-[7px] w-[7px] rounded-full bg-[#f2c27b] shadow-[0_0_6px_#f2c27b]" />
        <span className="h-[7px] w-[7px] rounded-full bg-[#3a3f44]" />
      </div>
      <p className="absolute top-[24px] left-[26px] font-mono text-[9px] tracking-[0.3em] text-[#8fe3d6]/70">
        BBI · FIELD UNIT
      </p>
      {/* Keys */}
      <div className="absolute inset-x-[22px] top-[44px] bottom-[16px] grid grid-cols-14 grid-rows-4 gap-[5px]">
        {Array.from({ length: 56 }, (_, i) => (
          <span
            key={i}
            className="rounded-[4px]"
            style={{
              background: ACCENT_KEYS.has(i)
                ? 'linear-gradient(180deg, #4b8c84, #2c5f58)'
                : 'linear-gradient(180deg, #3a3f45, #23272b)',
              boxShadow: '0 2px 0 #0a0b0c, inset 0 1px 0 rgba(255,255,255,0.1)',
            }}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * The hologram: a translucent panel of light with the agent's start screen. `compact` is the tiny live
 * version seen from the desk; the full version fills the view after the camera dives in.
 */
export function Hologram({
  current,
  compact = false,
}: {
  current: CurrentCase
  compact?: boolean
}) {
  const reduce = useReducedMotion()
  const bundle = current.status === 'ready' ? current.bundle : undefined
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-[10px] font-ui text-[#dff7f2]"
      style={{
        // Up close the panel gets a darker, blurred backing so text reads clearly over the desk.
        background: compact
          ? 'linear-gradient(160deg, rgba(143,227,214,0.16), rgba(143,227,214,0.05) 55%, rgba(180,168,245,0.08))'
          : 'linear-gradient(160deg, rgba(14,38,38,0.86), rgba(8,22,24,0.82) 55%, rgba(22,20,40,0.84))',
        border: '1px solid rgba(143,227,214,0.38)',
        boxShadow: '0 0 28px rgba(143,227,214,0.18), inset 0 0 40px rgba(143,227,214,0.08)',
        backdropFilter: compact ? 'blur(1.5px)' : 'blur(8px)',
        animation: reduce ? undefined : 'holo-flicker 7s steps(1) infinite',
      }}
    >
      {/* Scanlines */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'repeating-linear-gradient(0deg, rgba(223,247,242,0.05) 0 1px, transparent 1px 4px)',
        }}
      />
      <div className={`relative flex h-full flex-col ${compact ? 'p-5' : 'p-12'}`}>
        <header className="flex items-center gap-4">
          <BbiSeal size={compact ? 46 : 96} className="text-[#8fe3d6]" />
          <div>
            <p
              className={`font-mono tracking-[0.3em] text-[#8fe3d6] ${compact ? 'text-[10px]' : 'text-[15px]'}`}
            >
              BELLMONT BUREAU OF INVESTIGATION
            </p>
            <p className={`font-semibold ${compact ? 'text-[20px]' : 'text-[40px]'}`}>
              Good evening, Agent.
            </p>
          </div>
          <p
            className={`ml-auto font-mono text-[#f2c27b] ${compact ? 'text-[11px]' : 'text-[16px]'}`}
          >
            ASHBURY OFFICE
          </p>
        </header>

        <div className={`grid grid-cols-3 ${compact ? 'mt-5 gap-3' : 'mt-14 gap-8'}`}>
          <AppTile
            compact={compact}
            color="#f2c27b"
            name="Records Request"
            note="Ask organisations for their tables"
          />
          <AppTile
            compact={compact}
            color="#8fe3d6"
            name="Query Terminal"
            note="Question the data in SQL"
          />
          <AppTile
            compact={compact}
            color="#b4a8f5"
            name="Schema Viewer"
            note="What each table holds"
          />
        </div>

        <div
          className={`mt-auto flex items-center gap-3 font-mono ${compact ? 'text-[11px]' : 'text-[17px]'}`}
        >
          <span
            className="h-2 w-2 rounded-full bg-[#f29a8a] shadow-[0_0_6px_#f29a8a]"
            style={{ animation: reduce ? undefined : 'blink 1.4s steps(1) infinite' }}
          />
          <span className="text-[#f29a8a]">
            {bundle ? `1 new case · ${caseLabel(bundle.number)} · ${bundle.title}` : 'No new cases'}
          </span>
          <span className="ml-auto text-[#dff7f2]/50">&gt; _</span>
        </div>
      </div>
    </div>
  )
}

function AppTile({
  name,
  note,
  color,
  compact,
}: {
  name: string
  note: string
  color: string
  compact: boolean
}) {
  return (
    <div
      className={`rounded-[8px] ${compact ? 'p-3' : 'p-7'}`}
      style={{ border: `1px solid ${color}55`, background: `${color}14` }}
    >
      <span
        className="block h-[3px] w-10 rounded-full"
        style={{ background: color, boxShadow: `0 0 8px ${color}` }}
      />
      <p
        className={`mt-2 font-semibold ${compact ? 'text-[13px]' : 'text-[24px]'}`}
        style={{ color }}
      >
        {name}
      </p>
      {!compact && <p className="mt-2 text-[16px] text-[#dff7f2]/70">{note}</p>}
      {!compact && (
        <p className="mt-5 font-mono text-[13px] tracking-[0.2em] text-[#dff7f2]/40">
          COMING ONLINE SOON
        </p>
      )}
    </div>
  )
}
