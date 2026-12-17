import { describe, expect, it } from 'vitest'
import { closest, voiceError, type VoiceContext } from './sqlVoice'

const ctx: VoiceContext = {
  schema: {
    vehicles: ['plate', 'owner_id', 'colour'],
    persons_of_interest: ['id', 'full_name', 'role'],
    tickets: ['plate', 'issued_at'],
  },
  missing: { bank_accounts: 'locked', phone_calls: 'unrequested', hotel_stays: 'filing' },
}

describe('voiceError', () => {
  it('keeps SQLite’s message and suggests a close column', () => {
    const e = voiceError('sql', 'no such column: plate_no', ctx)
    expect(e.heading).toBe('NO SUCH COLUMN')
    expect(e.detail).toBe('no such column: plate_no')
    expect(e.suggestions).toEqual(['plate'])
  })

  it('looks in the named table for a qualified column', () => {
    expect(voiceError('sql', 'no such column: vehicles.color', ctx).suggestions).toEqual([
      'vehicles.colour',
    ])
  })

  it('says why a case table is missing', () => {
    expect(voiceError('sql', 'no such table: bank_accounts', ctx).heading).toBe('UNDER SEAL')
    expect(voiceError('sql', 'no such table: phone_calls', ctx).line).toMatch(/Records Request/)
    expect(voiceError('sql', 'no such table: main.hotel_stays', ctx).heading).toBe('ON ITS WAY')
    const unknown = voiceError('sql', 'no such table: vehicle', ctx)
    expect(unknown.heading).toBe('NO SUCH TABLE')
    expect(unknown.suggestions).toEqual(['vehicles'])
  })

  it('names the tables behind an ambiguous column', () => {
    expect(voiceError('sql', 'ambiguous column name: plate', ctx).suggestions).toEqual([
      'vehicles.plate',
      'tickets.plate',
    ])
  })

  it('catches a misspelt function', () => {
    expect(voiceError('sql', 'no such function: cuont', ctx).suggestions).toEqual(['count'])
  })

  it('has a line for syntax, timeouts and engine failures', () => {
    expect(voiceError('sql', 'near "FORM": syntax error', ctx).heading).toBe('GARBLED')
    expect(voiceError('sql', 'incomplete input', ctx).heading).toBe('UNFINISHED')
    expect(voiceError('timeout', 'The query took longer than 5 seconds', ctx).heading).toBe(
      'STOPPED',
    )
    expect(voiceError('engine', 'crashed', ctx).heading).toBe('ENGINE FAILURE')
    expect(voiceError('sql', 'something new', ctx).heading).toBe('ERROR')
  })

  it('gives the same message the same line every time', () => {
    const a = voiceError('sql', 'near "x": syntax error', ctx).line
    expect(voiceError('sql', 'near "x": syntax error', ctx).line).toBe(a)
  })
})

describe('closest', () => {
  it('finds typos and names inside names, best first, at most three', () => {
    expect(closest('ful_name', ['full_name', 'role', 'id'])).toEqual(['full_name'])
    expect(closest('plate_number', ['plate', 'owner_id'])).toEqual(['plate'])
    expect(closest('zzz', ['plate', 'owner_id'])).toEqual([])
  })
})
