// @vitest-environment node
import { existsSync } from 'node:fs'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CaseBundle, Schedule } from '../../src/case/types.ts'
import { checkAnswer } from '../../src/lib/answers.ts'
import { decodeSolution } from '../../src/lib/solution.ts'
import {
  compileCases,
  FILLER_DIR,
  splitSolutionSql,
  writeCases,
  type CompileResult,
} from './compile.ts'

const TEMPLATE = path.resolve(import.meta.dirname, '../../cases/_template')

let casesDir: string

beforeEach(async () => {
  casesDir = await mkdtemp(path.join(tmpdir(), 'cluery-cases-'))
})

afterEach(async () => {
  await rm(casesDir, { recursive: true, force: true })
})

/** Copy the template to `cases/<folder>` with its id, number and date set to match. */
async function addCase(folder: string, number = 1): Promise<string> {
  const dir = path.join(casesDir, folder)
  await cp(TEMPLATE, dir, { recursive: true })
  const [, date, id] = /^(?:(\d{4}-\d{2}-\d{2})|draft)-(.+)$/.exec(folder)!
  await edit(dir, 'case.yaml', (yaml) => {
    let out = yaml.replace(/^id: \S+/m, `id: ${id}`).replace(/^number: \d+/m, `number: ${number}`)
    if (date) out = out.replace(/^# date: .*$/m, `date: ${date}`)
    return out
  })
  return dir
}

async function edit(dir: string, file: string, change: (text: string) => string) {
  const full = path.join(dir, file)
  await writeFile(full, change(await readFile(full, 'utf8')))
}

function errors(result: CompileResult): string[] {
  return result.issues.filter((i) => i.level === 'error').map((i) => i.message)
}

function warnings(result: CompileResult): string[] {
  return result.issues.filter((i) => i.level === 'warning').map((i) => i.message)
}

/** The first row of a stand-in table, as its column values. */
async function firstFillerRow(file: string): Promise<string[]> {
  const text = await readFile(path.join(FILLER_DIR, file), 'utf8')
  const row = /^  \((.*)\),?$/m.exec(text)![1]
  return [...row.matchAll(/'((?:[^']|'')*)'|([^,\s]+)/g)].map((m) => m[1] ?? m[2])
}

describe('compileCases: organisations and stand-in data', () => {
  it('fills the regular tables a case does not supply with stand-in data', async () => {
    await addCase('2027-01-04-template-copy')
    const { bundle } = (await compileCases(casesDir)).cases[0]!
    const tables = (id: string) => bundle.sources.find((s) => s.id === id)!.tables
    // The case's own table first, then the organisation's other tables.
    expect(tables('civic-registry').map((t) => t.name)).toEqual([
      'residents',
      'properties',
      'businesses',
    ])
    expect(tables('lyrebird').map((t) => t.name)).toEqual([
      'calls',
      'subscribers',
      'texts',
      'tower_pings',
    ])
    // An organisation the case doesn't use is open, with its usual blurb and stand-in tables.
    const halcyon = bundle.sources.find((s) => s.id === 'halcyon')!
    expect(halcyon).toMatchObject({ name: 'The Halcyon', requiresWarrant: false })
    expect(halcyon.tables.map((t) => t.name)).toEqual(['guests', 'key_card_log'])
    expect(halcyon.tables[0]!.sql).toMatch(/^CREATE TABLE guests[\s\S]*INSERT INTO guests/)
  })

  it('drops stand-in rows that share a key with the case data', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    const [phone, name] = await firstFillerRow('lyrebird__subscribers.sql')
    await edit(
      dir,
      'data/civic-registry__residents.sql',
      (sql) =>
        `${sql}\nINSERT INTO residents (id, full_name, address, phone) VALUES (6, '${name!.replace(/'/g, "''")}', '1 Test Row', '555-0000');\n`,
    )
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])
    const subscribers = result.cases[0]!.bundle.sources.find(
      (s) => s.id === 'lyrebird',
    )!.tables.find((t) => t.name === 'subscribers')!
    expect(subscribers.sql).not.toContain(`'${phone}'`)
    expect(subscribers.sql).toContain('INSERT INTO subscribers')
  })

  it('keeps regular organisations to their name and tables', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await edit(dir, 'case.yaml', (yaml) =>
      yaml.replace('name: Lyrebird Telecom', 'name: Lyrebird Phones'),
    )
    expect(errors(await compileCases(casesDir))).toContain(
      'source "lyrebird" is a regular organisation: its name is "Lyrebird Telecom"',
    )
  })

  it("won't let a one-off business take a regular table's name", async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await edit(dir, 'case.yaml', (yaml) =>
      yaml
        .replace(
          '  - id: lyrebird\n    name: Lyrebird Telecom',
          '  - id: corner-phones\n    name: Corner Phones',
        )
        .replace('unlocks: [lyrebird]', 'unlocks: [corner-phones]'),
    )
    await rm(path.join(dir, 'data/lyrebird__calls.sql'))
    await writeFile(
      path.join(dir, 'data/corner-phones__calls.sql'),
      'CREATE TABLE calls (caller TEXT);',
    )
    expect(errors(await compileCases(casesDir))).toContain(
      'table "calls" belongs to a regular organisation: give "corner-phones"\'s table another name',
    )
  })
})

