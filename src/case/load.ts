// Loads compiled cases from public/cases/. Today's case is the one scheduled for the player's local date.
// On a day with none, a Cold Case comes back out of the archive (a past scheduled case, the same one all
// day), so there is never a blank day. With no past cases either, the dev server falls back to the first
// draft (production builds leave drafts out). The dev server also takes ?date= and ?case= overrides.
import { useEffect, useState } from 'react'
import type { CaseBundle, Schedule, ScheduleEntry } from './types'

const base = import.meta.env.BASE_URL

/** Today's case (`daily`), one reopened from the archive (`cold`), or an unscheduled draft (dev only). */
export type CaseKind = 'daily' | 'cold' | 'draft'

export interface PickedCase {
  entry: ScheduleEntry
  kind: CaseKind
}

/** Days since 1 January 1970 for a `YYYY-MM-DD` date. */
function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

function kindOn(entry: ScheduleEntry, today: string): CaseKind {
  if (entry.date === null) return 'draft'
  return entry.date < today ? 'cold' : 'daily'
}

/**
 * The case to play on `today` (`YYYY-MM-DD`, local). `caseId` forces one entry (the dev server's
 * ?case= override); its kind still follows its date.
 */
export function pickCase(
  schedule: Schedule,
  today: string,
  caseId?: string,
): PickedCase | undefined {
  if (caseId !== undefined) {
    const forced = schedule.cases.find((c) => c.id === caseId)
    if (forced) return { entry: forced, kind: kindOn(forced, today) }
  }

  const daily = schedule.cases.find((c) => c.date === today)
  if (daily) return { entry: daily, kind: 'daily' }

  const past = schedule.cases
    .filter((c): c is ScheduleEntry & { date: string } => c.date !== null && c.date < today)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (past.length > 0) return { entry: past[dayNumber(today) % past.length], kind: 'cold' }

  const draft = schedule.cases.find((c) => c.date === null)
  return draft && { entry: draft, kind: 'draft' }
}

export interface Overrides {
  date?: string
  caseId?: string
}

/** The dev server's ?date=YYYY-MM-DD and ?case=<id> overrides, read from a query string. */
export function readOverrides(search: string): Overrides {
  const params = new URLSearchParams(search)
  const date = params.get('date')
  const caseId = params.get('case')
  return {
    ...(date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { date } : {}),
    ...(caseId ? { caseId } : {}),
  }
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
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'ready'; bundle: CaseBundle; kind: CaseKind }

/** The case on the desk today. "none" when there is no case to play (or it failed to load). */
export function useCurrentCase(): CurrentCase {
  const [state, setState] = useState<CurrentCase>({ status: 'loading' })

  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const overrides: Overrides = import.meta.env.DEV ? readOverrides(window.location.search) : {}
        const picked = pickCase(
          await getJson<Schedule>('cases/schedule.json'),
          overrides.date ?? localDate(),
          overrides.caseId,
        )
        const next: CurrentCase = picked
          ? {
              status: 'ready',
              bundle: await getJson<CaseBundle>(`cases/${picked.entry.id}.json`),
              kind: picked.kind,
            }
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
