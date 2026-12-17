// Generates stand-in data for every regular organisation's tables (docs/WORLD.md) into world/filler/.
// For now it is a small temporary set (about 10 to 25 rows a table); grow the counts below later.
// A case that doesn't supply a regular table gets this data instead, so every organisation can be
// requested. The output is committed: run `pnpm world:filler` after changing this script. Seeded, so
// the same script always writes the same files.
//
// The stand-in tables link up among themselves (a subscriber's phone shows up in the call log, a
// vehicle's owner holds a licence) so they read like real records. The case build drops any stand-in row
// that shares a name, plate, phone or other key with the case's own data (see src/world/organisations.ts).
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { REGULAR_ORGANISATIONS } from '../../src/world/organisations.ts'

const OUT_DIR = path.resolve(import.meta.dirname, '../../world/filler')

// ---------------------------------------------------------------- random

let seed = 0x5eed_c1ae
function random(): number {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1))
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]
const chance = (p: number) => random() < p
const pad = (n: number, width = 2) => String(n).padStart(width, '0')
function sample<T>(list: readonly T[], count: number): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, count)
}
/** Unique values from `make`, retrying on repeats. */
function unique<T>(count: number, make: () => T, key: (value: T) => string = String): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  while (out.length < count) {
    const value = make()
    if (seen.has(key(value))) continue
    seen.add(key(value))
    out.push(value)
  }
  return out
}

// ---------------------------------------------------------------- time

/** Stand-in records cover the season the first cases run in. */
const START = Date.UTC(2026, 8, 1) // 2026-09-01
const END = Date.UTC(2027, 1, 28) // 2027-02-28
const DAY = 86_400_000

function fmtDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
function fmtTime(ms: number): string {
  const d = new Date(ms)
  return `${fmtDate(ms)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
}
/** A moment in the season, between the given hours of the day. */
function moment(fromHour = 0, toHour = 23, seconds = false): number {
  const day = START + int(0, Math.floor((END - START) / DAY)) * DAY
  const ms = day + int(fromHour, toHour) * 3_600_000 + int(0, 59) * 60_000
  return seconds ? ms + int(0, 59) * 1000 : ms
}
const pastDate = (fromYear: number, toYear: number) =>
  `${int(fromYear, toYear)}-${pad(int(1, 12))}-${pad(int(1, 28))}`

// ---------------------------------------------------------------- pools

const FIRST = [
  'Ada',
  'Agnes',
  'Aiko',
  'Anselm',
  'Basil',
  'Bronwen',
  'Cormac',
  'Cyrus',
  'Dale',
  'Delphine',
  'Dmitri',
  'Dorota',
  'Elif',
  'Emeka',
  'Esme',
  'Farah',
  'Freya',
  'Gideon',
  'Gus',
  'Hamid',
  'Hana',
  'Hollis',
  'Imogen',
  'Ines',
  'Jasper',
  'Joaquin',
  'Jun',
  'Kezia',
  'Kofi',
  'Leon',
  'Lorna',
  'Lowen',
  'Magnus',
  'Marisol',
  'Mateo',
  'Mira',
  'Nadia',
  'Niamh',
  'Nikolai',
  'Odette',
  'Otis',
  'Pearl',
  'Petra',
  'Priya',
  'Quentin',
  'Rafael',
  'Rosa',
  'Saul',
  'Signe',
  'Sunniva',
  'Tamsin',
  'Teodor',
  'Theo',
  'Uma',
  'Viktor',
  'Wendell',
  'Wren',
  'Xiu',
  'Yusuf',
  'Zelda',
  'Abel',
  'Beatrix',
  'Clement',
  'Dagny',
  'Edda',
  'Florian',
  'Greer',
  'Hester',
  'Idris',
  'Juno',
  'Kasimir',
  'Linnea',
  'Mabel',
  'Nils',
  'Orla',
  'Percival',
  'Rhoda',
  'Silas',
  'Thea',
  'Ulric',
  'Vesna',
  'Wilhelmina',
  'Yara',
  'Zoltan',
] as const
const LAST = [
  'Abernathy',
  'Achterberg',
  'Balogun',
  'Bellweather',
  'Blackwood',
  'Brennan',
  'Cardew',
  'Crane',
  'Dahl',
  'Draper',
  'Dunmore',
  'Eklund',
  'Everly',
  'Fairley',
  'Farrant',
  'Fenwick',
  'Ferreira',
  'Gale',
  'Garrow',
  'Haddad',
  'Harker',
  'Holt',
  'Ilves',
  'Ingram',
  'Jessop',
  'Juhl',
  'Kavanagh',
  'Kerrigan',
  'Kowal',
  'Larkin',
  'Lindqvist',
  'Lusk',
  'Maddox',
  'Moreau',
  'Morrow',
  'Nakamura',
  'Nolan',
  'Oduya',
  'Okonkwo',
  'Ortega',
  'Osei',
  'Pennick',
  'Petrakis',
  'Pryce',
  'Quarrie',
  'Rasmussen',
  'Rourke',
  'Sallow',
  'Sato',
  'Strand',
  'Szabo',
  'Thorne',
  'Tolliver',
  'Underhill',
  'Varga',
  'Whitlock',
  'Wylde',
  'Yeoh',
  'Yorke',
  'Zamora',
  'Ashdown',
  'Birkett',
  'Castellan',
  'Drummond',
  'Embry',
  'Galloway',
  'Hartigan',
  'Iverson',
  'Kessler',
  'Lockridge',
  'Marchetti',
  'Novak',
  'Pemberton',
  'Ravenscroft',
  'Soames',
  'Truelove',
  'Vasquez',
  'Winterbourne',
] as const

const DISTRICTS: Record<string, readonly string[]> = {
  Saltgate: [
    'Harbour Parade',
    'Dock Road',
    'Netmakers Row',
    'Quayside',
    'Gull Street',
    'Rope Walk',
  ],
  'Old Town': ['Chandler Street', 'Bridle Lane', 'Ferris Row', 'Lantern Close', 'Pawn Street'],
  'Copper Row': ['Copper Street', 'Exchange Square', 'Guildhall Lane', 'Mint Street'],
  Highcliff: ['Cliffside Avenue', 'Larkspur Drive', 'Belvedere Road', 'Hawthorn Rise'],
  Northgate: ['Mill Street', 'Foundry Lane', 'Railway Terrace', 'Signal Road', 'Coldwater Lane'],
  Lanternside: ['Neon Row', 'Marquee Street', 'Velvet Lane', 'Footlights Square'],
  'Little Candela': [
    'Saltmarsh Road',
    'Tidewater Road',
    'Hollow Way',
    'Orchard Street',
    'Plaza Lane',
  ],
}
const DISTRICT_NAMES = Object.keys(DISTRICTS)

const VEHICLES = [
  ['Brask', 'Carthorse', 'van'],
  ['Brask', 'Mule', 'truck'],
  ['Halden', 'Meridian', 'car'],
  ['Halden', 'Saltire', 'car'],
  ['Kestrel', 'Aria', 'car'],
  ['Kestrel', 'Wren', 'car'],
  ['Marlow', 'Drayman', 'van'],
  ['Marlow', 'Hauler', 'van'],
  ['Orrin', 'Pike', 'car'],
  ['Orrin', 'Tern', 'car'],
  ['Rook', 'Fifty', 'motorbike'],
  ['Rook', 'Strider', 'motorbike'],
  ['Vance', 'Cargo', 'van'],
  ['Vance', 'Longbed', 'truck'],
] as const
const COLOURS = ['black', 'blue', 'green', 'grey', 'maroon', 'red', 'silver', 'white', 'yellow']
const PLATE_CODES = ['ASH', 'ASH', 'ASH', 'ASH', 'ASH', 'ASH', 'OSB', 'MRD', 'LKN'] // mostly Ashbury
const EYES = ['brown', 'brown', 'brown', 'blue', 'blue', 'green', 'grey', 'hazel']
const OCCUPATIONS = [
  'dock worker',
  'clerk',
  'nurse',
  'teacher',
  'bartender',
  'mechanic',
  'accountant',
  'cook',
  'driver',
  'shop assistant',
  'electrician',
  'musician',
  'night porter',
  'bookkeeper',
  'tailor',
  'printer',
  'cleaner',
  'pharmacist',
  'retired',
  'student',
  'welder',
  'florist',
  'barber',
  'courier',
]
const BUSINESS_KINDS: [string, (last: string) => string][] = [
  ['café', (l) => `${l}'s Café`],
  ['bakery', (l) => `${l} Bakery`],
  [
    'bar',
    () =>
      `The ${pick(['Brass', 'Blue', 'Gilded', 'Rusty', 'Velvet'])} ${pick(['Anchor', 'Lamp', 'Owl', 'Fox', 'Key'])}`,
  ],
  ['pawnshop', (l) => `${l} Pawn & Loan`],
  ['garage', (l) => `${l} Motors`],
  ['tailor', (l) => `${l} & Daughters Tailoring`],
  ['grocer', (l) => `${l} Grocers`],
  ['laundry', (l) => `${l} Laundry`],
  ['printer', (l) => `${l} Print Works`],
  ['locksmith', (l) => `${l} Locks`],
  ['jeweller', (l) => `${l} Fine Jewellery`],
  ['removals', (l) => `${l} Removals`],
]
const MERCHANTS = [
  'Gull Street Grocers',
  'The Copper Kettle',
  'Lanternside Cinema',
  'Harbour Fuel',
  'Northgate Hardware',
  'Old Town Books',
  'Saltgate Fish Market',
  'Halden Garage',
  'Exchange Square Deli',
  'Neon Row Diner',
  'Mint Street Pharmacy',
  'Railway Terrace Newsagent',
  'Belvedere Florist',
  'Marquee Theatre',
  'Ashbury Rapid Transit',
  'Parking Authority',
  'Velvet Lane Cocktails',
  'Foundry Lane Tools',
] as const
const INCIDENTS: [string, string[]][] = [
  [
    'burglary',
    [
      'Back door forced; jewellery and cash taken.',
      'Window broken overnight; television missing.',
      'Shop till emptied after closing.',
    ],
  ],
  [
    'theft',
    [
      'Handbag taken from a café table.',
      'Bicycle taken from outside the station.',
      'Wallet lifted on a crowded tram.',
    ],
  ],
  [
    'fraud',
    [
      'Customer paid with a forged cheque.',
      'Card used after it was reported lost.',
      'Invoices for work never done.',
    ],
  ],
  [
    'vandalism',
    [
      'Shopfront spray-painted overnight.',
      'Car tyres slashed in the street.',
      'Bus shelter glass smashed.',
    ],
  ],
  [
    'disturbance',
    [
      'Shouting match outside a bar after closing.',
      'Neighbours complain of loud music.',
      'Scuffle at a dockside card game.',
    ],
  ],
  [
    'missing person',
    [
      'Lodger has not come home for two nights.',
      'Night porter failed to turn up for three shifts.',
    ],
  ],
]
const CHARGES = [
  'burglary',
  'theft',
  'fraud',
  'criminal damage',
  'assault',
  'drunk and disorderly',
  'receiving stolen goods',
  'trespass',
]
const OFFENCES: [string, number][] = [
  ['expired meter', 25],
  ['no parking zone', 40],
  ['blocking a driveway', 60],
  ['loading bay', 45],
  ['double parked', 50],
  ['disabled bay', 90],
]
const GATES = [
  'Gate 1 Saltgate Spur',
  'Gate 2 Copper Row',
  'Gate 3 Northgate',
  'Gate 4 Highcliff Road',
  'Gate 5 Candela Line',
  'Gate 6 Harrington Road',
]
const LINES: Record<string, readonly string[]> = {
  'Harbour Line': ['Quayside', 'Saltgate', 'Exchange Square', 'Old Town', 'Lanternside'],
  'Iron Line': ['Northgate', 'Railway Terrace', 'Exchange Square', 'Little Candela', 'Highcliff'],
  'Number 9 Bus': ['Mill Street', 'Chandler Street', 'Marquee Street', 'Cliffside Avenue'],
}
const TEXTS = [
  'Running late, start without me.',
  'Can you pick up milk?',
  'Call me when you get this.',
  'Dinner at eight?',
  'Got the tickets.',
  'Train delayed again.',
  'Happy birthday!',
  'On my way.',
  'Did you see the paper this morning?',
  'Shift swapped to Thursday.',
  'Rent is due Friday.',
  'Left the keys under the mat.',
  'Meeting moved to 3.',
  'Thanks for last night.',
  'Is the shop open Sunday?',
  'Raining here, bring an umbrella.',
  'Sorry, can’t make it.',
  'See you at the usual place.',
]

