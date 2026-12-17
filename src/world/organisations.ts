// The regular organisations of Bellmont (docs/WORLD.md): fixed source ids, names and tables. Every case
// lists all of them in the Records Request app. A table the case doesn't supply is filled with stand-in
// data from world/filler/, so the player has to work out which records matter.
// Shared by the game and scripts/ (Node runs it with type stripping: plain data, type-only syntax).

export interface RegularTable {
  name: string
  /**
   * Columns that identify someone or something (names, plates, phones, addresses, account numbers).
   * Stand-in rows that share one of these values with a case's own data are dropped at build time, so
   * stand-in data never joins onto the real trail.
   */
  keys: string[]
}

export interface RegularOrganisation {
  id: string
  name: string
  /** Shown when a case doesn't describe the organisation itself. */
  blurb: string
  tables: RegularTable[]
}

export const REGULAR_ORGANISATIONS: RegularOrganisation[] = [
  {
    id: 'apd',
    name: 'Ashbury Police Department',
    blurb: 'City police: incident reports from the patrols, and the arrests that follow.',
    tables: [
      { name: 'incidents', keys: ['address', 'officer'] },
      { name: 'arrests', keys: ['full_name'] },
    ],
  },
  {
    id: 'motor-registry',
    name: 'Bellmont Motor Registry',
    blurb: 'Every vehicle and driving licence in Bellmont, and the cars reported stolen.',
    tables: [
      { name: 'vehicles', keys: ['plate', 'owner'] },
      { name: 'licences', keys: ['licence_no', 'full_name', 'address'] },
      { name: 'stolen_reports', keys: ['plate', 'reported_by'] },
    ],
  },
  {
    id: 'civic-registry',
    name: 'Ashbury Civic Registry',
    blurb: 'Who lives where, who owns what, and which businesses trade from which address.',
    tables: [
      { name: 'residents', keys: ['full_name', 'address', 'phone'] },
      { name: 'properties', keys: ['address', 'owner'] },
      { name: 'businesses', keys: ['name', 'address', 'owner'] },
    ],
  },
  {
    id: 'bellmont-national',
    name: 'Bellmont National Bank',
    blurb: 'The big modern bank: accounts, card payments, cash machines and transfers.',
    tables: [
      { name: 'accounts', keys: ['account_no', 'holder', 'address', 'phone'] },
      { name: 'transactions', keys: ['account_no', 'counterparty'] },
    ],
  },
  {
    id: 'meridian-trust',
    name: 'Meridian Trust',
    blurb: 'An old private bank that still keeps a handwritten-style ledger.',
    tables: [
      { name: 'clients', keys: ['client_no', 'full_name', 'address'] },
      { name: 'ledger', keys: ['client_no'] },
    ],
  },
  {
    id: 'lyrebird',
    name: 'Lyrebird Telecom',
    blurb: 'The phone company: subscribers, call logs, text logs and tower pings.',
    tables: [
      { name: 'subscribers', keys: ['phone', 'full_name', 'address'] },
      { name: 'calls', keys: ['caller', 'callee'] },
      { name: 'texts', keys: ['sender', 'recipient'] },
      { name: 'tower_pings', keys: ['phone'] },
    ],
  },
  {
    id: 'parking-authority',
    name: 'Ashbury Parking Authority',
    blurb: 'Every parking ticket written in the city, with the street and the time.',
    tables: [{ name: 'parking_tickets', keys: ['ticket_no', 'plate'] }],
  },
  {
    id: 'turnpike',
    name: 'Bellmont Turnpike Authority',
    blurb: 'Toll gates on the state roads: which plate went through which gate, and when.',
    tables: [{ name: 'toll_crossings', keys: ['plate'] }],
  },
  {
    id: 'art',
    name: 'Ashbury Rapid Transit',
    blurb: 'Metro and buses. Sparrow Card holders, and every tap in and out.',
    tables: [
      { name: 'sparrow_cards', keys: ['card_no', 'holder'] },
      { name: 'taps', keys: ['card_no'] },
    ],
  },
  {
    id: 'halcyon',
    name: 'The Halcyon',
    blurb: 'Ashbury’s grand hotel: guest bookings and the key card log.',
    tables: [
      { name: 'guests', keys: ['booking_no', 'guest_name'] },
      { name: 'key_card_log', keys: ['card_id'] },
    ],
  },
]

/**
 * Where a bureau table's rows come from:
 * - `case`: the case's own data file (data/bbi__<table>.sql); empty if the case has none.
 * - `world`: world/bureau/bbi__<table>.sql, the same in every case; a case may add rows with a data
 *   file of INSERTs only.
 * - `game`: starts empty (world/bureau holds its CREATE TABLE); the game adds rows as you play.
 */
export type BureauTableKind = 'case' | 'world' | 'game'

export interface BureauTable {
  name: string
  kind: BureauTableKind
}

/**
 * The player's own agency. Its tables are on file from the start: no request, no warrant. Listed first in
 * the Records Request app.
 */
export const BUREAU = {
  id: 'bbi',
  name: 'Bellmont Bureau of Investigation',
  blurb: 'Your own agency. Its files are already on your terminal: no request needed.',
  tables: [
    { name: 'persons_of_interest', kind: 'case' },
    { name: 'evidence_log', kind: 'case' },
    { name: 'known_offenders', kind: 'world' },
    { name: 'agents', kind: 'world' },
    { name: 'warrants', kind: 'game' },
  ] satisfies BureauTable[] as BureauTable[],
}

/** The judge who signs the bureau's warrants (docs/WORLD.md). */
export const WARRANT_JUDGE = 'Honora Steele'

export const REGULAR_TABLE_NAMES: ReadonlySet<string> = new Set(
  REGULAR_ORGANISATIONS.flatMap((o) => o.tables.map((t) => t.name)),
)

/** Table names a case's one-off businesses can't use: every regular and bureau table. */
export const RESERVED_TABLE_NAMES: ReadonlySet<string> = new Set([
  ...REGULAR_TABLE_NAMES,
  ...BUREAU.tables.map((t) => t.name),
])

/**
 * Directory order: the bureau first, then by name, ignoring a leading "The", so one-off businesses mix in
 * with the rest.
 */
export function directoryOrder(
  a: { id: string; name: string },
  b: { id: string; name: string },
): number {
  if ((a.id === BUREAU.id) !== (b.id === BUREAU.id)) return a.id === BUREAU.id ? -1 : 1
  const key = (name: string) => name.replace(/^the\s+/i, '')
  return key(a.name).localeCompare(key(b.name), 'en')
}
