// Generates stand-in data for every regular organisation's tables (docs/WORLD.md) into world/filler/.
// About 50 to 500 rows a table, the range the case validator expects. A case that doesn't supply a
// regular table gets this data instead, so every organisation can be requested. The output is
// committed: run `pnpm world:filler` after changing this script. Seeded, so the same script always
// writes the same files.
//
// The records come from one simulated city, so they read like the real thing: a population with homes,
// jobs, phones and cars; habits (commuters tap the same card on the same line, people ring the same few
// friends, wages land monthly, burglaries happen at night) and records that link up (a subscriber's
// phone shows up in the call log, a vehicle's owner holds a licence, card payments go to businesses in
// the civic registry, a hotel key card is used during its guest's stay). The case build drops any
// stand-in row that shares a name, plate, phone or other key with the case's own data (see
// src/world/organisations.ts).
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
const money = (dollars: number) => Math.round(dollars * 100) / 100
function weighted<T>(choices: readonly (readonly [T, number])[]): T {
  const total = choices.reduce((sum, [, w]) => sum + w, 0)
  let r = random() * total
  for (const [value, w] of choices) {
    r -= w
    if (r < 0) return value
  }
  return choices[choices.length - 1][0]
}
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
/** A positive amount around `typical`, now and then much more: how prices and call lengths spread. */
function skewed(typical: number, spread = 0.6): number {
  const u = Math.max(1e-6, random())
  const v = random()
  const normal = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  return typical * Math.exp(normal * spread)
}

// ---------------------------------------------------------------- time

/** Stand-in records cover the season the first cases run in. */
const START = Date.UTC(2026, 8, 1) // 2026-09-01
const END = Date.UTC(2027, 1, 28) // 2027-02-28
const DAY = 86_400_000
const HOUR = 3_600_000
const MINUTE = 60_000

function fmtDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
function fmtTime(ms: number): string {
  const d = new Date(ms)
  return `${fmtDate(ms)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
}
/** A day in the season (midnight), optionally only Monday to Friday, optionally from a later start. */
function seasonDay(weekday = false, from = START): number {
  for (;;) {
    const day = from + int(0, Math.floor((END - from) / DAY)) * DAY
    const dow = new Date(day).getUTCDay()
    if (!weekday || (dow !== 0 && dow !== 6)) return day
  }
}
const isWeekend = (day: number) => [0, 6].includes(new Date(day).getUTCDay())
/** A time on `day` between the given hours (toHour may pass 24: into the small hours of the next day). */
function onDay(day: number, fromHour: number, toHour: number, seconds = true): number {
  const ms = day + fromHour * HOUR + int(0, Math.max(0, (toHour - fromHour) * 60 - 1)) * MINUTE
  return seconds ? ms + int(0, 59) * 1000 : ms
}
const pastDate = (fromYear: number, toYear: number) =>
  `${int(fromYear, toYear)}-${pad(int(1, 12))}-${pad(int(1, 28))}`
const yearOf = (date: string) => Number(date.slice(0, 4))
const byTime = (i: number) => (a: Row, b: Row) => String(a[i]).localeCompare(String(b[i]))
const numbered = (rows: Row[]): Row[] => rows.map((row, i) => [i + 1, ...row.slice(1)])

// ---------------------------------------------------------------- pools

const FIRST = [
  'Ada',
  'Agnes',
  'Aiko',
  'Alma',
  'Amos',
  'Anselm',
  'Arlo',
  'Astrid',
  'August',
  'Aurelia',
  'Basil',
  'Benedikt',
  'Bettina',
  'Bram',
  'Bronwen',
  'Callum',
  'Camille',
  'Carmen',
  'Cecily',
  'Cormac',
  'Cyrus',
  'Dale',
  'Daria',
  'Declan',
  'Delphine',
  'Dmitri',
  'Dolly',
  'Dorota',
  'Edgar',
  'Edith',
  'Eileen',
  'Elif',
  'Elliot',
  'Emeka',
  'Enzo',
  'Esme',
  'Ezra',
  'Farah',
  'Felix',
  'Fenella',
  'Fergus',
  'Fiona',
  'Florence',
  'Frank',
  'Freya',
  'Gemma',
  'Gideon',
  'Gilbert',
  'Gloria',
  'Gus',
  'Hamid',
  'Hana',
  'Harold',
  'Hazel',
  'Hector',
  'Helga',
  'Hollis',
  'Hugo',
  'Ida',
  'Imogen',
  'Ines',
  'Irene',
  'Isaac',
  'Ivy',
  'Jasper',
  'Jean',
  'Joaquin',
  'Josephine',
  'Jun',
  'June',
  'Kasia',
  'Keith',
  'Kezia',
  'Kofi',
  'Lars',
  'Leon',
  'Leonora',
  'Lewis',
  'Lorna',
  'Louis',
  'Lowen',
  'Lucia',
  'Mabel',
  'Magnus',
  'Malcolm',
  'Margot',
  'Marisol',
  'Martha',
  'Mateo',
  'Maurice',
  'Mira',
  'Moira',
  'Nadia',
  'Nathaniel',
  'Neville',
  'Niamh',
  'Nikolai',
  'Nora',
  'Odette',
  'Olive',
  'Oscar',
  'Otis',
  'Owen',
  'Pearl',
  'Percy',
  'Petra',
  'Philip',
  'Priya',
  'Quentin',
  'Rafael',
  'Ray',
  'Rhoda',
  'Rita',
  'Roland',
  'Rosa',
  'Ruth',
  'Samir',
  'Saul',
  'Selma',
  'Signe',
  'Simon',
  'Sonia',
  'Stanley',
  'Stella',
  'Sunniva',
  'Tamsin',
  'Teodor',
  'Thea',
  'Theo',
  'Tobias',
  'Ursula',
  'Uma',
  'Valentin',
  'Vera',
  'Victor',
  'Viktor',
  'Violet',
  'Walter',
  'Wendell',
  'Wilma',
  'Winifred',
  'Wren',
  'Xiu',
  'Yara',
  'Yusuf',
  'Yvonne',
  'Zelda',
  'Zoltan',
] as const
const LAST = [
  'Abernathy',
  'Achterberg',
  'Adair',
  'Alcott',
  'Ambler',
  'Balogun',
  'Barlow',
  'Bellweather',
  'Birkett',
  'Blackwood',
  'Bramley',
  'Brennan',
  'Cardew',
  'Carrow',
  'Castellan',
  'Chandler',
  'Corrigan',
  'Crane',
  'Dahl',
  'Delacroix',
  'Draper',
  'Drummond',
  'Dunmore',
  'Eklund',
  'Ellery',
  'Embry',
  'Everly',
  'Fairley',
  'Farrant',
  'Ferreira',
  'Finch',
  'Fogarty',
  'Gale',
  'Galloway',
  'Garrow',
  'Gilchrist',
  'Greaves',
  'Haddad',
  'Halloran',
  'Harker',
  'Hartigan',
  'Hawes',
  'Holt',
  'Hurst',
  'Ilves',
  'Ingram',
  'Iverson',
  'Jessop',
  'Juhl',
  'Kavanagh',
  'Kerrigan',
  'Kessler',
  'Kowal',
  'Lambert',
  'Larkin',
  'Lindqvist',
  'Lockridge',
  'Lusk',
  'Maddox',
  'Marchetti',
  'Mendel',
  'Moreau',
  'Morrow',
  'Munro',
  'Nakamura',
  'Nolan',
  'Novak',
  'Oduya',
  'Okafor',
  'Okonkwo',
  'Ortega',
  'Osei',
  'Paget',
  'Pemberton',
  'Pennick',
  'Petrakis',
  'Pryce',
  'Quarrie',
  'Quinlan',
  'Rasmussen',
  'Ravenscroft',
  'Redfern',
  'Rourke',
  'Sallow',
  'Sato',
  'Seward',
  'Soames',
  'Sorensen',
  'Strand',
  'Sutcliffe',
  'Szabo',
  'Tate',
  'Thorne',
  'Tolliver',
  'Truelove',
  'Underhill',
  'Varga',
  'Vasquez',
  'Voss',
  'Wakefield',
  'Whitlock',
  'Winterbourne',
  'Wylde',
  'Yeoh',
  'Yorke',
  'Zamora',
  'Zielinski',
] as const

/** Each district: its streets, how many people live there, and the jobs that are found there. */
const DISTRICTS: Record<
  string,
  { streets: readonly string[]; homes: number; jobs: readonly string[] }
> = {
  Saltgate: {
    streets: [
      'Harbour Parade',
      'Dock Road',
      'Netmakers Row',
      'Quayside',
      'Gull Street',
      'Rope Walk',
      'Ferry Lane',
      'Tar Street',
      'Anchor Yard',
      'Bonded Street',
    ],
    homes: 5,
    jobs: [
      'dock worker',
      'crane operator',
      'ferry hand',
      'warehouse clerk',
      'fishmonger',
      'night porter',
    ],
  },
  'Old Town': {
    streets: [
      'Chandler Street',
      'Bridle Lane',
      'Ferris Row',
      'Lantern Close',
      'Pawn Street',
      'Cobble Hill',
      'Tanners Lane',
      'St Ives Court',
      'Bellfounders Walk',
    ],
    homes: 4,
    jobs: ['pawnbroker', 'jazz pianist', 'bookseller', 'tailor', 'barber', 'antiques dealer'],
  },
  'Copper Row': {
    streets: [
      'Copper Street',
      'Exchange Square',
      'Guildhall Lane',
      'Mint Street',
      'Bullion Walk',
      'Ledger Lane',
    ],
    homes: 1,
    jobs: [
      'bank teller',
      'accountant',
      'stockbroker',
      'solicitor',
      'secretary',
      'switchboard operator',
    ],
  },
  Highcliff: {
    streets: [
      'Cliffside Avenue',
      'Larkspur Drive',
      'Belvedere Road',
      'Hawthorn Rise',
      'Regent Crescent',
      'Seaview Gardens',
      'Juniper Drive',
    ],
    homes: 2,
    jobs: ['retired', 'architect', 'surgeon', 'gardener', 'chauffeur', 'housekeeper'],
  },
  Northgate: {
    streets: [
      'Mill Street',
      'Foundry Lane',
      'Railway Terrace',
      'Signal Road',
      'Coldwater Lane',
      'Boiler Street',
      'Ironworks Row',
      'Sidings Close',
      'Kiln Lane',
    ],
    homes: 5,
    jobs: ['welder', 'machinist', 'rail signalman', 'factory hand', 'electrician', 'mechanic'],
  },
  Lanternside: {
    streets: [
      'Neon Row',
      'Marquee Street',
      'Velvet Lane',
      'Footlights Square',
      'Encore Street',
      'Gaslight Alley',
    ],
    homes: 3,
    jobs: ['bartender', 'usher', 'singer', 'stagehand', 'croupier', 'doorman'],
  },
  'Little Candela': {
    streets: [
      'Saltmarsh Road',
      'Tidewater Road',
      'Hollow Way',
      'Orchard Street',
      'Plaza Lane',
      'Fountain Row',
      'Market Steps',
      'Lemon Tree Lane',
    ],
    homes: 4,
    jobs: ['grocer', 'baker', 'seamstress', 'cook', 'florist', 'shop assistant'],
  },
}
const DISTRICT_NAMES = Object.keys(DISTRICTS)
/** Work anyone can do anywhere. */
const ANY_JOB = [
  'clerk',
  'nurse',
  'teacher',
  'driver',
  'courier',
  'cleaner',
  'pharmacist',
  'student',
  'retired',
  'bookkeeper',
  'printer',
  'plumber',
  'postman',
  'typist',
  'waiter',
  'unemployed',
]

const VEHICLES = [
  ['Brask', 'Carthorse', 'van'],
  ['Brask', 'Mule', 'truck'],
  ['Halden', 'Meridian', 'car'],
  ['Halden', 'Saltire', 'car'],
  ['Halden', 'Regent', 'car'],
  ['Kestrel', 'Aria', 'car'],
  ['Kestrel', 'Wren', 'car'],
  ['Kestrel', 'Sable', 'car'],
  ['Marlow', 'Drayman', 'van'],
  ['Marlow', 'Hauler', 'van'],
  ['Orrin', 'Pike', 'car'],
  ['Orrin', 'Tern', 'car'],
  ['Rook', 'Fifty', 'motorbike'],
  ['Rook', 'Strider', 'motorbike'],
  ['Vance', 'Cargo', 'van'],
  ['Vance', 'Longbed', 'truck'],
] as const
type Vehicle = (typeof VEHICLES)[number]
const CARS = VEHICLES.filter((v) => v[2] === 'car' || v[2] === 'motorbike')
const WORK_VEHICLES = VEHICLES.filter((v) => v[2] === 'van' || v[2] === 'truck')
/** Mostly the dull colours, as on any street. */
const COLOURS = [
  ['grey', 18],
  ['black', 17],
  ['white', 15],
  ['silver', 14],
  ['blue', 11],
  ['red', 8],
  ['green', 7],
  ['maroon', 5],
  ['yellow', 2],
  ['brown', 3],
] as const
/** Mostly Ashbury plates; some from elsewhere in Bellmont. */
const PLATE_CODES = [
  ['ASH', 85],
  ['OSB', 7],
  ['MRD', 5],
  ['LKN', 3],
] as const
const EYES = [
  ['brown', 45],
  ['blue', 27],
  ['green', 9],
  ['grey', 8],
  ['hazel', 11],
] as const

// ---------------------------------------------------------------- the population

interface Person {
  name: string
  dob: string
  district: string
  address: string
  phone: string
  occupation: string
  /** Where they work: their own district or another. */
  works: string
  /** Owns a car (or bike). */
  driver: boolean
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
function newAddress(district: string, flats = true): string {
  for (;;) {
    const street = pick(DISTRICTS[district].streets)
    const number = int(1, 180)
    // Flats over shops and in the tenements of the poorer districts.
    const flat =
      flats &&
      district !== 'Highcliff' &&
      chance(district === 'Saltgate' || district === 'Northgate' ? 0.35 : 0.2)
    const address = flat
      ? `Flat ${int(1, 6)}${pick(['', '', 'A', 'B'])}, ${number} ${street}`
      : `${number} ${street}`
    if (!usedAddresses.has(address)) {
      usedAddresses.add(address)
      return address
    }
  }
}
const homeDistrict = () => weighted(DISTRICT_NAMES.map((d) => [d, DISTRICTS[d].homes] as const))
/** A grown-up's date of birth: most between 20 and 65, some older. */
function dateOfBirth(): string {
  const age = Math.min(92, Math.max(18, Math.round(skewed(42, 0.35))))
  return pastDate(2026 - age, 2026 - age)
}

const usedNames = new Set<string>()
function newName(): string {
  for (;;) {
    const name = `${pick(FIRST)} ${pick(LAST)}`
    if (!usedNames.has(name)) {
      usedNames.add(name)
      return name
    }
  }
}

const people: Person[] = Array.from({ length: 280 }, () => {
  const district = homeDistrict()
  const dob = dateOfBirth()
  const age = 2026 - yearOf(dob)
  const works = chance(0.45) ? district : homeDistrict()
  const occupation =
    age >= 67
      ? 'retired'
      : age <= 21 && chance(0.6)
        ? 'student'
        : chance(0.55)
          ? pick(DISTRICTS[works].jobs)
          : pick(ANY_JOB)
  return {
    name: newName(),
    dob,
    district,
    address: newAddress(district),
    phone: newPhone(),
    occupation,
    works,
    driver: chance(district === 'Highcliff' ? 0.9 : district === 'Saltgate' ? 0.35 : 0.5),
  }
})
const working = people.filter((p) => !['retired', 'student', 'unemployed'].includes(p.occupation))

// ---------------------------------------------------------------- businesses

/** Kinds of business: how they are named, where they are found, and what a purchase there costs. */
const BUSINESS_KINDS: {
  kind: string
  name: (last: string) => string
  districts?: readonly string[]
  price: number
}[] = [
  { kind: 'café', name: (l) => `${l}'s Café`, price: 6 },
  { kind: 'bakery', name: (l) => `${l} Bakery`, price: 5 },
  {
    kind: 'bar',
    name: () =>
      `The ${pick(['Brass', 'Blue', 'Gilded', 'Rusty', 'Velvet', 'Crooked', 'Silver', 'Drowned'])} ${pick(['Anchor', 'Lamp', 'Owl', 'Fox', 'Key', 'Gull', 'Crown', 'Fiddle'])}`,
    districts: ['Old Town', 'Lanternside', 'Saltgate'],
    price: 22,
  },
  {
    kind: 'pawnshop',
    name: (l) => `${l} Pawn & Loan`,
    districts: ['Old Town', 'Saltgate'],
    price: 60,
  },
  { kind: 'garage', name: (l) => `${l} Motors`, districts: ['Northgate', 'Saltgate'], price: 140 },
  { kind: 'tailor', name: (l) => `${l} & Daughters Tailoring`, price: 85 },
  { kind: 'grocer', name: (l) => `${l} Grocers`, price: 24 },
  { kind: 'laundry', name: (l) => `${l} Laundry`, price: 9 },
  {
    kind: 'printer',
    name: (l) => `${l} Print Works`,
    districts: ['Northgate', 'Old Town'],
    price: 45,
  },
  { kind: 'locksmith', name: (l) => `${l} Locks`, price: 38 },
  {
    kind: 'jeweller',
    name: (l) => `${l} Fine Jewellery`,
    districts: ['Copper Row', 'Old Town', 'Highcliff'],
    price: 260,
  },
  {
    kind: 'removals',
    name: (l) => `${l} Removals`,
    districts: ['Northgate', 'Saltgate'],
    price: 310,
  },
  { kind: 'butcher', name: (l) => `${l} Family Butchers`, price: 19 },
  { kind: 'chemist', name: (l) => `${l} Chemist`, price: 14 },
  {
    kind: 'hardware',
    name: (l) => `${l} Hardware`,
    districts: ['Northgate', 'Little Candela'],
    price: 26,
  },
  {
    kind: 'restaurant',
    name: (l) => `${l}'s Kitchen`,
    districts: ['Lanternside', 'Copper Row', 'Little Candela'],
    price: 48,
  },
  { kind: 'newsagent', name: (l) => `${l} News`, price: 4 },
  {
    kind: 'florist',
    name: (l) => `${l} Flowers`,
    districts: ['Highcliff', 'Little Candela', 'Old Town'],
    price: 21,
  },
  {
    kind: 'courier',
    name: (l) => `${l} Couriers`,
    districts: ['Saltgate', 'Northgate', 'Copper Row'],
    price: 35,
  },
  { kind: 'cinema', name: (l) => `The ${l} Picture House`, districts: ['Lanternside'], price: 12 },
]
const businesses = unique(
  64,
  () => {
    const kind = pick(BUSINESS_KINDS)
    return { ...kind, name: kind.name(pick(LAST)) }
  },
  (b) => b.name,
).map((b) => {
  const district = b.districts ? pick(b.districts) : pick(DISTRICT_NAMES)
  return {
    kind: b.kind,
    name: b.name,
    price: b.price,
    district,
    address: newAddress(district, false),
    phone: newPhone(),
    owner: pick(people.filter((p) => 2026 - yearOf(p.dob) >= 25)).name,
    registeredOn: pastDate(1968, 2026),
  }
})
type Business = (typeof businesses)[number]