describe('compileCases: the bureau', () => {
  const bureau = (result: CompileResult) => result.cases[0]!.bundle.sources[0]!
  const rows = (sql: string) => (sql.match(/\n {2}\(/g) ?? []).length

  it("puts the bureau's files first, on file, with the case's own and the bureau-wide rows", async () => {
    await addCase('2027-01-04-template-copy')
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])
    const bbi = bureau(result)
    expect(bbi).toMatchObject({ id: 'bbi', onFile: true, requiresWarrant: false })
    expect(bbi.tables.map((t) => t.name)).toEqual([
      'persons_of_interest',
      'evidence_log',
      'known_offenders',
      'agents',
      'warrants',
    ])
    const sql = (name: string) => bbi.tables.find((t) => t.name === name)!.sql
    expect(sql('persons_of_interest')).toContain("'Ida Marsh'")
    expect(rows(sql('evidence_log'))).toBe(0) // the template has none
    expect(rows(sql('known_offenders'))).toBeGreaterThan(0)
    expect(rows(sql('warrants'))).toBe(0)
    expect(warnings(result)).toContain(
      "no data/bbi__evidence_log.sql: the bureau's evidence_log table will be empty",
    )
  })

  it('lets a case add rows to the bureau-wide tables', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    const before = rows(bureau(await compileCases(casesDir)).tables[2]!.sql)
    await writeFile(
      path.join(dir, 'data/bbi__known_offenders.sql'),
      "INSERT INTO known_offenders (id, full_name, alias, dob, last_address, record) VALUES\n  (900, 'Wilf Test', NULL, '1970-01-01', '1 Test Row', 'Testing.');",
    )
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])
    const offenders = bureau(result).tables.find((t) => t.name === 'known_offenders')!.sql
    expect(rows(offenders)).toBe(before + 1)
    expect(offenders).toContain("'Wilf Test'")
  })

  it('refuses a CREATE TABLE in rows added to a bureau-wide table', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await writeFile(path.join(dir, 'data/bbi__agents.sql'), 'CREATE TABLE agents (x TEXT);')
    expect(errors(await compileCases(casesDir))).toContain(
      "data/bbi__agents.sql adds rows to the bureau's agents: INSERTs only, no CREATE TABLE",
    )
  })

  it('refuses bureau files the case may not supply', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await writeFile(path.join(dir, 'data/bbi__warrants.sql'), 'CREATE TABLE warrants (x TEXT);')
    await writeFile(path.join(dir, 'data/bbi__diary.sql'), 'CREATE TABLE diary (x TEXT);')
    const found = errors(await compileCases(casesDir))
    expect(found).toContain(
      'data/bbi__warrants.sql: warrants starts empty in every case; the game fills it as you play',
    )
    expect(found).toContain(
      'data/bbi__diary.sql: the bureau has no table "diary" (see docs/WORLD.md)',
    )
  })

  it("won't list the bureau as a source, or let a one-off take a bureau table's name", async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await edit(dir, 'case.yaml', (yaml) =>
      yaml.replace(
        'sources: # organisations in the Records Request app; table names are unique across all sources\n',
        'sources: # organisations in the Records Request app; table names are unique across all sources\n  - id: bbi\n    name: Bellmont Bureau of Investigation\n    blurb: Us.\n    tables: [notes]\n  - id: gossip-bureau\n    name: Gossip Bureau\n    blurb: Them.\n    tables: [agents]\n',
      ),
    )
    await writeFile(
      path.join(dir, 'data/gossip-bureau__agents.sql'),
      'CREATE TABLE agents (x TEXT);',
    )
    const found = errors(await compileCases(casesDir))
    expect(found).toContainEqual(expect.stringContaining('"bbi" is the bureau'))
    expect(found).toContain(
      'table "agents" belongs to the bureau: give "gossip-bureau"\'s table another name',
    )
  })

  it('lets solutions use the bureau files from the start', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await edit(dir, 'solution.sql', (sql) =>
      sql.replace(
        "SELECT phone FROM residents WHERE full_name = 'Ida Marsh';",
        "SELECT r.phone FROM residents AS r JOIN persons_of_interest AS p ON p.full_name = r.full_name WHERE p.role = 'missing';",
      ),
    )
    await edit(dir, 'solution.md', (t) =>
      t.replace("at: full_name = 'Ida Marsh'", "at: p.role = 'missing'"),
    )
    expect(errors(await compileCases(casesDir))).toEqual([])
  })
})

