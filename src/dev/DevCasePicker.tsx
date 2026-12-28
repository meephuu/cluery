// Development only (App leaves it out of production builds): a small panel in the bottom right corner to
// pick which case is on the desk, drafts included, instead of the one scheduled for this week.
import { useEffect, useState } from 'react'
import { caseLabel, chooseDevCase, devCaseChoice, readOverrides } from '../case/load'
import type { Schedule, ScheduleEntry } from '../case/types'

export function DevCasePicker() {
  const [open, setOpen] = useState(false)
  const [cases, setCases] = useState<ScheduleEntry[] | 'failed'>()
  const chosen = readOverrides(window.location.search).caseId ?? devCaseChoice()

  useEffect(() => {
    let live = true
    fetch(`${import.meta.env.BASE_URL}cases/schedule.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Schedule>) : Promise.reject(new Error())))
      .then((s) => live && setCases(s.cases))
      .catch(() => live && setCases('failed'))
    return () => {
      live = false
    }
  }, [])

  const current = Array.isArray(cases) ? cases.find((c) => c.id === chosen) : undefined
  const row =
    'flex w-full items-baseline gap-2 rounded px-2 py-1 text-left hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none'

  return (
    // Raised clear of the computer's taskbar clock; the list opens upward.
    <div className="fixed right-2 bottom-16 z-[1000] flex flex-col-reverse items-end font-mono text-[11px] text-[#e8edf2]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex max-w-64 items-center gap-2 rounded border border-white/15 bg-black/70 px-2 py-1 backdrop-blur-sm hover:bg-black/85"
      >
        <span className="rounded bg-amber-400/90 px-1 font-bold text-black">DEV</span>
        <span className="truncate">
          {current ? `${caseLabel(current.number)} ${current.title}` : 'Case by date'}
        </span>
        <span aria-hidden>{open ? '▾' : '▴'}</span>
      </button>
      {open && (
        <div className="mb-1 w-64 rounded border border-white/15 bg-black/85 p-1 backdrop-blur-sm">
          <button type="button" className={row} onClick={() => chooseDevCase(undefined)}>
            <span className="w-3">{chosen === undefined ? '●' : ''}</span>
            <span>By date (as players get it)</span>
          </button>
          {cases === undefined && <p className="px-2 py-1 text-white/50">Loading…</p>}
          {cases === 'failed' && <p className="px-2 py-1 text-red-300">No schedule.json</p>}
          {Array.isArray(cases) &&
            cases.map((c) => (
              <button key={c.id} type="button" className={row} onClick={() => chooseDevCase(c.id)}>
                <span className="w-3">{c.id === chosen ? '●' : ''}</span>
                <span className="min-w-0 flex-1 truncate">
                  {caseLabel(c.number)} {c.title}
                </span>
                <span className="text-white/45">{c.date ?? 'draft'}</span>
              </button>
            ))}
          <p className="px-2 pt-1 text-[10px] text-white/40">Choosing reloads the page.</p>
        </div>
      )}
    </div>
  )
}