/** Big names everyone pays: fuel, transit, the department store. */
const CITY_MERCHANTS = [
  { name: 'Harbour Fuel', district: 'Saltgate', price: 38 },
  { name: 'Northgate Fuel & Service', district: 'Northgate', price: 41 },
  { name: 'Gilchrist & Lowe Department Store', district: 'Copper Row', price: 64 },
  { name: 'Ashbury Rapid Transit', district: 'Copper Row', price: 20 },
  { name: 'Marquee Theatre', district: 'Lanternside', price: 32 },
  { name: 'Lyrebird Telecom', district: 'Copper Row', price: 29 },
  { name: 'Ashbury Electric Company', district: 'Copper Row', price: 72 },
  { name: 'The Halcyon', district: 'Copper Row', price: 95 },
]
const merchants = [
  ...businesses.map((b) => ({ name: b.name, district: b.district, price: b.price })),
  ...CITY_MERCHANTS,
]

// ---------------------------------------------------------------- tables

type Value = string | number | null
type Row = Value[]
const files = new Map<string, { schema: string; columns: string[]; rows: Row[] }>()
function table(source: string, name: string, schema: string, columns: string[], rows: Row[]) {
  files.set(`${source}__${name}`, { schema: schema.trim(), columns, rows })
}

// ------------------------------------------------ Ashbury Police Department

