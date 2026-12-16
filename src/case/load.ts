// Loads compiled cases from public/cases/. Picking today's case properly (by local date, with a Cold Case
// fallback) is roadmap #t15; for now the desk takes the latest scheduled case up to today, else the first
// draft (the dev server lists drafts; production builds leave them out).
import { useEffect, useState } from 'react'
import type { CaseBundle, Schedule, ScheduleEntry } from './types'

const base = import.meta.env.BASE_URL

export function pickCase(schedule: Schedule, today: string): ScheduleEntry | undefined {
  const due = schedule.cases.filter((c) => c.date !== null && c.date <= today)
  return due.at(-1) ?? schedule.cases.find((c) => c.date === null)
}

export function localDate(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${base}${path}`)
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return (await response.json()) as T
}

export type CurrentCase =
  { status: 'loading' } | { status: 'none' } | { status: 'ready'; bundle: CaseBundle }

/** The case on the desk today. "none" when there is no case to play (or it failed to load). */
export function useCurrentCase(): CurrentCase {
  const [state, setState] = useState<CurrentCase>({ status: 'loading' })

  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const entry = pickCase(await getJson<Schedule>('cases/schedule.json'), localDate())
        const next: CurrentCase = entry
          ? { status: 'ready', bundle: await getJson<CaseBundle>(`cases/${entry.id}.json`) }
          : { status: 'none' }
        if (live) setState(next)
      } catch {
        if (live) setState({ status: 'none' })
      }
    })()
    return () => {
      live = false
    }
  }, [])

  return state
}

/** "Case #001". */
export function caseLabel(number: number): string {
  return `Case #${String(number).padStart(3, '0')}`
}
