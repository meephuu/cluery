import { useEffect, useState, type ReactNode } from 'react'
import { BbiSeal } from '../desk/BbiSeal'
import { paperStyle } from '../desk/textures'
import { usePlayerStore } from '../state/player'

/** Phones, held either way: the desk's papers would be too small to read. Tablets are big enough. */
const isSmall = () => window.innerWidth < 700 || window.innerHeight < 480

/**
 * On a phone, says the game is best on a bigger screen before showing it (`children`). The player can play
 * anyway, and isn't asked again. Only asked before the game starts: later, a window made small or an on-screen
 * keyboard doesn't interrupt it.
 */
export function BiggerScreen({ children }: { children: ReactNode }) {
  const [started, setStarted] = useState(
    () => usePlayerStore.getState().smallScreenOk || !isSmall(),
  )
  useEffect(() => {
    if (started) return
    const check = () => {
      if (!isSmall()) setStarted(true)
    }
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [started])

  if (started) return children
  return (
    <main className="h-full overflow-y-auto bg-[radial-gradient(circle_at_30%_10%,#4a2f1c,#1a100a_75%)]">
      <div className="grid min-h-full place-items-center p-5">
        <div
          className="w-full max-w-[420px] rotate-[-0.6deg] px-6 py-6 font-doc text-ink shadow-[10px_16px_30px_rgba(6,3,1,0.6)]"
          style={paperStyle()}
        >
          <div className="flex items-center gap-3 border-b-[3px] border-double border-ink/60 pb-3">
            <BbiSeal size={44} className="shrink-0 text-ink/75" />
            <p className="m-0 font-typewriter text-[24px] leading-none">Cluery</p>
          </div>
          <h1 className="m-0 mt-4 text-[22px] leading-tight font-semibold">
            Best on a bigger screen
          </h1>
          <p className="m-0 mt-2 text-[16px] leading-normal">
            Cluery is a SQL detective game. You read case papers and type queries, and both are hard
            on a phone. Open it on a computer or a tablet.
          </p>
          <button
            type="button"
            className="mt-5 h-12 w-full cursor-pointer rounded-[3px] border-[1.5px] border-ink/50 bg-transparent font-typewriter text-[17px] text-ink hover:border-ink"
            onClick={() => {
              usePlayerStore.setState({ smallScreenOk: true })
              setStarted(true)
            }}
          >
            Play anyway
          </button>
          <p className="m-0 mt-3 text-center text-[14px] text-ink/70">
            It’s easier with your phone turned sideways.
          </p>
        </div>
      </div>
    </main>
  )
}