const OFFICERS = Array.from({ length: 14 }, newName)

/** Each kind of incident: how often, when it is reported, and what the patrol wrote. */
const INCIDENTS: {
  type: string
  weight: number
  hours: [number, number]
  summaries: ((place: string) => string)[]
}[] = [
  {
    type: 'burglary',
    weight: 20,
    hours: [6, 11],
    summaries: [
      () => 'Back door forced overnight; jewellery and cash taken from the bedroom.',
      () => 'Ground-floor window broken; wireless set and a fur coat missing.',
      (p) => `Till at ${p} emptied after closing; no sign of forced entry.`,
      () => 'Lock on the coal-hole door snapped; silverware gone from the dining room.',
      (p) => `Storeroom at ${p} broken into through the skylight; stock taken.`,
      () => 'Tenant returned from a weekend away to find the flat ransacked.',
      () => 'Garden shed forced; two bicycles and a toolbox taken.',
    ],
  },
  {
    type: 'theft',
    weight: 30,
    hours: [9, 22],
    summaries: [
      (p) => `Handbag taken from a table at ${p}.`,
      () => 'Bicycle taken from the railings outside the station.',
      () => 'Wallet lifted on a crowded tram; victim noticed at the next stop.',
      (p) => `Shoplifting at ${p}: two tins of tobacco and a bottle of gin.`,
      () => 'Car broken into; a briefcase taken from the back seat.',
      () => 'Washing taken from a line in a shared yard.',
      (p) => `Delivery van at ${p} left unlocked; two crates went missing.`,
      () => 'Coat with keys in the pocket taken from a cloakroom.',
    ],
  },
  {
    type: 'fraud',
    weight: 9,
    hours: [9, 17],
    summaries: [
      (p) => `${p} paid with a forged cheque.`,
      () => 'Bank card used after its owner reported it lost.',
      () => 'Invoices sent for roofing work that was never done.',
      () => 'Elderly resident talked into paying for a charity that does not exist.',
      (p) => `Counterfeit twenty-dollar notes passed at ${p}.`,
    ],
  },
  {
    type: 'vandalism',
    weight: 14,
    hours: [6, 12],
    summaries: [
      (p) => `Shopfront of ${p} spray-painted overnight.`,
      () => 'Tyres of three parked cars slashed in the street.',
      () => 'Bus shelter glass smashed.',
      () => 'Phone box receiver torn out.',
      (p) => `Bricks thrown through the windows of ${p}.`,
    ],
  },
  {
    type: 'disturbance',
    weight: 17,
    hours: [21, 27],
    summaries: [
      (p) => `Shouting match outside ${p} after closing.`,
      () => 'Neighbours complain of loud music past midnight.',
      () => 'Scuffle at a dockside card game; both men gone before the patrol arrived.',
      (p) => `Customer refused to leave ${p} and threw a glass.`,
      () => 'Domestic argument heard through the wall; resolved on attendance.',
    ],
  },
  {
    type: 'assault',
    weight: 6,
    hours: [20, 27],
    summaries: [
      (p) => `Man punched outside ${p}; cut above the eye, declined hospital.`,
      () => 'Taxi driver struck by a fare who would not pay.',
      () => 'Fight on the last tram; one taken to St Brigid’s with a broken wrist.',
    ],
  },
  {
    type: 'missing person',
    weight: 4,
    hours: [8, 20],
    summaries: [
      () => 'Lodger has not come home for two nights; rent left on the table.',
      () => 'Night porter failed to turn up for three shifts; landlady worried.',
      () => 'Teenager did not come home from school; found at a friend’s the next day.',
      () => 'Elderly man wandered from home; found on the ferry at midnight.',
    ],
  },
]
const incidentRows: Row[] = numbered(
  Array.from({ length: 96 }, (): Row => {
    const incident = weighted(INCIDENTS.map((i) => [i, i.weight] as const))
    const business = pick(businesses)
    const atBusiness = chance(0.4)
    const district = atBusiness ? business.district : homeDistrict()
    const address = atBusiness ? business.address : newAddress(district)
    return [
      0,
      fmtTime(onDay(seasonDay(), incident.hours[0], incident.hours[1])),
      incident.type,
      address,
      district,
      pick(incident.summaries)(business.name),
      pick(OFFICERS),
    ]
  }).sort(byTime(1)),
)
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
const CHARGE_FOR: Record<string, readonly string[]> = {
  burglary: ['burglary', 'receiving stolen goods'],
  theft: ['theft', 'theft', 'receiving stolen goods'],
  fraud: ['fraud', 'forgery'],
  vandalism: ['criminal damage'],
  disturbance: ['drunk and disorderly', 'breach of the peace'],
  assault: ['assault'],
}
const young = people.filter((p) => {
  const age = 2026 - yearOf(p.dob)
  return age >= 17 && age <= 50
})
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
  numbered(
    Array.from({ length: 62 }, (): Row => {
      const p = pick(young)
      const solvable = incidentRows.filter((r) => CHARGE_FOR[String(r[2])])
      const incident = chance(0.55) ? pick(solvable) : undefined
      const at = incident
        ? Date.parse(`${String(incident[1]).replace(' ', 'T')}Z`) +
          int(1, 96) * HOUR +
          int(0, 59) * MINUTE
        : onDay(seasonDay(), 18, 28)
      return [
        0,
        p.name,
        p.dob,
        fmtTime(Math.min(at, END)),
        incident
          ? pick(CHARGE_FOR[String(incident[2])])
          : pick([
              'drunk and disorderly',
              'theft',
              'criminal damage',
              'trespass',
              'assault',
              'breach of the peace',
            ]),
        incident ? (incident[4] as string) : p.district,
        incident ? (incident[0] as number) : null,
      ]
    }).sort(byTime(3)),
  ),
)

// ------------------------------------------------ Bellmont Motor Registry

