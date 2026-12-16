// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { createSqlClient, type SqlClient } from './client'
import { fakeWorker, nodeHandler, type FakeWorker } from './test-utils'

const TABLE = `CREATE TABLE calls (caller TEXT, callee TEXT);
INSERT INTO calls VALUES ('555-0101', '555-0199'), ('555-0142', '555-0199');`

let client: SqlClient | undefined

afterEach(() => client?.dispose())

function setup(options: { hang?: (sql: string) => boolean; timeoutMs?: number } = {}) {
  const workers: FakeWorker[] = []
  client = createSqlClient({
    queryTimeoutMs: options.timeoutMs ?? 5000,
    createWorker: () => {
      const handler = nodeHandler()
      const w = fakeWorker(handler, (req) => req.type === 'query' && !!options.hang?.(req.sql))
      workers.push(w)
      return w
    },
  })
  return { client, workers }
}

describe('createSqlClient', () => {
  it('loads a table and queries it', async () => {
    const { client } = setup()
    await client.runScript(TABLE)
    const result = await client.query(
      "SELECT caller FROM calls WHERE callee = '555-0199' ORDER BY caller",
    )
    expect(result.results[0].rows).toEqual([['555-0101'], ['555-0142']])
  })

  it('rejects SQL errors with kind "sql"', async () => {
    const { client } = setup()
    await expect(client.query('SELECT * FROM nowhere')).rejects.toMatchObject({
      name: 'SqlError',
      kind: 'sql',
      message: expect.stringContaining('no such table'),
    })
  })

  it('does not remember scripts that fail', async () => {
    const { client } = setup()
    await expect(client.runScript('CREATE TABL broken')).rejects.toMatchObject({ kind: 'sql' })
    await client.restore()
    expect(await client.schema()).toEqual([])
  })

  it('restore() undoes player changes', async () => {
    const { client } = setup()
    await client.runScript(TABLE)
    await client.query('DELETE FROM calls; CREATE TABLE junk (x)')
    await client.restore()
    const schema = await client.schema()
    expect(schema.map((t) => [t.name, t.rowCount])).toEqual([['calls', 2]])
  })

  it('reset() wipes everything', async () => {
    const { client } = setup()
    await client.runScript(TABLE)
    await client.reset()
    expect(await client.schema()).toEqual([])
    await client.restore()
    expect(await client.schema()).toEqual([])
  })

  it('stops a query that runs too long, then recovers with tables reloaded', async () => {
    const { client, workers } = setup({ hang: (sql) => sql.includes('forever'), timeoutMs: 50 })
    await client.runScript(TABLE)
    await expect(client.query('SELECT forever')).rejects.toMatchObject({ kind: 'timeout' })
    expect(workers).toHaveLength(2)
    expect(workers[0].terminated).toBe(true)
    const result = await client.query('SELECT COUNT(*) FROM calls')
    expect(result.results[0].rows).toEqual([[2]])
  })

  it('recovers from a worker crash', async () => {
    const { client, workers } = setup({ hang: (sql) => sql.includes('stuck') })
    await client.runScript(TABLE)
    const stuck = client.query('SELECT stuck')
    workers[0].crash('out of memory')
    await expect(stuck).rejects.toMatchObject({
      kind: 'engine',
      message: expect.stringContaining('out of memory'),
    })
    const result = await client.query('SELECT COUNT(*) FROM calls')
    expect(result.results[0].rows).toEqual([[2]])
  })

  it('rejects calls after dispose()', async () => {
    const { client } = setup()
    client.dispose()
    await expect(client.query('SELECT 1')).rejects.toMatchObject({ kind: 'engine' })
  })
})
