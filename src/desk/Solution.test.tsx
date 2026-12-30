import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CASE_FORMAT_VERSION,
  type CaseBundle,
  type CaseObjective,
  type CaseSolution,
} from '../case/types'
import { InvestigationContext, type Investigation } from '../investigation/investigation'
import { encodeSolution } from '../lib/solution'
import { SolutionHeld } from './Solution'

const objective = (id: string, prompt: string, unlocks: string[] = []): CaseObjective => ({
  id,
  prompt,
  accept: 'text',
  answerHashes: [],
  unlocks,
})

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
  objectives: [
    objective('plate', 'What is the plate?', ['quickline']),
    objective('main', 'Who drove the van?'),
  ],
  keyTables: [],
  hints: [],
  sources: [],
}

const SOLUTION: CaseSolution = {
  id: 'test-case',
  steps: [
    {
      objective: 'plate',
      answer: 'ASH-7002',
      clues: ['A green van.'],
      query: "SELECT plate\nFROM vehicles\nWHERE colour = 'green'\n  AND body = 'van';",
      notes: [
        { at: "colour = 'green'", note: 'The colour.' },
        { at: "body = 'van'", note: 'Not a car.' },
      ],
      ruledOut: ['ASH-7009 is a car.'],
    },
    {
      objective: 'main',
      answer: 'Zoë Quill',
      clues: ['The van was hired.'],
      query: 'SELECT name FROM rentals;',
      notes: [{ at: 'name', note: 'Her name.' }],
      ruledOut: [],
    },
  ],
  writeUp: 'It was **Zoë Quill** all along.',
}

function setup(foundBy: Record<string, string> = {}) {
  render(
    <InvestigationContext value={{ bundle: BUNDLE, foundBy } as unknown as Investigation}>
      <SolutionHeld bundle={BUNDLE} seen={{ width: 1600, height: 900 }} />
    </InvestigationContext>,
  )
  return userEvent.setup()
}

const reply = (body: string, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status })),
  )

afterEach(() => vi.unstubAllGlobals())

describe('SolutionHeld', () => {
  it('goes through the questions, then tells the whole story', async () => {
    reply(encodeSolution(SOLUTION))
    const user = setup({ plate: 'SELECT * FROM vehicles -- mine' })
    const paper = screen.getByRole('dialog', { name: 'How it was solved' })
    expect(await within(paper).findByText('What is the plate?')).toBeVisible()
    expect(paper).toHaveTextContent('ASH-7002')
    expect(paper).toHaveTextContent('A green van.')
    expect(paper).toHaveTextContent('ASH-7009 is a car.')
    expect(within(paper).getByText("body = 'van'").tagName).toBe('MARK')
    expect(within(paper).getByText('Not a car.')).toBeVisible()
    expect(within(paper).getByText('SELECT * FROM vehicles -- mine')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 3')

    await user.click(screen.getByRole('button', { name: /next question/i }))
    expect(paper).toHaveTextContent('Zoë Quill')
    expect(within(paper).queryByText('Your query')).toBeNull()
    await user.click(screen.getByRole('button', { name: /the whole story/i }))
    expect(within(paper).getByRole('heading', { name: 'The whole story' })).toBeVisible()
    expect(paper).toHaveTextContent('It was Zoë Quill all along.')

    // The keyboard stays on the paper: the arrow keys turn the pages.
    expect(paper).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 3')
  })

  it('says so when the solution can’t be loaded', async () => {
    reply('', 404)
    setup()
    expect(await screen.findByRole('alert')).toHaveTextContent('didn’t come up from the archive')
  })
})