const usedPlates = new Set<string>()
function newPlate(code = weighted(PLATE_CODES)): string {
  for (;;) {
    const plate = `${code}-${pad(int(0, 9999), 4)}`
    if (!usedPlates.has(plate)) {
      usedPlates.add(plate)
      return plate
    }
  }
}
interface Registered {
  plate: string
  vehicle: Vehicle
  colour: string
  year: number
  owner: string
  person?: Person
}
const drivers = people.filter((p) => p.driver)
const vans = businesses.filter((b) =>
  [
    'garage',
    'removals',
    'courier',
    'grocer',
    'printer',
    'hardware',
    'butcher',
    'bakery',
    'locksmith',
  ].includes(b.kind),
)
/** Newer cars are more common than old ones. */
const modelYear = () => Math.max(1994, 2026 - Math.min(32, Math.round(skewed(7, 0.6))))
const registered: Registered[] = [
  ...drivers.map((p): Registered => ({
    plate: newPlate(),
    vehicle: chance(0.85) ? pick(CARS) : pick(VEHICLES),
    colour: weighted(COLOURS),
    year: modelYear(),
    owner: p.name,
    person: p,
  })),
  ...vans.flatMap((b: Business) =>
    Array.from(
      { length: b.kind === 'removals' || b.kind === 'courier' ? int(2, 3) : 1 },
      (): Registered => ({
        plate: newPlate('ASH'),
        vehicle: pick(WORK_VEHICLES),
        colour: weighted([
          ['white', 40],
          ['grey', 15],
          ['blue', 12],
          ['green', 10],
          ['maroon', 8],
          ['yellow', 6],
          ['black', 9],
        ] as const),
        year: modelYear(),
        owner: b.name,
      }),
    ),
  ),
]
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
  [...registered]
    .sort((a, b) => a.plate.localeCompare(b.plate))
    .map((v) => [v.plate, v.vehicle[0], v.vehicle[1], v.vehicle[2], v.colour, v.year, v.owner]),
)
const licenceHolders = [
  ...drivers,
  ...sample(
    people.filter((p) => !p.driver && 2026 - yearOf(p.dob) >= 18),
    50,
  ),
]
const licenceNos = unique(licenceHolders.length, () => `BL-${pad(int(100000, 999999), 6)}`)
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
  licenceHolders
    .map((p, i): Row => [
      licenceNos[i],
      p.name,
      p.dob,
      p.address,
      Math.round(152 + random() * 22 + random() * 22),
      weighted(EYES),
      // Licences are renewed every ten years: issued within the last ten, never before they were 17.
      pastDate(Math.max(yearOf(p.dob) + 17, 2016), 2026),
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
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
  numbered(
    // Old cars and vans with easy locks go most; found missing in the morning.
    sample(
      registered.filter((v) => v.year < 2018 || v.vehicle[2] !== 'car'),
      58,
    )
      .map((v): Row => {
        const at = onDay(seasonDay(), 6, 12)
        const street = v.person
          ? v.person.address.replace(/^(Flat \w+, )?\d+ /, '')
          : pick(DISTRICTS[pick(DISTRICT_NAMES)].streets)
        return [
          0,
          v.plate,
          fmtTime(at),
          v.owner,
          street,
          at < END - 21 * DAY && chance(0.5) ? 'recovered' : 'open',
        ]
      })
      .sort(byTime(2)),
  ),
)

// ------------------------------------------------ Ashbury Civic Registry

const residents = people.slice(0, 240)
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
  residents.map((p, i) => [
    i + 1,
    p.name,
    p.dob,
    p.address,
    p.district,
    p.phone,
    p.occupation,
    pastDate(Math.max(yearOf(p.dob) + 18, 1968), 2026),
  ]),
)
/** What a property costs, by district: Highcliff dear, the docks cheap. */
const PRICE: Record<string, number> = {
  Saltgate: 95_000,
  'Old Town': 160_000,
  'Copper Row': 420_000,
  Highcliff: 780_000,
  Northgate: 110_000,
  Lanternside: 210_000,
  'Little Candela': 140_000,
}
const homeowners = sample(
  people.filter((p) => !p.address.startsWith('Flat') && 2026 - yearOf(p.dob) >= 30),
  70,
)
const propertyRows: Row[] = [
  ...homeowners.map((p): Row => [
    p.address,
    p.district,
    'home',
    p.name,
    pastDate(Math.max(yearOf(p.dob) + 25, 1972), 2026),
    Math.round(skewed(PRICE[p.district], 0.3) / 1000) * 1000,
  ]),
  ...businesses.slice(0, 40).map((b): Row => {
    const use = ['removals', 'courier', 'printer'].includes(b.kind)
      ? 'warehouse'
      : pick(['shop', 'shop', 'shop', 'office'])
    return [
      b.address,
      b.district,
      use,
      chance(0.7) ? b.owner : pick(homeowners).name,
      pastDate(1970, 2026),
      Math.round(skewed(PRICE[b.district] * (use === 'warehouse' ? 1.6 : 1.2), 0.3) / 1000) * 1000,
    ]
  }),
].sort(
  (a, b) => String(a[1]).localeCompare(String(b[1])) || String(a[0]).localeCompare(String(b[0])),
)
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
  [...businesses]
    .sort((a, b) => a.registeredOn.localeCompare(b.registeredOn))
    .map((b, i) => [i + 1, b.name, b.kind, b.address, b.district, b.owner, b.registeredOn]),
)

// ------------------------------------------------ Bellmont National Bank