// ---------------------------------------------------------------- the population

interface Person {
  name: string
  dob: string
  district: string
  address: string
  phone: string
}

const usedPhones = new Set<string>()
function newPhone(): string {
  for (;;) {
    const phone = `555-${pad(int(0, 9999), 4)}`
    if (!usedPhones.has(phone)) {
      usedPhones.add(phone)
      return phone
    }
  }
}
const usedAddresses = new Set<string>()
function newAddress(district = pick(DISTRICT_NAMES)): { address: string; district: string } {
  for (;;) {
    const address = `${int(1, 240)} ${pick(DISTRICTS[district])}`
    if (!usedAddresses.has(address)) {
      usedAddresses.add(address)
      return { address, district }
    }
  }
}

const people: Person[] = unique(40, () => `${pick(FIRST)} ${pick(LAST)}`).map((name) => {
  const { address, district } = newAddress()
  return { name, dob: pastDate(1940, 2006), district, address, phone: newPhone() }
})

const businesses = unique(
  10,
  () => {
    const [kind, makeName] = pick(BUSINESS_KINDS)
    return { kind, name: makeName(pick(LAST)) }
  },
  (b) => b.name,
).map((b) => ({
  ...b,
  ...newAddress(),
  owner: pick(people).name,
  registeredOn: pastDate(1975, 2026),
}))