describe('compileCases', () => {
  it('compiles the template without errors', async () => {
    await addCase('2027-01-04-template-copy')
    const result = await compileCases(casesDir)

    expect(errors(result)).toEqual([])
    expect(result.cases).toHaveLength(1)
    const { bundle } = result.cases[0]!
    expect(bundle.id).toBe('template-copy')
    expect(bundle.date).toBe('2027-01-04')
    // Every regular organisation, in directory order; the case's own warrant stays.
    expect(bundle.sources.map((s) => [s.id, s.requiresWarrant])).toEqual([
      ['bbi', false],
      ['civic-registry', false],
      ['parking-authority', false],
      ['apd', false],
      ['art', false],
      ['motor-registry', false],
      ['bellmont-national', false],
      ['turnpike', false],
      ['halcyon', false],
      ['lyrebird', true],
      ['meridian-trust', false],
    ])
    expect(bundle.sources[1]!.tables[0]!.sql).toContain('CREATE TABLE residents')
    expect(bundle.evidence).toEqual([
      expect.objectContaining({
        id: 'bag-charger',
        title: 'Phone charger, white, cable cut',
        kind: 'bag',
        tag: {
          found: 'Bedroom wall socket, 14 Coldwater Lane',
          foundAt: '09:40, 5 January 2027',
          baggedBy: 'PC Halloran',
        },
      }),
    ])
    expect(warnings(result)).toContain(
      'evidence/01-bag-charger.md: no picture of the item (01-bag-charger.png); a placeholder is shown',
    )
    expect(result.schedule.cases.map((c) => c.id)).toEqual(['template-copy'])
  })

  it('ships answer hashes that the game can check, and no solution in the bundle', async () => {
    await addCase('2027-01-04-template-copy')
    const { bundle } = (await compileCases(casesDir)).cases[0]!
    const main = bundle.objectives.find((o) => o.id === 'main')!

    expect(main.answerHashes).toEqual([expect.stringMatching(/^sha256:[0-9a-f]{64}$/)])
    expect(await checkAnswer(bundle.id, main, 'lena  HART')).toBe('correct')
    expect(await checkAnswer(bundle.id, main, 'Bram Ostrowski')).toBe('wrong')
    const json = JSON.stringify(bundle)
    expect(json).not.toContain('enough for a warrant') // solution.md write-up
    expect(json).not.toContain('ORDER BY c.started_at DESC') // solution.sql
  })

  it('lists the outside tables the solution needs, and no others', async () => {
    const dir = await addCase('2027-01-04-template-copy')
    await edit(dir, 'solution.sql', (sql) => `${sql}\n-- not needed: FROM persons_of_interest\n`)
    const { bundle } = (await compileCases(casesDir)).cases[0]!
    expect(bundle.keyTables.toSorted()).toEqual(['calls', 'residents'])
  })

  it('leaves drafts out unless asked', async () => {
    await addCase('draft-template-copy')
    expect((await compileCases(casesDir)).cases).toHaveLength(0)
    const withDrafts = await compileCases(casesDir, { includeDrafts: true })
    expect(withDrafts.cases.map((c) => c.bundle.date)).toEqual([null])
  })

  it('refuses a date that is not a Monday', async () => {
    await addCase('2027-01-05-tuesday')
    const { cases, issues } = await compileCases(casesDir)
    expect(cases).toHaveLength(0)
    expect(issues.map((i) => i.message)).toContain(
      'date 2027-01-05 is not a Monday: a case comes out on a Monday and runs all week',
    )
  })

  it('warns about small tables and a schedule gap', async () => {
    await addCase('2027-01-04-first', 1)
    await addCase('2027-01-25-second', 2)
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])
    expect(warnings(result)).toContain(
      'schedule gap: no new case for 2 week(s) between 2027-01-04 and 2027-01-25',
    )
    expect(warnings(result)).toContain('table "residents" has 5 rows (aim for 50 to 500)')
  })

  it('rejects ids, numbers and dates used twice', async () => {
    await addCase('2027-01-04-first', 7)
    const dir = await addCase('2027-01-11-second', 7)
    await edit(dir, 'case.yaml', (y) => y.replace('id: second', 'id: first'))
    const result = await compileCases(casesDir)
    expect(errors(result)).toContain('id "first" must match the folder name ("second")')

    await rm(dir, { recursive: true })
    await addCase('2027-01-11-second', 7)
    expect(errors(await compileCases(casesDir))).toContain(
      'case number 7 is also used by 2027-01-04-first',
    )
  })

  it.each([
    [
      'a solution.md answer that the query does not return',
      (dir: string) =>
        edit(dir, 'solution.md', (t) => t.replace('main: Lena Hart', 'main: Tomas Vey')),
      `solution.sql "main" returns "Lena Hart" but solution.md's answer is different (normalised: "lena hart")`,
    ],
    [
      'a query that returns more than one row',
      (dir: string) => edit(dir, 'solution.sql', (t) => t.replace('LIMIT 1;', ';')),
      `solution.sql "main" must return exactly one row, got 2: the answer isn't unique`,
    ],
    [
      'a query that returns two columns',
      (dir: string) =>
        edit(dir, 'solution.sql', (t) => t.replace('SELECT phone', 'SELECT phone, address')),
      'solution.sql "phone" must return one column (the answer), got 2',
    ],
    [
      'a checkpoint that needs the source it unlocks',
      async (dir: string) => {
        await edit(dir, 'solution.sql', (t) =>
          t.replace(
            "SELECT phone FROM residents WHERE full_name = 'Ida Marsh';",
            'SELECT caller FROM calls WHERE id = 1;',
          ),
        )
        await edit(dir, 'solution.md', (t) =>
          t.replace("at: full_name = 'Ida Marsh'", 'at: id = 1'),
        )
      },
      `objective "phone" can't be solved: it needs table "calls" from source "lyrebird", which is never unlocked before it`,
    ],
    [
      'a warrant source nothing unlocks',
      (dir: string) =>
        edit(dir, 'case.yaml', (t) => t.replace('unlocks: [lyrebird]', 'unlocks: []')),
      'source "lyrebird" requires a warrant but no objective unlocks it',
    ],
    [
      'an unknown key in case.yaml',
      (dir: string) =>
        edit(dir, 'case.yaml', (t) =>
          t.replace('accept: name', 'accept: name\n    answer_hash: x'),
        ),
      'case.yaml: objectives.1: Unrecognized key: "answer_hash"',
    ],
    [
      'an unknown SQL concept',
      (dir: string) =>
        edit(dir, 'case.yaml', (t) => t.replace('concepts: [select,', 'concepts: [selekt,')),
      expect.stringContaining('case.yaml: concepts.0:'),
    ],
    [
      'a missing data file',
      (dir: string) => rm(path.join(dir, 'data', 'lyrebird__calls.sql')),
      'missing data file data/lyrebird__calls.sql',
    ],
    [
      'a data file that is not listed',
      (dir: string) =>
        writeFile(
          path.join(dir, 'data', 'lyrebird__towers.sql'),
          'CREATE TABLE towers (id INTEGER);',
        ),
      'data/lyrebird__towers.sql: table "towers" is not listed under source "lyrebird" in case.yaml',
    ],
    [
      'a data file that creates the wrong table',
      (dir: string) =>
        edit(dir, 'data/lyrebird__calls.sql', (t) =>
          t.replace('CREATE TABLE calls', 'CREATE TABLE call_log'),
        ),
      expect.stringMatching(/^data\/lyrebird__calls\.sql fails to load: no such table: calls/),
    ],
    [
      'a data file with broken SQL',
      (dir: string) =>
        edit(dir, 'data/civic-registry__residents.sql', (t) => t.replace('VALUES', 'VALUE')),
      expect.stringMatching(/^data\/civic-registry__residents\.sql fails to load:/),
    ],
    [
      'an answer that is not a valid date',
      (dir: string) =>
        edit(dir, 'case.yaml', (t) => t.replace('accept: text # how', 'accept: date # how')),
      'solution.md: answer "555-0142" for "phone" is not a valid date',
    ],
    [
      'a missing answer',
      (dir: string) => edit(dir, 'solution.md', (t) => t.replace('  phone: 555-0142\n', '')),
      'solution.md: no answer for objective "phone"',
    ],
    [
      'a question with no walkthrough',
      (dir: string) =>
        edit(dir, 'solution.md', (t) => t.replace(/^  phone:\n[\s\S]*?(?=^  main:)/m, '')),
      'solution.md: no walkthrough for objective "phone"',
    ],
    [
      'a note on something the query does not say',
      (dir: string) =>
        edit(dir, 'solution.md', (t) => t.replace('at: c.caller = (', 'at: c.caller IN (')),
      `solution.md: walkthrough "main": "c.caller IN (" isn't in the query in solution.sql`,
    ],
    [
      'a note on something the query says twice',
      (dir: string) =>
        edit(dir, 'solution.md', (t) => t.replace('at: c.caller = (', 'at: residents')),
      'solution.md: walkthrough "main": "residents" is in the query more than once',
    ],
    [
      'notes that overlap',
      (dir: string) =>
        edit(dir, 'solution.md', (t) =>
          t
            .replace('at: c.caller = (', 'at: WHERE c.caller = (SELECT phone')
            .replace('at: ORDER BY c.started_at DESC', 'at: SELECT phone'),
        ),
      'solution.md: walkthrough "main": "WHERE c.caller = (SELECT phone" and "SELECT phone" overlap',
    ],
    [
      'a badly named evidence file',
      (dir: string) => writeFile(path.join(dir, 'evidence', 'Photo.PNG'), ''),
      expect.stringMatching(/^evidence\/Photo\.PNG: name it NN-name/),
    ],
  ])('reports %s', async (_, breakCase, message) => {
    const dir = await addCase('2027-01-04-broken')
    await breakCase(dir)
    const result = await compileCases(casesDir)
    expect(errors(result)).toContainEqual(message)
    expect(result.cases).toHaveLength(0)
  })

  it('reads Windows line endings', async () => {
    const dir = await addCase('2027-01-04-crlf')
    for (const file of ['case.yaml', 'solution.md', 'solution.sql', 'evidence/01-bag-charger.md']) {
      await edit(dir, file, (t) => t.replace(/\n/g, '\r\n'))
    }
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])
    expect(result.cases[0]!.bundle.evidence[0]!.title).toBe('Phone charger, white, cable cut')
  })
})