interface Account {
  no: string
  holder: string
  address: string
  phone: string
  type: 'personal' | 'business'
  person?: Person
}
const accountNo = () => `${pad(int(1000, 9999), 4)}-${pad(int(0, 9999), 4)}`
const accountNos = unique(130, accountNo)
const accounts: Account[] = [
  ...sample(people, 100).map((p, i): Account => ({
    no: accountNos[i],
    holder: p.name,
    address: p.address,
    phone: p.phone,
    type: 'personal',
    person: p,
  })),
  ...sample(businesses, 30).map((b, i): Account => ({
    no: accountNos[100 + i],
    holder: b.name,
    address: b.address,
    phone: b.phone,
    type: 'business',
  })),
]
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
  accounts.map((a) => [
    a.no,
    a.holder,
    a.address,
    a.phone,
    pastDate(a.person ? Math.max(yearOf(a.person.dob) + 18, 1985) : 1985, 2026),
    a.type,
  ]),
)
/** The bank's statement covers the last months of the season. */
const BANK_FROM = Date.UTC(2026, 10, 1) // 2026-11-01
const bankRows: Row[] = []
const personal = accounts.filter((a) => a.type === 'personal')
// Wages on the 25th (or the Friday before), pensions on the 1st, for a share of the accounts.
const salaried = sample(
  personal.filter((a) => a.person && a.person.occupation !== 'student'),
  28,
)
const PAY: Record<string, number> = { retired: 640, unemployed: 210 }
for (const a of salaried) {
  const pay = money(skewed(PAY[a.person!.occupation] ?? 1450, 0.25))
  for (let m = 10; m <= 13; m++) {
    const retired = a.person!.occupation === 'retired' || a.person!.occupation === 'unemployed'
    // Christmas Day falls on a payday this year: wages go in the working day before.
    let day = Date.UTC(2026, m, retired ? 1 : m === 11 ? 24 : 25)
    while (isWeekend(day)) day -= DAY
    if (day < BANK_FROM || day > END) continue
    bankRows.push([0, a.no, fmtTime(onDay(day, 5, 7)), 'deposit', null, pay, null])
  }
}
// Card payments, mostly near home or work.
for (let i = 0; i < 220; i++) {
  const a = pick(accounts)
  const near = a.person ? [a.person.district, a.person.works] : DISTRICT_NAMES
  const local = merchants.filter((m) => near.includes(m.district))
  const m = chance(0.8) && local.length ? pick(local) : pick(merchants)
  bankRows.push([
    0,
    a.no,
    fmtTime(onDay(seasonDay(false, BANK_FROM), 8, 22)),
    'card',
    m.name,
    -money(Math.max(1.5, skewed(m.price, 0.45))),
    null,
  ])
}
// Cash from the machine, in round sums.
for (let i = 0; i < 60; i++) {
  bankRows.push([
    0,
    pick(personal).no,
    fmtTime(onDay(seasonDay(false, BANK_FROM), 7, 24)),
    'atm',
    null,
    -weighted([
      [20, 25],
      [40, 20],
      [50, 15],
      [60, 10],
      [100, 15],
      [200, 8],
      [300, 3],
    ] as const),
    null,
  ])
}
// Rent and other transfers between accounts, both legs shown.
for (let i = 0; i < 30; i++) {
  const [from, to] = sample(accounts, 2)
  const amount = money(chance(0.5) ? skewed(450, 0.3) : skewed(120, 0.8))
  const at = onDay(seasonDay(true, BANK_FROM), 9, 17)
  bankRows.push([0, from.no, fmtTime(at), 'transfer', null, -amount, to.no])
  bankRows.push([0, to.no, fmtTime(at + int(0, 2) * MINUTE), 'transfer', null, amount, from.no])
}
// Shops bank the day's takings.
for (let i = 0; i < 40; i++) {
  const a = pick(accounts.filter((x) => x.type === 'business'))
  bankRows.push([
    0,
    a.no,
    fmtTime(onDay(seasonDay(true, BANK_FROM), 15, 17)),
    'deposit',
    null,
    money(skewed(900, 0.5)),
    null,
  ])
}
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
  numbered(bankRows.sort(byTime(2))),
)

// ------------------------------------------------ Meridian Trust

// An old private bank: old money, old clients, cheques and safe deposit boxes.
const wealthy = people.filter(
  (p) => ['Highcliff', 'Copper Row'].includes(p.district) || 2026 - yearOf(p.dob) >= 55,
)
const clients = sample(wealthy, 64).map((p, i) => ({
  no: `MT-${10000 + int(0, 899) + i * 120}`,
  person: p,
  box: chance(0.45),
  nextCheque: int(100, 900),
  bnb: accounts.find((a) => a.person === p)?.no ?? pick(accountNos),
}))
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
  clients.map((c) => [
    c.no,
    c.person.name,
    c.person.address,
    pastDate(Math.max(yearOf(c.person.dob) + 21, 1958), 2026),
  ]),
)
const ledgerRows: Row[] = []
for (const c of clients) {
  // Safe deposit boxes are billed on the first working day of the quarter.
  if (c.box)
    for (const quarter of [Date.UTC(2026, 9, 1), Date.UTC(2027, 0, 4)])
      ledgerRows.push([
        0,
        c.no,
        fmtTime(onDay(quarter, 9, 10)),
        'Safe deposit box, quarterly fee',
        45,
        0,
      ])
  // Interest at the end of each month, on balances worth paying it on.
  if (chance(0.3))
    for (const month of [Date.UTC(2026, 9, 30), Date.UTC(2026, 11, 31), Date.UTC(2027, 1, 26)])
      ledgerRows.push([
        0,
        c.no,
        fmtTime(onDay(month, 16, 17)),
        'Interest',
        0,
        money(skewed(38, 0.6)),
      ])
  // Money in from the client's account at the big bank, and cheques out, numbered in order.
  for (let i = int(0, 2); i > 0; i--)
    ledgerRows.push([
      0,
      c.no,
      fmtTime(onDay(seasonDay(true), 9, 16)),
      `Transfer from BNB ${c.bnb}`,
      0,
      money(skewed(2400, 0.7)),
    ])
  const cheques = int(0, 3)
  const days = Array.from({ length: cheques }, () => seasonDay(true)).sort((a, b) => a - b)
  for (const day of days)
    ledgerRows.push([
      0,
      c.no,
      fmtTime(onDay(day, 9, 16)),
      `${chance(0.2) ? 'Bearer cheque' : 'Cheque'} no. ${pad(c.nextCheque++, 6)}`,
      money(skewed(650, 0.8)),
      0,
    ])
}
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
  numbered(ledgerRows.sort(byTime(2))),
)

// ------------------------------------------------ Lyrebird Telecom