const plates = unique(30, () => `${pick(PLATE_CODES)}-${pad(int(0, 9999), 4)}`)

// ---------------------------------------------------------------- tables

type Value = string | number | null
type Row = Value[]
const files = new Map<string, { schema: string; columns: string[]; rows: Row[] }>()
function table(source: string, name: string, schema: string, columns: string[], rows: Row[]) {
  files.set(`${source}__${name}`, { schema: schema.trim(), columns, rows })
}

// Ashbury Police Department
const OFFICERS = sample(people, 4).map((p) => p.name)
const incidentRows: Row[] = Array.from({ length: 12 }, () => {
  const [type, summaries] = pick(INCIDENTS)
  const { address, district } = newAddress()
  return [0, fmtTime(moment(0, 23)), type, address, district, pick(summaries), pick(OFFICERS)]
})
  .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
  .map((row, i) => [i + 1, ...row.slice(1)])
table(
  'apd',
  'incidents',
  `
CREATE TABLE incidents (
  id INTEGER PRIMARY KEY,
  reported_at TEXT NOT NULL,
  type TEXT NOT NULL, -- burglary, theft, fraud, missing person, ...
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  summary TEXT NOT NULL,
  officer TEXT NOT NULL
);`,
  ['id', 'reported_at', 'type', 'address', 'district', 'summary', 'officer'],
  incidentRows,
)
table(
  'apd',
  'arrests',
  `
CREATE TABLE arrests (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  arrested_at TEXT NOT NULL,
  charge TEXT NOT NULL,
  district TEXT NOT NULL,
  incident_id INTEGER -- the incident it came from, if any
);`,
  ['id', 'full_name', 'dob', 'arrested_at', 'charge', 'district', 'incident_id'],
  sample(people, 8)
    .map((p): Row => {
      const incident = chance(0.5) ? pick(incidentRows) : undefined
      const at = incident
        ? Date.parse(`${String(incident[1]).replace(' ', 'T')}Z`) + int(1, 72) * 3_600_000
        : moment()
      return [
        0,
        p.name,
        p.dob,
        fmtTime(Math.min(at, END)),
        pick(CHARGES),
        incident ? (incident[4] as string) : p.district,
        incident ? (incident[0] as number) : null,
      ]
    })
    .sort((a, b) => String(a[3]).localeCompare(String(b[3])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// Bellmont Motor Registry
const vehicleRows: Row[] = plates.slice(0, 20).map((plate) => {
  const [make, model, body] = pick(VEHICLES)
  const owner =
    body !== 'car' && body !== 'motorbike' && chance(0.6)
      ? pick(businesses).name
      : pick(people).name
  return [plate, make, model, body, pick(COLOURS), int(1998, 2026), owner]
})
table(
  'motor-registry',
  'vehicles',
  `
CREATE TABLE vehicles (
  plate TEXT PRIMARY KEY,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  body TEXT NOT NULL, -- car, van, truck or motorbike
  colour TEXT NOT NULL,
  year INTEGER NOT NULL,
  owner TEXT NOT NULL -- a person or a company
);`,
  ['plate', 'make', 'model', 'body', 'colour', 'year', 'owner'],
  vehicleRows,
)
const licenceNos = unique(15, () => `BL-${pad(int(100000, 999999), 6)}`)
table(
  'motor-registry',
  'licences',
  `
CREATE TABLE licences (
  licence_no TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  address TEXT NOT NULL,
  height_cm INTEGER NOT NULL,
  eye_colour TEXT NOT NULL,
  issued_on TEXT NOT NULL
);`,
  ['licence_no', 'full_name', 'dob', 'address', 'height_cm', 'eye_colour', 'issued_on'],
  people
    .slice(0, 15)
    .map((p, i) => [
      licenceNos[i],
      p.name,
      p.dob,
      p.address,
      int(152, 196),
      pick(EYES),
      pastDate(Math.max(Number(p.dob.slice(0, 4)) + 18, 1990), 2026),
    ]),
)
table(
  'motor-registry',
  'stolen_reports',
  `
CREATE TABLE stolen_reports (
  id INTEGER PRIMARY KEY,
  plate TEXT NOT NULL,
  reported_at TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  last_seen TEXT NOT NULL, -- the street it was taken from
  status TEXT NOT NULL -- open or recovered
);`,
  ['id', 'plate', 'reported_at', 'reported_by', 'last_seen', 'status'],
  sample(vehicleRows, 6)
    .map((v): Row => [
      0,
      v[0],
      fmtTime(moment(6, 23)),
      v[6],
      pick(DISTRICTS[pick(DISTRICT_NAMES)]),
      chance(0.55) ? 'recovered' : 'open',
    ])
    .sort((a, b) => String(a[2]).localeCompare(String(b[2])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// Ashbury Civic Registry
table(
  'civic-registry',
  'residents',
  `
CREATE TABLE residents (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  phone TEXT NOT NULL,
  occupation TEXT NOT NULL,
  moved_in TEXT NOT NULL
);`,
  ['id', 'full_name', 'dob', 'address', 'district', 'phone', 'occupation', 'moved_in'],
  people
    .slice(10, 25)
    .map((p, i) => [
      i + 1,
      p.name,
      p.dob,
      p.address,
      p.district,
      p.phone,
      pick(OCCUPATIONS),
      pastDate(Math.max(Number(p.dob.slice(0, 4)) + 18, 1975), 2026),
    ]),
)
const propertyRows: Row[] = [
  ...sample(people, 8).map((p): Row => [
    p.address,
    p.district,
    'home',
    p.name,
    pastDate(1985, 2026),
    int(60, 900) * 1000,
  ]),
  ...businesses
    .slice(0, 4)
    .map((b): Row => [
      b.address,
      b.district,
      pick(['shop', 'shop', 'office', 'warehouse']),
      chance(0.7) ? b.owner : pick(people).name,
      pastDate(1975, 2026),
      int(90, 1600) * 1000,
    ]),
]
table(
  'civic-registry',
  'properties',
  `
CREATE TABLE properties (
  address TEXT PRIMARY KEY,
  district TEXT NOT NULL,
  use TEXT NOT NULL, -- home, shop, office, warehouse
  owner TEXT NOT NULL,
  purchased_on TEXT NOT NULL,
  price REAL NOT NULL
);`,
  ['address', 'district', 'use', 'owner', 'purchased_on', 'price'],
  propertyRows,
)
table(
  'civic-registry',
  'businesses',
  `
CREATE TABLE businesses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  owner TEXT NOT NULL,
  registered_on TEXT NOT NULL
);`,
  ['id', 'name', 'kind', 'address', 'district', 'owner', 'registered_on'],
  businesses.map((b, i) => [i + 1, b.name, b.kind, b.address, b.district, b.owner, b.registeredOn]),
)

// Bellmont National Bank
const accountHolders = sample(people, 12)
const accountNos = unique(12, () => `${pad(int(1000, 9999), 4)}-${pad(int(0, 9999), 4)}`)
table(
  'bellmont-national',
  'accounts',
  `
CREATE TABLE accounts (
  account_no TEXT PRIMARY KEY,
  holder TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  opened_on TEXT NOT NULL,
  type TEXT NOT NULL -- personal or business
);`,
  ['account_no', 'holder', 'address', 'phone', 'opened_on', 'type'],
  accountHolders.map((p, i) => [
    accountNos[i],
    p.name,
    p.address,
    p.phone,
    pastDate(1990, 2026),
    chance(0.85) ? 'personal' : 'business',
  ]),
)
table(
  'bellmont-national',
  'transactions',
  `
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  account_no TEXT NOT NULL,
  made_at TEXT NOT NULL,
  kind TEXT NOT NULL, -- card, atm, transfer, deposit
  merchant TEXT, -- for card payments
  amount REAL NOT NULL, -- negative: money out
  counterparty TEXT -- the other account, for transfers
);`,
  ['id', 'account_no', 'made_at', 'kind', 'merchant', 'amount', 'counterparty'],
  Array.from({ length: 25 }, (): Row => {
    const account = pick(accountNos)
    const kind = pick(['card', 'card', 'card', 'card', 'atm', 'transfer', 'deposit'])
    const at = fmtTime(moment(7, 23))
    if (kind === 'card')
      return [0, account, at, kind, pick(MERCHANTS), -int(300, 18000) / 100, null]
    if (kind === 'atm') return [0, account, at, kind, null, -int(2, 30) * 10, null]
    if (kind === 'deposit') return [0, account, at, kind, null, int(5000, 320000) / 100, null]
    const out = chance(0.5)
    return [
      0,
      account,
      at,
      kind,
      null,
      (out ? -1 : 1) * (int(1000, 150000) / 100),
      pick(accountNos.filter((a) => a !== account)),
    ]
  })
    .sort((a, b) => String(a[2]).localeCompare(String(b[2])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// Meridian Trust
const clientNos = unique(8, () => `MT-${int(10000, 99999)}`)
table(
  'meridian-trust',
  'clients',
  `
CREATE TABLE clients (
  client_no TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  address TEXT NOT NULL,
  opened_on TEXT NOT NULL
);`,
  ['client_no', 'full_name', 'address', 'opened_on'],
  sample(people, 8).map((p, i) => [clientNos[i], p.name, p.address, pastDate(1962, 2026)]),
)
table(
  'meridian-trust',
  'ledger',
  `
CREATE TABLE ledger (
  entry_no INTEGER PRIMARY KEY,
  client_no TEXT NOT NULL,
  posted_at TEXT NOT NULL,
  description TEXT NOT NULL, -- e.g. 'Transfer from BNB 4471-0093'
  debit REAL NOT NULL DEFAULT 0, -- money out
  credit REAL NOT NULL DEFAULT 0 -- money in
);`,
  ['entry_no', 'client_no', 'posted_at', 'description', 'debit', 'credit'],
  Array.from({ length: 20 }, (): Row => {
    const client = pick(clientNos)
    const at = fmtTime(moment(9, 16))
    switch (pick(['in', 'in', 'out', 'out', 'fee', 'interest'])) {
      case 'in':
        return [0, client, at, `Transfer from BNB ${pick(accountNos)}`, 0, int(10000, 900000) / 100]
      case 'out':
        return [
          0,
          client,
          at,
          pick(['Cheque no. ', 'Bearer cheque no. ']) + int(100000, 999999),
          int(5000, 600000) / 100,
          0,
        ]
      case 'fee':
        return [0, client, at, 'Safe deposit box, quarterly fee', 45, 0]
      default:
        return [0, client, at, 'Interest', 0, int(100, 9000) / 100]
    }
  })
    .sort((a, b) => String(a[2]).localeCompare(String(b[2])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// Lyrebird Telecom
const subscribers = people.slice(15, 30)
const phones = subscribers.map((p) => p.phone)
table(
  'lyrebird',
  'subscribers',
  `
CREATE TABLE subscribers (
  phone TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  address TEXT NOT NULL,
  plan TEXT NOT NULL, -- contract or prepaid
  since TEXT NOT NULL
);`,
  ['phone', 'full_name', 'address', 'plan', 'since'],
  subscribers.map((p) => [
    p.phone,
    p.name,
    p.address,
    chance(0.75) ? 'contract' : 'prepaid',
    pastDate(2005, 2026),
  ]),
)
const pair = () => {
  const a = pick(phones)
  let b = pick(phones)
  while (b === a) b = pick(phones)
  return [a, b]
}
table(
  'lyrebird',
  'calls',
  `
CREATE TABLE calls (
  id INTEGER PRIMARY KEY,
  caller TEXT NOT NULL, -- the number that dialled
  callee TEXT NOT NULL,
  started_at TEXT NOT NULL,
  duration_s INTEGER NOT NULL
);`,
  ['id', 'caller', 'callee', 'started_at', 'duration_s'],
  Array.from({ length: 25 }, (): Row => [
    0,
    ...pair(),
    fmtTime(moment(7, 23, true)),
    chance(0.15) ? 0 : int(8, 1500),
  ])
    .sort((a, b) => String(a[3]).localeCompare(String(b[3])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)
table(
  'lyrebird',
  'texts',
  `
CREATE TABLE texts (
  id INTEGER PRIMARY KEY,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  body TEXT NOT NULL
);`,
  ['id', 'sender', 'recipient', 'sent_at', 'body'],
  Array.from({ length: 15 }, (): Row => [0, ...pair(), fmtTime(moment(7, 23, true)), pick(TEXTS)])
    .sort((a, b) => String(a[3]).localeCompare(String(b[3])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)
const towers = DISTRICT_NAMES.flatMap((d) =>
  [1, 2].map((n) => ({
    tower: `${d.replace(/\s/g, '').slice(0, 3).toUpperCase()}-${pad(n)}`,
    district: d,
  })),
)
table(
  'lyrebird',
  'tower_pings',
  `
CREATE TABLE tower_pings ( -- rough location, for harder cases
  id INTEGER PRIMARY KEY,
  phone TEXT NOT NULL,
  pinged_at TEXT NOT NULL,
  tower TEXT NOT NULL,
  district TEXT NOT NULL
);`,
  ['id', 'phone', 'pinged_at', 'tower', 'district'],
  Array.from({ length: 20 }, (): Row => {
    const t = pick(towers)
    return [0, pick(phones), fmtTime(moment(0, 23, true)), t.tower, t.district]
  })
    .sort((a, b) => String(a[2]).localeCompare(String(b[2])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// Ashbury Parking Authority
const ticketNos = unique(12, () => `PT-${int(100000, 999999)}`)
table(
  'parking-authority',
  'parking_tickets',
  `
CREATE TABLE parking_tickets (
  ticket_no TEXT PRIMARY KEY,
  plate TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  street TEXT NOT NULL,
  district TEXT NOT NULL,
  offence TEXT NOT NULL,
  fine REAL NOT NULL
);`,
  ['ticket_no', 'plate', 'issued_at', 'street', 'district', 'offence', 'fine'],
  ticketNos
    .map((no): Row => {
      const district = pick(DISTRICT_NAMES)
      const [offence, fine] = pick(OFFENCES)
      return [
        no,
        pick(plates),
        fmtTime(moment(7, 22)),
        pick(DISTRICTS[district]),
        district,
        offence,
        fine,
      ]
    })
    .sort((a, b) => String(a[2]).localeCompare(String(b[2]))),
)

// Bellmont Turnpike Authority
table(
  'turnpike',
  'toll_crossings',
  `
CREATE TABLE toll_crossings (
  id INTEGER PRIMARY KEY,
  plate TEXT NOT NULL,
  gate TEXT NOT NULL,
  direction TEXT NOT NULL, -- north, south, east, west
  crossed_at TEXT NOT NULL,
  paid_by TEXT NOT NULL -- tag or cash
);`,
  ['id', 'plate', 'gate', 'direction', 'crossed_at', 'paid_by'],
  Array.from({ length: 15 }, (): Row => [
    0,
    pick(plates),
    pick(GATES),
    pick(['north', 'south', 'east', 'west']),
    fmtTime(moment(0, 23, true)),
    chance(0.7) ? 'tag' : 'cash',
  ])
    .sort((a, b) => String(a[4]).localeCompare(String(b[4])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// Ashbury Rapid Transit
const cardNos = unique(10, () => `SC-${pad(int(0, 9999), 4)}-${pad(int(0, 9999), 4)}`)
table(
  'art',
  'sparrow_cards',
  `
CREATE TABLE sparrow_cards (
  card_no TEXT PRIMARY KEY,
  holder TEXT, -- NULL for an anonymous card bought with cash
  registered_on TEXT NOT NULL
);`,
  ['card_no', 'holder', 'registered_on'],
  cardNos.map((no, i) => [
    no,
    chance(0.25) ? null : people[(i * 7) % people.length].name,
    pastDate(2015, 2026),
  ]),
)
const lineNames = Object.keys(LINES)
table(
  'art',
  'taps',
  `
CREATE TABLE taps (
  id INTEGER PRIMARY KEY,
  card_no TEXT NOT NULL,
  station TEXT NOT NULL,
  line TEXT NOT NULL,
  tapped_at TEXT NOT NULL,
  direction TEXT NOT NULL -- in or out
);`,
  ['id', 'card_no', 'station', 'line', 'tapped_at', 'direction'],
  Array.from({ length: 10 }, (): Row[] => {
    // A journey: tap in, ride, tap out further down the line.
    const card = pick(cardNos)
    const line = pick(lineNames)
    const [from, to] = sample(LINES[line], 2)
    const start = moment(6, 22, true)
    return [
      [0, card, from, line, fmtTime(start), 'in'],
      [0, card, to, line, fmtTime(start + int(6, 35) * 60_000 + int(0, 59) * 1000), 'out'],
    ]
  })
    .flat()
    .sort((a, b) => String(a[4]).localeCompare(String(b[4])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// The Halcyon
const bookings = unique(10, () => `HAL-${int(10000, 99999)}`).map((no) => {
  const checkIn = moment(14, 22)
  const nights = int(1, 4)
  const checkOut =
    checkIn - (checkIn % DAY) + nights * DAY + int(7, 11) * 3_600_000 + int(0, 59) * 60_000
  return {
    no,
    guest: pick(people).name,
    room: int(1, 8) * 100 + int(1, 24),
    checkIn,
    checkOut,
    card: '',
  }
})
const cardIds = unique(bookings.length, () => `KC-${pad(int(0, 9999), 4)}`)
bookings.forEach((b, i) => (b.card = cardIds[i]))
table(
  'halcyon',
  'guests',
  `
CREATE TABLE guests (
  booking_no TEXT PRIMARY KEY,
  guest_name TEXT NOT NULL,
  room INTEGER NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  paid_with TEXT NOT NULL -- card or cash
);`,
  ['booking_no', 'guest_name', 'room', 'check_in', 'check_out', 'paid_with'],
  bookings
    .sort((a, b) => a.checkIn - b.checkIn)
    .map((b) => [
      b.no,
      b.guest,
      b.room,
      fmtTime(b.checkIn),
      fmtTime(b.checkOut),
      chance(0.8) ? 'card' : 'cash',
    ]),
)
table(
  'halcyon',
  'key_card_log',
  `
CREATE TABLE key_card_log (
  id INTEGER PRIMARY KEY,
  room INTEGER NOT NULL,
  card_id TEXT NOT NULL,
  door TEXT NOT NULL, -- room, lift, service, pool
  used_at TEXT NOT NULL
);`,
  ['id', 'room', 'card_id', 'door', 'used_at'],
  bookings
    .flatMap((b) =>
      Array.from({ length: int(2, 4) }, (): Row => [
        0,
        b.room,
        b.card,
        pick(['room', 'room', 'room', 'lift', 'lift', 'pool', 'service']),
        fmtTime(
          b.checkIn + int(0, Math.max(1, Math.floor((b.checkOut - b.checkIn) / 60_000))) * 60_000,
        ),
      ]),
    )
    .sort((a, b) => String(a[4]).localeCompare(String(b[4])))
    .map((row, i) => [i + 1, ...row.slice(1)]),
)

// ---------------------------------------------------------------- write

function sqlValue(value: Value): string {
  if (value === null) return 'NULL'
  if (typeof value === 'number') return String(value)
  return `'${value.replace(/'/g, "''")}'`
}

// Every regular table, and nothing else.
const expected = REGULAR_ORGANISATIONS.flatMap((o) => o.tables.map((t) => `${o.id}__${t.name}`))
const missing = expected.filter((key) => !files.has(key))
const extra = [...files.keys()].filter((key) => !expected.includes(key))
if (missing.length || extra.length) {
  throw new Error(
    `filler tables out of step with src/world/organisations.ts: missing ${missing.join(', ') || 'none'}; extra ${extra.join(', ') || 'none'}`,
  )
}

await rm(OUT_DIR, { recursive: true, force: true })
await mkdir(OUT_DIR, { recursive: true })
for (const [key, { schema, columns, rows }] of files) {
  const name = /CREATE TABLE (\w+)/.exec(schema)![1]
  const body = rows.map((row) => `  (${row.map(sqlValue).join(', ')})`).join(',\n')
  const text = `-- Stand-in data: generated by scripts/world/filler.ts (pnpm world:filler). Do not edit by hand.\n${schema}\n\nINSERT INTO ${name} (${columns.join(', ')}) VALUES\n${body};\n`
  await writeFile(path.join(OUT_DIR, `${key}.sql`), text)
}
console.log(
  `[world] wrote ${files.size} stand-in tables to ${path.relative(process.cwd(), OUT_DIR)}`,
)
