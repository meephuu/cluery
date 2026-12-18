// Loads compiled cases from public/cases/. Today's case is the one scheduled for the player's local date.
// On a day with none, a Cold Case comes back out of the archive (a past scheduled case, the same one all
// day), so there is never a blank day. With no past cases either, the dev server falls back to the first
// draft (production builds leave drafts out). The dev server also takes ?date= and ?case= overrides, and
// remembers the case chosen in its case picker (src/dev/DevCasePicker.tsx).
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

/** The dev server's case picker keeps its choice here; ?case= in the address still wins over it. */
export const DEV_CASE_KEY = 'cluery:dev-case'

/** The case chosen in the dev case picker, if any. */
export function devCaseChoice(): string | undefined {
  try {
    return window.localStorage.getItem(DEV_CASE_KEY) ?? undefined
  } catch {
    return undefined
  }
}

/** Dev only: play `caseId` from now on (undefined: back to picking by date), starting afresh. */
export function chooseDevCase(caseId: string | undefined): void {
  try {
    if (caseId === undefined) window.localStorage.removeItem(DEV_CASE_KEY)
    else window.localStorage.setItem(DEV_CASE_KEY, caseId)
  } catch {
    // No storage (private mode): ?case= below still carries the choice.
  }
  const url = new URL(window.location.href)
  if (caseId === undefined) url.searchParams.delete('case')
  else url.searchParams.set('case', caseId)
  window.location.assign(url)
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
        const fromUrl: Overrides = import.meta.env.DEV ? readOverrides(window.location.search) : {}
        const overrides: Overrides = import.meta.env.DEV
          ? { ...fromUrl, caseId: fromUrl.caseId ?? devCaseChoice() }
          : {}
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