const subscribers = people.slice(40, 250)
const byPhone = new Map(subscribers.map((p) => [p.phone, p]))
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
    2026 - yearOf(p.dob) < 25 || chance(0.2) ? 'prepaid' : 'contract',
    pastDate(Math.max(yearOf(p.dob) + 16, 2004), 2026),
  ]),
)
// Everyone rings the same few people: family, friends, the people they work with.
const contacts = new Map<string, string[]>()
for (const p of subscribers) {
  const neighbours = subscribers.filter(
    (q) => q !== p && (q.district === p.district || q.works === p.works),
  )
  contacts.set(
    p.phone,
    sample(neighbours.length >= 4 ? neighbours : subscribers.filter((q) => q !== p), int(2, 5)).map(
      (q) => q.phone,
    ),
  )
}
const talkative = sample(subscribers, 120)
function conversation(): [string, string] {
  const a = pick(talkative).phone
  const b = chance(0.85) ? pick(contacts.get(a)!) : pick(subscribers).phone
  return b === a ? conversation() : [a, b]
}
/** Calls come in the evening more than the morning, and hardly at all in the small hours. */
const callHour = () =>
  weighted([
    [[7, 9], 8],
    [[9, 12], 18],
    [[12, 14], 14],
    [[14, 17], 18],
    [[17, 20], 24],
    [[20, 23], 15],
    [[23, 26], 3],
  ] as const)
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
  numbered(
    Array.from({ length: 460 }, (): Row => {
      const [from, to] = callHour()
      return [
        0,
        ...conversation(),
        fmtTime(onDay(seasonDay(), from, to)),
        // Some ring out unanswered; most are a few minutes.
        chance(0.13) ? 0 : Math.max(4, Math.round(skewed(150, 0.9))),
      ]
    }).sort(byTime(3)),
  ),
)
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
  'Mum says come for Sunday lunch.',
  'Can you cover my shift tomorrow?',
  'Ferry’s cancelled, fog.',
  'The boiler’s gone again.',
  'Back by six.',
  'Don’t forget the dentist.',
  'Where did you park?',
  'Bring the receipts.',
  'Love you x',
  'Ok',
  'Yes',
  'No, Tuesday.',
  'Call you back in 5.',
  'Who won last night?',
  'Pay you back Friday.',
  'Lost my Sparrow card, can you lend me the fare?',
  'Doors open at 7.30.',
  'He’s asking for you at the bar.',
  'Landlord came round again.',
  'Pick the kids up?',
  'Parcel came for you.',
  'Saw your car outside the Halcyon?',
  'Need the van tomorrow early.',
  'Fish market at 5, coming?',
  'Heard about the jeweller’s?',
  'Keep it quiet for now.',
  'All sorted.',
  'Can’t talk, at work.',
  'Bring a coat, it’s freezing.',
  'Bus didn’t come, walking.',
  'Happy new year!',
  'Merry Christmas to you all.',
]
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
  numbered(
    Array.from({ length: 320 }, (): Row => {
      const [from, to] = callHour()
      const at = onDay(seasonDay(), from, to)
      const day = fmtDate(at).slice(5)
      // Christmas and New Year greetings on their own days.
      const body =
        day === '12-25'
          ? 'Merry Christmas to you all.'
          : day === '01-01'
            ? 'Happy new year!'
            : pick(TEXTS.slice(0, -2))
      return [0, ...conversation(), fmtTime(at), body]
    }).sort(byTime(3)),
  ),
)
const towers = DISTRICT_NAMES.flatMap((d) =>
  [1, 2, 3].map((n) => ({
    tower: `${d.replace(/\s/g, '').slice(0, 3).toUpperCase()}-${pad(n)}`,
    district: d,
  })),
)
const towerIn = (district: string) => pick(towers.filter((t) => t.district === district))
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
  numbered(
    Array.from({ length: 470 }, (): Row => {
      const p = byPhone.get(pick(talkative).phone)!
      const day = seasonDay()
      const at = onDay(day, 0, 24)
      const hour = new Date(at).getUTCHours()
      // At work in working hours on weekdays, at home at night, out and about otherwise.
      const district =
        !isWeekend(day) && hour >= 9 && hour < 17 && working.includes(p)
          ? p.works
          : hour < 7 || hour >= 23
            ? p.district
            : chance(0.6)
              ? p.district
              : homeDistrict()
      const t = towerIn(district)
      return [0, p.phone, fmtTime(at), t.tower, t.district]
    }).sort(byTime(2)),
  ),
)

// ------------------------------------------------ Ashbury Parking Authority

const OFFENCES = [
  [['expired meter', 25], 40],
  [['no parking zone', 40], 20],
  [['loading bay', 45], 12],
  [['double parked', 50], 10],
  [['blocking a driveway', 60], 8],
  [['disabled bay', 90], 4],
  [['taxi rank', 35], 6],
] as const
/** Wardens work the busy districts hardest. */
const WARDEN_DISTRICTS = [
  ['Copper Row', 30],
  ['Lanternside', 20],
  ['Old Town', 18],
  ['Saltgate', 10],
  ['Little Candela', 10],
  ['Northgate', 7],
  ['Highcliff', 5],
] as const
const visitorPlates = Array.from({ length: 20 }, () => newPlate(pick(['OSB', 'MRD', 'LKN', 'ASH'])))
const ticketRows: Row[] = Array.from({ length: 150 }, (): Row => {
  const district = weighted(WARDEN_DISTRICTS)
  const [offence, fine] = weighted<readonly [string, number]>(OFFENCES)
  // Lanternside's wardens work the evenings, when the theatres are full.
  const at =
    district === 'Lanternside' && chance(0.6)
      ? onDay(seasonDay(), 18, 23)
      : onDay(seasonDay(true), 8, 18)
  return [
    '',
    chance(0.88) ? pick(registered).plate : pick(visitorPlates),
    fmtTime(at),
    pick(DISTRICTS[district].streets),
    district,
    offence,
    fine,
  ]
}).sort(byTime(2))
// Tickets are numbered in the order they are written, with gaps for the city's other wardens' books.
let ticketNo = 204811
for (const row of ticketRows) {
  ticketNo += int(3, 40)
  row[0] = `PT-${ticketNo}`
}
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
  ticketRows,
)

// ------------------------------------------------ Bellmont Turnpike Authority

const GATES = [
  'Gate 1 Saltgate Spur',
  'Gate 2 Copper Row',
  'Gate 3 Northgate',
  'Gate 4 Highcliff Road',
  'Gate 5 Candela Line',
  'Gate 6 Harrington Road',
]
/** The gates a commuter from each district goes through, and which way is into town. */
const COMMUTE: Record<string, [string, string, string]> = {
  Highcliff: ['Gate 4 Highcliff Road', 'south', 'north'],
  Northgate: ['Gate 3 Northgate', 'south', 'north'],
  Saltgate: ['Gate 1 Saltgate Spur', 'east', 'west'],
  'Little Candela': ['Gate 5 Candela Line', 'west', 'east'],
}
const tollRows: Row[] = []
// Commuters: through the same gate into town in the morning and out again in the evening.
const commuters = registered.filter(
  (v) =>
    v.person &&
    COMMUTE[v.person.district] &&
    v.person.works !== v.person.district &&
    working.includes(v.person),
)
for (const v of sample(commuters, 24)) {
  const [gate, inward, outward] = COMMUTE[v.person!.district]
  for (let i = int(3, 6); i > 0; i--) {
    const day = seasonDay(true)
    tollRows.push([0, v.plate, gate, inward, fmtTime(onDay(day, 7, 9)), 'tag'])
    if (chance(0.9)) tollRows.push([0, v.plate, gate, outward, fmtTime(onDay(day, 17, 19)), 'tag'])
  }
}
// Everyone else: trips out of the city and lorries on the state roads, at any hour.
while (tollRows.length < 430) {
  const v = chance(0.75) ? pick(registered) : { plate: pick(visitorPlates) }
  tollRows.push([
    0,
    v.plate,
    pick(GATES),
    pick(['north', 'south', 'east', 'west']),
    fmtTime(
      onDay(
        seasonDay(),
        ...weighted<readonly [number, number]>([
          [[6, 10], 30],
          [[10, 16], 35],
          [[16, 20], 25],
          [[20, 30], 10],
        ] as const),
      ),
    ),
    chance(0.55) ? 'tag' : 'cash',
  ])
}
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
  numbered(tollRows.sort(byTime(4))),
)

// ------------------------------------------------ Ashbury Rapid Transit