describe('compileCases: evidence', () => {
  it('pairs a photo with its caption, and a bag with its picture', async () => {
    const dir = await addCase('2027-01-04-evidence')
    const evidence = path.join(dir, 'evidence')
    await writeFile(path.join(evidence, '01-bag-charger.png'), 'not really a png')
    await writeFile(path.join(evidence, '03-cctv.svg'), '<svg/>')
    await writeFile(
      path.join(evidence, '03-cctv.md'),
      '---\ntitle: Canal St camera, 23:54\n---\n\nPlate unreadable.\n',
    )
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])
    expect(warnings(result).filter((w) => w.startsWith('evidence/'))).toEqual([])
    const { bundle } = result.cases[0]!
    expect(bundle.evidence.map((e) => [e.id, e.kind, e.src])).toEqual([
      ['bag-charger', 'bag', 'cases/evidence/evidence/01-bag-charger.png'],
      ['cctv', 'image', 'cases/evidence/evidence/03-cctv.svg'],
    ])
    expect(bundle.evidence[1]).toMatchObject({
      title: 'Canal St camera, 23:54',
      body: 'Plate unreadable.',
    })
  })

  it('refuses a bag without its tag or note', async () => {
    const dir = await addCase('2027-01-04-bad-bags')
    const evidence = path.join(dir, 'evidence')
    await writeFile(path.join(evidence, '03-bag-glove.png'), 'not really a png')
    await writeFile(path.join(evidence, '04-bag-key.md'), '---\nfound: Under the mat\n---\n')
    await writeFile(path.join(evidence, '05-photo.png'), 'one')
    await writeFile(path.join(evidence, '05-photo.jpg'), 'two')
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([
      'evidence/05-photo.png: 05-photo.jpg is already the picture for "photo"',
      'evidence/03-bag-glove.png: an evidence bag needs its tag: add 03-bag-glove.md',
      'evidence/04-bag-key.md: the tag needs found_at, bagged_by (text)',
      "evidence/04-bag-key.md: write the officer's note below the front matter",
    ])
  })

  it('refuses a paper: a markdown file with no photo and not a bag', async () => {
    const dir = await addCase('2027-01-04-paper')
    await writeFile(path.join(dir, 'evidence', '02-statement.md'), 'Green. A van.\n')
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([
      'evidence/02-statement.md: a markdown file needs a photo of the same name (02-statement.png) or a bag (NN-bag-name.md); papers are gone, put what it says in the briefing',
    ])
  })
})

