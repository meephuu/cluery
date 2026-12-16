// Answer normalising and hashing. The case build hashes the writer's plain answers with these functions and
// the game hashes the player's answer the same way, so only hashes ever ship. See docs/CASE_FORMAT.md.
// No imports: scripts/cases runs this file directly in Node.

export const ANSWER_KINDS = ['text', 'name', 'number', 'plate', 'date'] as const

export type AnswerKind = (typeof ANSWER_KINDS)[number]

const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'mx', 'dr', 'prof', 'sir', 'dame'])

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

function collapse(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function normaliseText(value: string): string {
  return collapse(value.normalize('NFC').toLowerCase())
}

function normaliseName(value: string): string {
  const plain = value
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // drop accents: José = Jose
    .toLowerCase()
    .replace(/['’‘"`]/g, '') // O'Brien = OBrien
    .replace(/[^\p{L}\p{N}]+/gu, ' ') // hyphens, dots, commas become spaces
  const words = collapse(plain).split(' ')
  while (words.length > 1 && TITLES.has(words[0]!)) words.shift()
  return words.join(' ')
}

function normaliseNumber(value: string): string | null {
  const plain = value.replace(/[\s,_$£€¥]/g, '')
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(plain)) return null
  const number = Number(plain)
  if (!Number.isFinite(number)) return null
  return String(number === 0 ? 0 : number) // -0 is 0
}

function normalisePlate(value: string): string {
  return value
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s\-.·_]/g, '')
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1) return null
  if (date.getUTCDate() !== day) return null
  return date.toISOString().slice(0, 10)
}

function monthNumber(word: string): number {
  if (word.length < 3) return 0
  return MONTHS.findIndex((month) => month.startsWith(word)) + 1
}

/** `2027-01-04`, `2027/1/4`, a datetime, `4 January 2027`, `Jan 4th, 2027`. Not `04/01/2027` (ambiguous). */
function normaliseDate(value: string): string | null {
  const text = collapse(value.toLowerCase())

  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[t ]\d.*)?$/.exec(text)
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))

  const words = text
    .replace(/,/g, ' ')
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
    .split(/\s+/)
  if (words.length !== 3) return null
  const [a = '', b = '', year = ''] = words
  if (!/^\d{4}$/.test(year)) return null
  const dayFirst = /^\d{1,2}$/.test(a)
  const day = Number(dayFirst ? a : b)
  const month = monthNumber(dayFirst ? b : a)
  if (!month || !/^\d{1,2}$/.test(dayFirst ? a : b)) return null
  return isoDate(Number(year), month, day)
}

/** Normalise an answer for comparison, or null when it can't be read as `kind` (e.g. `abc` as a number). */
export function normaliseAnswer(value: string, kind: AnswerKind): string | null {
  let result: string | null
  switch (kind) {
    case 'text':
      result = normaliseText(value)
      break
    case 'name':
      result = normaliseName(value)
      break
    case 'number':
      result = normaliseNumber(value)
      break
    case 'plate':
      result = normalisePlate(value)
      break
    case 'date':
      result = normaliseDate(value)
      break
  }
  return result === '' ? null : result
}

/** `sha256:<hex>` of an already normalised answer. Salted with the case and objective ids. */
export async function hashAnswer(
  caseId: string,
  objectiveId: string,
  normalised: string,
): Promise<string> {
  const bytes = new TextEncoder().encode(`cluery\n${caseId}\n${objectiveId}\n${normalised}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'))
  return `sha256:${hex.join('')}`
}

export type AnswerCheck = 'correct' | 'wrong' | 'unreadable'

/** Check a player's answer against an objective's hashes. `unreadable`: not a valid `accept` value. */
export async function checkAnswer(
  caseId: string,
  objective: { id: string; accept: AnswerKind; answerHashes: readonly string[] },
  input: string,
): Promise<AnswerCheck> {
  const normalised = normaliseAnswer(input, objective.accept)
  if (normalised === null) return 'unreadable'
  const hash = await hashAnswer(caseId, objective.id, normalised)
  return objective.answerHashes.includes(hash) ? 'correct' : 'wrong'
}
