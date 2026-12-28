import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CaseKind } from '../case/load'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { WeeklyFolder } from './folders'

const BUNDLE: CaseBundle = {
  formatVersion: CASE_FORMAT_VERSION,
  id: 'test-case',
  number: 7,
  date: '2027-01-01',
  title: 'The Test',
  difficulty: 2,
  concepts: ['select'],
  tagline: '',
  briefing: '',
  evidence: [],
  objectives: [],
  keyTables: [],
  hints: [],
  sources: [],
}

const folder = (kind: CaseKind) =>
  render(
    <WeeklyFolder
      current={{ status: 'ready', bundle: BUNDLE, kind }}
      onOpen={() => {}}
      hidden={false}
    />,
  )

describe('WeeklyFolder', () => {
  it("reads WEEKLY CASE for this week's case", () => {
    folder('weekly')
    const button = screen.getByRole('button', { name: 'Open the weekly case folder: The Test' })
    expect(button).toHaveTextContent('WEEKLY CASE')
    expect(button).toHaveTextContent('Status: Open')
  })

  it('reads COLD CASE and Reopened for a case back from the archive', () => {
    folder('cold')
    const button = screen.getByRole('button', { name: 'Open the cold case folder: The Test' })
    expect(button).toHaveTextContent('COLD CASE')
    expect(button).toHaveTextContent('Status: Reopened')
    expect(button).not.toHaveTextContent('WEEKLY CASE')
  })
})
