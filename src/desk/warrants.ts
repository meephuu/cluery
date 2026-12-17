// How the court numbers and names a checkpoint's warrant.
import type { CaseBundle, CaseObjective } from '../case/types'

/** "W-001-1": the case number and which of its warrants this is. */
export function warrantNumber(bundle: CaseBundle, objective: CaseObjective): string {
  const checkpoints = bundle.objectives.filter((o) => o.unlocks.length > 0)
  const n = checkpoints.findIndex((o) => o.id === objective.id) + 1
  return `W-${String(bundle.number).padStart(3, '0')}-${n}`
}

/** The sources a checkpoint's warrant opens, by name. */
export function warrantSources(bundle: CaseBundle, objective: CaseObjective): string[] {
  return objective.unlocks.map((id) => bundle.sources.find((s) => s.id === id)?.name ?? id)
}
