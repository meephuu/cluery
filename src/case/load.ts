// Loads compiled cases from public/cases/. A new case comes out each week, Monday to Sunday, by the
// player's local date. In a week with none, a Cold Case comes back out of the archive (a past case, the
// same one all week), so there is never a blank week. With no past cases either, the dev server falls
// back to the first draft (production builds leave drafts out). The dev server also takes ?date= and ?case= overrides, and
// remembers the case chosen in its case picker (src/dev/DevCasePicker.tsx).
import { useEffect, useState } from 'react'
import { decodeSolution } from '../lib/solution'
import { usePlayerStore } from '../state/player'
import type { CaseBundle, CaseSolution, Schedule, ScheduleEntry } from './types'

const base = import.meta.env.BASE_URL

/**
 * This week's case (`weekly`), a past one back on the desk in a week with no new case (`cold`), one the player
 * took out of the archive (`archive`), or an unscheduled draft (dev only).
 */
export type CaseKind = 'weekly' | 'cold' | 'archive' | 'draft'

/** The cases the game came out with: they are in the archive from the first day, whatever their week. */
export const LAUNCH_CASES = 8

export interface PickedCase {
  entry: ScheduleEntry
  kind: CaseKind
}

/** Days since 1 January 1970 for a `YYYY-MM-DD` date. */
function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** Which Monday-to-Sunday week a `YYYY-MM-DD` date falls in (1 January 1970 was a Thursday). */
function weekNumber(date: string): number {
  return Math.floor((dayNumber(date) + 3) / 7)
}

function kindOn(entry: ScheduleEntry, today: string): CaseKind {
  if (entry.date === null) return 'draft'
  return weekNumber(entry.date) < weekNumber(today) ? 'cold' : 'weekly'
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

  const week = weekNumber(today)
  const scheduled = schedule.cases
    .filter((c): c is ScheduleEntry & { date: string } => c.date !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
  const weekly = scheduled.find((c) => weekNumber(c.date) === week)
  if (weekly) return { entry: weekly, kind: 'weekly' }

  // Cold Cases come back oldest first, starting the week after the newest past case.
  const past = scheduled.filter((c) => weekNumber(c.date) < week)
  const newest = past.at(-1)
  if (newest) {
    const weeksSince = week - weekNumber(newest.date)
    return { entry: past[(weeksSince - 1) % past.length], kind: 'cold' }
  }

  const draft = schedule.cases.find((c) => c.date === null)
  return draft && { entry: draft, kind: 'draft' }
}

/**
 * The cases in the archive box, front to back: this week's first, then by number. A case goes in when its week
 * begins; the launch cases are in from the start.
 */
export function archiveCases(schedule: Schedule, today: string): ScheduleEntry[] {
  const thisWeek = pickCase(schedule, today)?.entry.id
  const week = weekNumber(today)
  return schedule.cases
    .filter((c) => c.date !== null && (c.number <= LAUNCH_CASES || weekNumber(c.date) <= week))
    .sort((a, b) => Number(b.id === thisWeek) - Number(a.id === thisWeek) || a.number - b.number)
}

/** A case taken out of the archive box, if it is in there. This week's case is simply that. */
export function fromArchive(
  schedule: Schedule,
  today: string,
  caseId: string,
): PickedCase | undefined {
  const weekly = pickCase(schedule, today)
  if (weekly?.entry.id === caseId) return weekly
  const entry = archiveCases(schedule, today).find((c) => c.id === caseId)
  return entry && { entry, kind: 'archive' }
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

/** Dev only: play `caseId` from now on (undefined: back to picking by date). Its saved progress comes with it. */
export function chooseDevCase(caseId: string | undefined): void {
  usePlayerStore.setState({ chosen: undefined })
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

/** The case on the desk, and what else is in the archive box. */
export interface DeskCases {
  /** "none" when there is no case to play (or it failed to load). */
  current: CurrentCase
  /** The cases in the archive box, front to back. */
  archive: ScheduleEntry[]
  /** The id of the case that is on this week. */
  thisWeek: string | undefined
  /** Puts a case from the archive on the desk, for the rest of the week. False if it couldn't be loaded. */
  choose: (caseId: string) => Promise<boolean>
}

/**
 * The case on the desk: this week's, or the one the player took out of the archive. That one stays, also
 * after a reload, until they choose another or a new week begins.
 */
export function useDeskCases(): DeskCases {
  const [current, setCurrent] = useState<CurrentCase>({ status: 'loading' })
  const [box, setBox] = useState<{ schedule: Schedule; today: string }>()

  useEffect(() => {
    let live = true
    void (async () => {
      let next: CurrentCase = { status: 'none' }
      try {
        const overrides: Overrides = import.meta.env.DEV
          ? readOverrides(window.location.search)
          : {}
        const today = overrides.date ?? localDate()
        const schedule = await getJson<Schedule>('cases/schedule.json')
        if (!live) return
        setBox({ schedule, today })
        const { chosen } = usePlayerStore.getState()
        const picked =
          (chosen?.week === weekNumber(today) && fromArchive(schedule, today, chosen.caseId)) ||
          pickCase(
            schedule,
            today,
            import.meta.env.DEV ? (overrides.caseId ?? devCaseChoice()) : undefined,
          )
        if (picked) next = await getCase(picked)
      } catch {
        // No case, then.
      }
      if (live) setCurrent(next)
    })()
    return () => {
      live = false
    }
  }, [])

  const choose = async (caseId: string) => {
    const picked = box && fromArchive(box.schedule, box.today, caseId)
    if (!picked) return false
    try {
      const next = await getCase(picked)
      usePlayerStore.setState({ chosen: { caseId, week: weekNumber(box.today) } })
      setCurrent(next)
      return true
    } catch {
      return false
    }
  }

  return {
    current,
    archive: box ? archiveCases(box.schedule, box.today) : [],
    thisWeek: box && pickCase(box.schedule, box.today)?.entry.id,
    choose,
  }
}

/** How a case is solved. Only asked for once the case is over: see CaseSolution. */
export async function loadSolution(caseId: string): Promise<CaseSolution> {
  const path = `cases/${caseId}/solution.txt`
  const response = await fetch(`${base}${path}`)
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return decodeSolution(await response.text())
}

const getCase = async ({ entry, kind }: PickedCase): Promise<CurrentCase> => ({
  status: 'ready',
  bundle: await getJson<CaseBundle>(`cases/${entry.id}.json`),
  kind,
})

/** "Case #001". */
export function caseLabel(number: number): string {
  return `Case #${String(number).padStart(3, '0')}`
}
