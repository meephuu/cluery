// pnpm cases:build | cases:validate [folder...] | cases:new <id> [--date YYYY-MM-DD]
// Runs directly in Node (type stripping). See docs/CASE_FORMAT.md.
import { existsSync } from 'node:fs'
import { cp, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { compileCases, formatIssues, listCaseFolders, writeCases } from './cases/compile.ts'
import { CASE_FOLDER, isoDate } from './cases/schema.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const casesDir = path.join(root, 'cases')
const outDir = path.join(root, 'public', 'cases')

async function build(args: string[]): Promise<number> {
  const result = await compileCases(casesDir, { includeDrafts: args.includes('--drafts') })
  if (result.issues.length) console.log(formatIssues(result.issues))
  if (result.issues.some((i) => i.level === 'error')) {
    console.error('\nCases have errors: nothing written.')
    return 1
  }
  await writeCases(result, outDir)
  console.log(`Built ${result.cases.length} case(s) into public/cases/.`)
  return 0
}

async function validate(folders: string[]): Promise<number> {
  const only = folders.map((folder) => path.basename(folder))
  const result = await compileCases(casesDir, {
    includeDrafts: true,
    ...(only.length ? { only } : {}),
  })
  const errors = result.issues.filter((i) => i.level === 'error').length
  const warnings = result.issues.length - errors
  if (result.issues.length) console.log(formatIssues(result.issues) + '\n')
  console.log(
    `${result.cases.length} case(s) valid, ${errors} error(s), ${warnings} warning(s).` +
      (only.length && result.cases.length + errors === 0 ? ' (No matching case folders.)' : ''),
  )
  return errors ? 1 : 0
}

async function nextCaseNumber(): Promise<number> {
  let max = 0
  for (const folder of await listCaseFolders(casesDir)) {
    try {
      const meta = parseYaml(await readFile(path.join(casesDir, folder, 'case.yaml'), 'utf8')) as {
        number?: unknown
      }
      if (typeof meta?.number === 'number') max = Math.max(max, meta.number)
    } catch {
      // a broken case.yaml is the validator's problem, not ours
    }
  }
  return max + 1
}

async function create(args: string[]): Promise<number> {
  const dateIndex = args.indexOf('--date')
  const date = dateIndex >= 0 ? args[dateIndex + 1] : undefined
  const positional = args.filter(
    (arg, i) => !arg.startsWith('--') && (dateIndex < 0 || i !== dateIndex + 1),
  )
  const id = positional[0]

  if (!id) {
    console.error('Usage: pnpm cases:new <id> [--date YYYY-MM-DD]')
    return 1
  }
  if (date !== undefined && !isoDate.safeParse(date).success) {
    console.error(`--date must be YYYY-MM-DD, got "${date}"`)
    return 1
  }
  const folder = `${date ?? 'draft'}-${id}`
  if (!CASE_FOLDER.test(folder)) {
    console.error(`"${id}" is not a valid case id: use lower-case words joined by dashes`)
    return 1
  }
  const target = path.join(casesDir, folder)
  if (existsSync(target)) {
    console.error(`cases/${folder} already exists`)
    return 1
  }

  const number = await nextCaseNumber()
  await cp(path.join(casesDir, '_template'), target, { recursive: true })
  const yamlFile = path.join(target, 'case.yaml')
  let yaml = await readFile(yamlFile, 'utf8')
  yaml = yaml.replace(/^id: \S+/m, `id: ${id}`).replace(/^number: \d+/m, `number: ${number}`)
  if (date) yaml = yaml.replace(/^# date: .*$/m, `date: ${date}`)
  await writeFile(yamlFile, yaml)

  console.log(`Created cases/${folder} (Case #${String(number).padStart(3, '0')}).`)
  console.log(`Check it with: pnpm cases:validate ${folder}`)
  return 0
}

const [command, ...args] = process.argv.slice(2)
const commands: Record<string, (args: string[]) => Promise<number>> = {
  build,
  validate,
  new: create,
}
const run = command ? commands[command] : undefined
if (!run) {
  console.error(
    'Usage: node scripts/cases.ts build [--drafts] | validate [folder...] | new <id> [--date YYYY-MM-DD]',
  )
  process.exit(1)
}
process.exit(await run(args))
