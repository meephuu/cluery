import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CurrentCase } from '../case/load'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { InvestigationContext, type Investigation } from '../investigation/investigation'
import { CaseClosed } from './CaseClosed'
import { OpenCaseFolder } from './OpenCaseFolder'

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
  keyTables: [],
  hints: ['One', 'Two', 'Three'],
  sources: [],
}

/** Just enough of the investigation for the memo and the folder. */
const investigation = (queriesRun: number) =>
  ({ bundle: BUNDLE, queriesRun, hintsRead: 1, checkpoints: {} }) as unknown as Investigation

describe('CaseClosed', () => {
  it("is the chief's memo with the record of the investigation", () => {
    const openedAt = new Date(2027, 0, 4, 9, 41, 10).getTime()
    const closedAt = openedAt + 14 * 60_000 + 2_000
    render(
      <InvestigationContext value={investigation(9)}>
        <CaseClosed
          bundle={BUNDLE}
          openedAt={openedAt}
          closedAt={closedAt}
          playedMs={8 * 60_000 + 5_000}
          onReadSolution={() => {}}
          seen={{ width: 1600, height: 900 }}
        />
      </InvestigationContext>,
    )
    const memo = screen.getByRole('dialog', { name: 'Case closed' })
    expect(memo).toHaveFocus()
    expect(memo).toHaveTextContent('The file on The Test is closed')
    expect(memo).toHaveTextContent('File opened09:41')
    expect(memo).toHaveTextContent('File closed09:55')
    expect(memo).toHaveTextContent('Time on the case8 min 05 s')
    expect(memo).toHaveTextContent('Queries run9')
    expect(memo).toHaveTextContent('Hints read1 of 3')
  })

  it('leaves the times blank if they were never taken', () => {
    render(
      <InvestigationContext value={investigation(0)}>
        <CaseClosed
          bundle={BUNDLE}
          openedAt={undefined}
          closedAt={undefined}
          playedMs={undefined}
          onReadSolution={() => {}}
          seen={{ width: 1600, height: 900 }}
        />
      </InvestigationContext>,
    )
    expect(screen.getByRole('dialog')).toHaveTextContent('Time on the case—')
  })
})

describe('CaseClosed: given up on', () => {
  it('says the case went down as unsolved, and leads to the solution', async () => {
    const onReadSolution = vi.fn()
    render(
      <InvestigationContext value={investigation(3)}>
        <CaseClosed
          bundle={BUNDLE}
          openedAt={1}
          closedAt={2}
          playedMs={1}
          unsolved
          onReadSolution={onReadSolution}
          seen={{ width: 1600, height: 900 }}
        />
      </InvestigationContext>,
    )
    const memo = screen.getByRole('dialog', { name: 'Case unsolved' })
    expect(memo).toHaveTextContent('I’ve put The Test down as unsolved')
    await userEvent.click(screen.getByRole('button', { name: 'Read how it was solved' }))
    expect(onReadSolution).toHaveBeenCalledOnce()
  })
})

describe('OpenCaseFolder: the solution', () => {
  const file = (over: boolean) => (
    <InvestigationContext value={investigation(0)}>
      <OpenCaseFolder
        current={{ status: 'ready', bundle: BUNDLE, kind: 'weekly' }}
        from={{ x: 100, y: 100, width: 500, height: 640 }}
        closed={over ? { delay: 0, unsolved: true } : undefined}
        onReadSolution={() => {}}
      />
    </InvestigationContext>
  )

  it('is in the file only once the case is over', () => {
    const view = render(file(false))
    expect(screen.queryByRole('region', { name: /^How it was solved/ })).toBeNull()
    view.rerender(file(true))
    expect(screen.getByRole('region', { name: /^How it was solved/ })).toBeInTheDocument()
    expect(screen.getByTestId('closed-stamp')).toHaveTextContent('Unsolved')
  })
})

describe('OpenCaseFolder: closed', () => {
  const current: CurrentCase = { status: 'ready', bundle: BUNDLE, kind: 'weekly' }
  const ui = (shut: boolean, onReopen: () => void) => (
    <InvestigationContext value={investigation(0)}>
      <OpenCaseFolder
        current={current}
        from={{ x: 100, y: 100, width: 500, height: 640 }}
        shut={shut}
        closed={{ delay: 0 }}
        onReopen={onReopen}
      />
    </InvestigationContext>
  )

  it('shuts with CLOSED on its cover, and opens again when clicked', async () => {
    const user = userEvent.setup()
    const onReopen = vi.fn()
    const view = render(ui(true, onReopen))
    expect(screen.getByTestId('closed-stamp')).toHaveTextContent('Closed')
    const again = screen.getByRole('button', { name: 'Open the case file again: The Test' })
    expect(again).toHaveFocus()
    // The papers lie under the cover: out of reach until it opens.
    expect(screen.queryByRole('button', { name: /briefing/i })).not.toBeInTheDocument()

    await user.click(again)
    expect(onReopen).toHaveBeenCalledOnce()

    view.rerender(ui(false, onReopen))
    expect(screen.queryByRole('button', { name: /open the case file again/i })).toBeNull()
    // The stamp stays on the cover, now turned over to the left.
    expect(screen.getByTestId('closed-stamp')).toBeInTheDocument()
  })
})

describe('OpenCaseFolder: closing it by hand', () => {
  it('shuts when the open cover is clicked', async () => {
    const onShut = vi.fn()
    render(
      <InvestigationContext value={investigation(0)}>
        <OpenCaseFolder
          current={{ status: 'ready', bundle: BUNDLE, kind: 'weekly' }}
          from={{ x: 100, y: 100, width: 500, height: 640 }}
          onShut={onShut}
          onReopen={() => {}}
        />
      </InvestigationContext>,
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Close the case file: The Test' }),
    )
    expect(onShut).toHaveBeenCalledOnce()
  })
})
