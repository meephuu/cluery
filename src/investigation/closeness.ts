// How close the player is to answering the case: the coffee in the mug shows it. Evidence fills most of the
// mug; a query that turns up the answer fills it to the top.
import type { CaseBundle, CaseObjective } from '../case/types'
import { checkAnswer, normaliseAnswer } from '../lib/answers'
import type { QueryResult } from '../sql'
import type { Checkpoint } from './investigation'

/** How full all the evidence together makes the mug. The rest comes with finding the answer. */
export const EVIDENCE_SHARE = 0.8

const checkpointsOf = (bundle: CaseBundle) => bundle.objectives.filter((o) => o.unlocks.length > 0)

/** 0: nothing yet. 1: the player has found the answer. Tables the case doesn't need count for nothing. */
export function closeness(
  bundle: CaseBundle | undefined,
  have: {
    tables: readonly string[]
    checkpoints: Partial<Record<string, Checkpoint>>
    found: boolean
  },
): number {
  if (!bundle) return 0
  if (have.found) return 1
  const warrants = checkpointsOf(bundle)
  const total = bundle.keyTables.length + warrants.length
  if (total === 0) return 0
  const got =
    bundle.keyTables.filter((t) => have.tables.includes(t)).length +
    warrants.filter((o) => have.checkpoints[o.id]?.status === 'granted').length
  return (EVIDENCE_SHARE * got) / total
}

/**
 * Whether a query has turned up the answer to the case: some column of its result holds that answer and
 * nothing else. A list with the answer somewhere in it doesn't count, nor does anything before every
 * warrant is in (the culprit may well be on the list of persons of interest from the start).
 */
export async function findsAnswer(
  bundle: CaseBundle,
  checkpoints: Partial<Record<string, Checkpoint>>,
  result: QueryResult,
): Promise<boolean> {
  const main = bundle.objectives.find((o) => o.id === 'main')
  if (!main) return false
  if (checkpointsOf(bundle).some((o) => checkpoints[o.id]?.status !== 'granted')) return false
  return pinpoints(bundle, main, result)
}

/** Whether some column of a result holds the answer to one of the case's questions and nothing else. */
export async function pinpoints(
  bundle: CaseBundle,
  objective: CaseObjective,
  result: QueryResult,
): Promise<boolean> {
  for (const { columns, rows } of result.results) {
    if (rows.length === 0) continue
    for (let c = 0; c < columns.length; c++) {
      const value = String(rows[0]![c] ?? '')
      const answer = normaliseAnswer(value, objective.accept)
      if (answer === null) continue
      if (rows.some((row) => normaliseAnswer(String(row[c] ?? ''), objective.accept) !== answer))
        continue
      if ((await checkAnswer(bundle.id, objective, value)) === 'correct') return true
    }
  }
  return false
}
