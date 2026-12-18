// Compiles cases/ into public/cases/ when Vite starts. In dev it includes drafts, recompiles on every
// change under cases/ or world/ and reloads the page; case errors are logged without stopping the server.
// In a production build any case error fails the build, and drafts are left out unless CLUERY_DRAFTS=1
// is set: only the e2e build (playwright.config.ts) sets it, so deploys never ship a draft.
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { compileCases, forgetWorld, formatIssues, WORLD_DIR, writeCases } from './compile.ts'

export function cases(): Plugin {
  let config: ResolvedConfig
  let casesDir: string
  let outDir: string

  async function compile(dev: boolean): Promise<boolean> {
    const includeDrafts = dev || process.env.CLUERY_DRAFTS === '1'
    const result = await compileCases(casesDir, { includeDrafts })
    const failed = result.issues.some((i) => i.level === 'error')
    if (result.issues.length) {
      const log = failed ? config.logger.error : config.logger.warn
      log(`[cases]\n${formatIssues(result.issues)}`, { timestamp: true })
    }
    if (failed && !dev) return false
    await writeCases(result, outDir)
    config.logger.info(`[cases] compiled ${result.cases.length} case(s)`, { timestamp: true })
    return !failed
  }

  return {
    name: 'cluery:cases',
    // Vitest loads this config too; tests compile cases themselves.
    apply: () => !process.env.VITEST,

    configResolved(resolved) {
      config = resolved
      casesDir = path.join(resolved.root, 'cases')
      outDir = path.join(resolved.publicDir, 'cases')
    },

    async buildStart() {
      if (config.command === 'build' && !(await compile(false))) {
        this.error('Cases have errors (listed above). Fix them or run pnpm cases:validate.')
      }
    },

    async configureServer(server) {
      await compile(true)
      let timer: ReturnType<typeof setTimeout> | undefined
      const recompile = (file: string) => {
        const at = path.resolve(file)
        const world = at.startsWith(WORLD_DIR + path.sep)
        if (!world && !at.startsWith(casesDir + path.sep)) return
        if (world) forgetWorld()
        clearTimeout(timer)
        timer = setTimeout(() => {
          compile(true)
            .then(() => server.ws.send({ type: 'full-reload' }))
            .catch((e: unknown) => config.logger.error(`[cases] ${String(e)}`, { timestamp: true }))
        }, 100)
      }
      server.watcher.add([casesDir, WORLD_DIR])
      server.watcher.on('add', recompile)
      server.watcher.on('change', recompile)
      server.watcher.on('unlink', recompile)
    },
  }
}