const LINES: Record<string, readonly { station: string; district: string }[]> = {
  'Harbour Line': [
    { station: 'Quayside', district: 'Saltgate' },
    { station: 'Saltgate', district: 'Saltgate' },
    { station: 'Exchange Square', district: 'Copper Row' },
    { station: 'Old Town', district: 'Old Town' },
    { station: 'Footlights Square', district: 'Lanternside' },
  ],
  'Iron Line': [
    { station: 'Northgate', district: 'Northgate' },
    { station: 'Railway Terrace', district: 'Northgate' },
    { station: 'Exchange Square', district: 'Copper Row' },
    { station: 'Plaza Lane', district: 'Little Candela' },
    { station: 'Highcliff', district: 'Highcliff' },
  ],
  'Number 9 Bus': [
    { station: 'Mill Street', district: 'Northgate' },
    { station: 'Chandler Street', district: 'Old Town' },
    { station: 'Marquee Street', district: 'Lanternside' },
    { station: 'Cliffside Avenue', district: 'Highcliff' },
  ],
  'Number 14 Bus': [
    { station: 'Tidewater Road', district: 'Little Candela' },
    { station: 'Market Steps', district: 'Little Candela' },
    { station: 'Gull Street', district: 'Saltgate' },
    { station: 'Mint Street', district: 'Copper Row' },
  ],
}
const lineNames = Object.keys(LINES)
const riders = people.filter((p) => !p.driver)
const cards = unique(96, () => `SC-${pad(int(0, 9999), 4)}-${pad(int(0, 9999), 4)}`).map(
  (no, i) => ({
    no,
    // A quarter are bought with cash and never registered.
    holder: chance(0.25) ? null : riders[(i * 7) % riders.length],
  }),
)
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
  cards.map((c) => [c.no, c.holder?.name ?? null, pastDate(2014, 2026)]),
)
/** A line with a stop in each of two districts, and the two stops. */
function route(from: string, to: string): { line: string; a: string; b: string } | undefined {
  for (const line of sample(lineNames, lineNames.length)) {
    const a = LINES[line].find((s) => s.district === from)
    const b = LINES[line].find((s) => s.district === to && s !== a)
    if (a && b) return { line, a: a.station, b: b.station }
  }
  return undefined
}
const tapRows: Row[] = []
function journey(card: string, line: string, from: string, to: string, start: number) {
  tapRows.push([0, card, from, line, fmtTime(start), 'in'])
  tapRows.push([0, card, to, line, fmtTime(start + int(7, 32) * MINUTE + int(0, 59) * 1000), 'out'])
}
// Commuters: to work and back on weekdays, the same stops each time.
for (const c of cards.filter((c) => c.holder && working.includes(c.holder)).slice(0, 26)) {
  const r = route(c.holder!.district, c.holder!.works) ?? route(c.holder!.district, 'Copper Row')
  if (!r) continue
  for (let i = int(2, 4); i > 0; i--) {
    const day = seasonDay(true)
    journey(c.no, r.line, r.a, r.b, onDay(day, 7, 9))
    if (chance(0.85)) journey(c.no, r.line, r.b, r.a, onDay(day, 17, 19))
  }
}
// Everyone else: a trip now and then.
while (tapRows.length < 440) {
  const line = pick(lineNames)
  const [a, b] = sample(LINES[line], 2)
  journey(pick(cards).no, line, a.station, b.station, onDay(seasonDay(), 6, 23))
}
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
  numbered(tapRows.sort(byTime(4))),
)

// ------------------------------------------------ The Halcyon

// Mostly visitors from out of town, now and then a local treating themselves.
const bookings = unique(78, () => `HAL-${int(10000, 99999)}`)
  .map((no) => {
    const checkIn = onDay(seasonDay(), 14, 22, false)
    const nights = weighted([
      [1, 35],
      [2, 30],
      [3, 18],
      [4, 10],
      [6, 5],
      [9, 2],
    ] as const)
    const checkOut =
      checkIn - (checkIn % DAY) + nights * DAY + int(7, 11) * HOUR + int(0, 59) * MINUTE
    const floor = int(2, 9)
    return {
      no,
      guest: chance(0.8) ? newName() : pick(people).name,
      // The ninth floor is suites.
      room: floor * 100 + (floor === 9 ? int(1, 6) : int(1, 28)),
      checkIn,
      checkOut,
      card: '',
    }
  })
  .sort((a, b) => a.checkIn - b.checkIn)
const keyCards = unique(bookings.length, () => `KC-${pad(int(0, 9999), 4)}`)
bookings.forEach((b, i) => (b.card = keyCards[i]))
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
  bookings.map((b) => [
    b.no,
    b.guest,
    b.room,
    fmtTime(b.checkIn),
    fmtTime(b.checkOut),
    chance(0.82) ? 'card' : 'cash',
  ]),
)
const keyRows: Row[] = []
for (const b of bookings) {
  // Up in the lift and into the room on arrival, then in and out each day of the stay.
  const arrive = b.checkIn + int(5, 25) * MINUTE + int(0, 59) * 1000
  keyRows.push([0, b.room, b.card, 'lift', fmtTime(arrive)])
  keyRows.push([0, b.room, b.card, 'room', fmtTime(arrive + int(60, 200) * 1000)])
  for (let day = b.checkIn - (b.checkIn % DAY) + DAY; day < b.checkOut - 12 * HOUR; day += DAY) {
    if (chance(0.25)) keyRows.push([0, b.room, b.card, 'pool', fmtTime(onDay(day, 7, 10))])
    if (chance(0.7)) {
      const back = onDay(day, 17, 26)
      keyRows.push([0, b.room, b.card, 'lift', fmtTime(back)])
      keyRows.push([0, b.room, b.card, 'room', fmtTime(back + int(60, 200) * 1000)])
    }
  }
  // Very rarely a guest's card opens the service door: a mistake, or something to look into.
  if (chance(0.04))
    keyRows.push([
      0,
      b.room,
      b.card,
      'service',
      fmtTime(onDay(b.checkIn - (b.checkIn % DAY), 23, 27)),
    ])
}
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
  numbered(keyRows.sort(byTime(4))),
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
// Within what the case validator accepts.
for (const [key, { rows }] of files)
  if (rows.length < 50 || rows.length > 500)
    throw new Error(`${key}: ${rows.length} rows, keep it 50 to 500`)

await rm(OUT_DIR, { recursive: true, force: true })
await mkdir(OUT_DIR, { recursive: true })
for (const [key, { schema, columns, rows }] of files) {
  const name = /CREATE TABLE (\w+)/.exec(schema)![1]
  const body = rows.map((row) => `  (${row.map(sqlValue).join(', ')})`).join(',\n')
  const text = `-- Stand-in data: generated by scripts/world/filler.ts (pnpm world:filler). Do not edit by hand.\n${schema}\n\nINSERT INTO ${name} (${columns.join(', ')}) VALUES\n${body};\n`
  await writeFile(path.join(OUT_DIR, `${key}.sql`), text)
}
console.log(
  `[world] wrote ${files.size} stand-in tables to ${path.relative(process.cwd(), OUT_DIR)}: ${[...files].map(([k, f]) => `${k.split('__')[1]} ${f.rows.length}`).join(', ')}`,
)
