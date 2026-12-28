import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import { readProgress } from '../state/progress'
import { HintPad } from './HintPad'
import { LAYOUT } from './layout'

const BUNDLE: CaseBundle = {
  formatVersion: CASE_FORMAT_VERSION,
  id: 'test-case',
  number: 7,
  date: null,
  title: 'The Test',
  difficulty: 1,
  concepts: ['select'],
  tagline: '',
  briefing: '',
  evidence: [],
  objectives: [],
  sources: [],
  keyTables: [],
  hints: ['Look at the van.', 'Try LIKE.', 'Compare the times.'],
}

const setup = ({ ready = true, solved = false } = {}) =>
  render(
    <InvestigationProvider bundle={BUNDLE} solved={solved}>
      <HintPad from={LAYOUT.notebook} ready={ready} solved={solved} />
    </InvestigationProvider>,
  )
const read = () => readProgress('test-case').investigation?.hintsRead ?? 0

describe('HintPad', () => {
  it('opens on the first hint and reads the next as the page is turned', async () => {
    const user = userEvent.setup()
    setup()
    expect(screen.getByRole('dialog', { name: 'Hints' })).toHaveFocus()
    expect(screen.getByText('Look at the van.')).toBeInTheDocument()
    expect(screen.queryByText('Try LIKE.')).toBeNull()
    expect(read()).toBe(1)

    await user.click(screen.getByRole('button', { name: /hint 2/ }))
    expect(screen.getByText('Try LIKE.')).toBeInTheDocument()
    expect(read()).toBe(2)

    // Turning back is reading again: it counts for nothing.
    await user.click(screen.getByRole('button', { name: /hint 1/ }))
    expect(screen.getByText('Look at the van.')).toBeInTheDocument()
    expect(read()).toBe(2)
  })

  it('opens again on the last hint read', async () => {
    const user = userEvent.setup()
    const { unmount } = setup()
    await user.click(screen.getByRole('button', { name: /hint 2/ }))
    unmount()
    setup()
    expect(screen.getByRole('heading', { name: 'Hint 2 of 3' })).toBeInTheDocument()
    expect(read()).toBe(2)
  })

  it('gives nothing away before the case file is open', () => {
    setup({ ready: false })
    expect(screen.getByText('Open the case file first.')).toBeInTheDocument()
    expect(screen.queryByText('Look at the van.')).toBeNull()
    expect(read()).toBe(0)
  })

  it('counts nothing once the case is solved', async () => {
    setup({ solved: true })
    await userEvent.click(screen.getByRole('button', { name: /hint 2/ }))
    expect(screen.getByText('Try LIKE.')).toBeInTheDocument()
    expect(read()).toBe(0)
  })
})
