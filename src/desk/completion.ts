import type { CaseBundle } from '../case/types'
import type { Investigation } from '../investigation/investigation'

/**
 * The tables in the case database and their columns, for the Query Terminal's autocomplete: the bureau's
 * files and every table received, never a table the player hasn't got.
 */
export function completionSchema(
  bundle: CaseBundle | undefined,
  requests: Investigation['requests'],
): Record<string, string[]> {
  const schema: Record<string, string[]> = {}
  for (const source of bundle?.sources ?? []) {
    for (const { name } of source.tables) {
      const request = requests[name]
      if (request?.status === 'received') schema[name] = request.columns.map((c) => c.name)
    }
  }
  return schema
}