describe('splitSolutionSql', () => {
  it('splits queries at objective markers', () => {
    const { queries, problems } = splitSolutionSql(
      '-- notes\n\n-- objective: car\nSELECT 1;\n--objective:main\nSELECT 2;\n',
    )
    expect(problems).toEqual([])
    expect(Object.fromEntries(queries)).toEqual({ car: 'SELECT 1;', main: 'SELECT 2;' })
  })

  it('reports stray SQL and repeated objectives', () => {
    const { problems } = splitSolutionSql(
      'SELECT 0;\n-- objective: a\nSELECT 1;\n-- objective: a\nSELECT 2;',
    )
    expect(problems).toEqual([
      'SQL before the first "-- objective: <id>" line',
      'objective "a" has two queries',
    ])
  })
})

describe('writeCases', () => {
  it('writes bundles, the schedule and evidence images', async () => {
    const dir = await addCase('2027-01-04-with-photo')
    await writeFile(path.join(dir, 'evidence', '03-parking-receipt.png'), 'not really a png')
    const result = await compileCases(casesDir)
    expect(errors(result)).toEqual([])

    const out = path.join(casesDir, '..', `${path.basename(casesDir)}-out`)
    try {
      await writeCases(result, out)
      const bundle = JSON.parse(
        await readFile(path.join(out, 'with-photo.json'), 'utf8'),
      ) as CaseBundle
      const schedule = JSON.parse(
        await readFile(path.join(out, 'schedule.json'), 'utf8'),
      ) as Schedule
      expect(bundle.evidence[1]).toEqual({
        id: 'parking-receipt',
        title: 'Parking Receipt',
        kind: 'image',
        src: 'cases/with-photo/evidence/03-parking-receipt.png',
      })
      expect(existsSync(path.join(out, 'with-photo', 'evidence', '03-parking-receipt.png'))).toBe(
        true,
      )
      expect(schedule.cases).toHaveLength(1)

      // The solution is a file of its own, which gives nothing away at a glance.
      const text = await readFile(path.join(out, 'with-photo', 'solution.txt'), 'utf8')
      expect(text).not.toMatch(/Lena|SELECT/)
      const solution = decodeSolution(text)
      expect(solution.writeUp).toContain('**Lena Hart**')
      expect(solution.steps.map((s) => [s.objective, s.answer])).toEqual([
        ['phone', '555-0142'],
        ['main', 'Lena Hart'],
      ])
      expect(solution.steps[0]!.query).toBe(
        "SELECT phone FROM residents WHERE full_name = 'Ida Marsh';",
      )
      // In the order of the query, not of the file.
      expect(solution.steps[1]!.notes.map((n) => n.at)).toEqual([
        'ON r.phone = c.callee',
        'c.caller = (',
        'ORDER BY c.started_at DESC',
      ])

      await writeFile(path.join(out, 'leftover.json'), '{}')
      await writeCases(result, out)
      expect(existsSync(path.join(out, 'leftover.json'))).toBe(false)
    } finally {
      await rm(out, { recursive: true, force: true })
    }
  })
})
