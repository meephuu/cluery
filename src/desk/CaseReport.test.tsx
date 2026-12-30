import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { hashAnswer, normaliseAnswer } from '../lib/answers'
import { readProgress } from '../state/progress'
import { CaseReport } from './CaseReport'
import { useCaseReport, type CaseReportState } from './reportState'

let bundle: CaseBundle

beforeAll(async () => {
  bundle = {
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
    keyTables: [],
    hints: [],
    sources: [],
    objectives: [
      {
        id: 'plate',
        prompt: 'What is the plate?',
        accept: 'plate',
        answerHashes: [await hashAnswer('test-case', 'plate', 'ASH7002')],
        unlocks: ['quickline'],
      },
      {
        id: 'main',
        prompt: 'Who drove the van?',
        accept: 'name',
        answerHashes: [
          await hashAnswer('test-case', 'main', normaliseAnswer('Nora Quill', 'name')!),
        ],
        unlocks: [],
      },
    ],
  }
})

function setup(filingMs = 0) {
  const seen: { state?: CaseReportState } = {}
  function Harness() {
    const state = useCaseReport(bundle, filingMs)
    seen.state = state
    return <CaseReport bundle={bundle} state={state} seen={{ width: 1600, height: 900 }} />
  }
  const { unmount } = render(<Harness />)
  return { user: userEvent.setup(), seen, unmount }
}

const answerBox = () => screen.getByRole('textbox', { name: /finding/i })
const signButton = () => screen.getByRole('button', { name: /sign here/i })
const verdict = () => screen.getByRole('status')

describe('CaseReport: coming back to a case', () => {
  it('keeps the written answer and the wrong ones counted', async () => {
    const first = setup()
    await first.user.type(answerBox(), 'Somebody Else')
    await first.user.click(signButton())
    await waitFor(() => expect(first.seen.state?.status).toBe('returned'))
    first.unmount()

    const { seen } = setup()
    expect(answerBox()).toHaveValue('Somebody Else')
    expect(seen.state).toMatchObject({ status: 'returned', wrong: 1, signed: true })
  })

  it('comes back unsigned if the player left while the chief had it', async () => {
    const { user, seen } = setup(60_000)
    await user.type(answerBox(), 'Nora Quill')
    await user.click(signButton())
    expect(seen.state?.status).toBe('filing')
    expect(readProgress('test-case').report).toMatchObject({
      answer: 'Nora Quill',
      signed: false,
      status: 'draft',
    })
  })
})

describe('CaseReport', () => {
  it("asks the case's main question, not the checkpoint", () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Case report' })).toBeVisible()
    expect(screen.getByText('Who drove the van?')).toBeVisible()
    expect(screen.queryByText('What is the plate?')).not.toBeInTheDocument()
    expect(screen.getByText('Full name')).toBeVisible()
    expect(answerBox()).toHaveFocus()
  })

  it('files the report when it is signed, and needs an answer first', async () => {
    const { user, seen } = setup()
    await user.click(signButton())
    expect(verdict()).toHaveTextContent('Write your answer first.')
    expect(answerBox()).toHaveFocus()
    expect(seen.state?.status).toBe('draft')

    await user.type(answerBox(), 'Felix Amadi')
    await user.click(signButton())
    expect(screen.getByRole('img', { name: 'Signed: Agent A-1147' })).toBeVisible()
    expect(await screen.findByText(/Returned\./)).toBeVisible()
  })

  it('stamps a wrong answer RETURNED, keeps it, and counts it', async () => {
    const { user, seen } = setup()
    await user.type(answerBox(), 'Felix Amadi')
    await user.click(signButton())
    expect(await screen.findByText(/Returned\. The chief isn’t convinced\./)).toBeVisible()
    expect(answerBox()).toHaveValue('Felix Amadi')
    expect(answerBox()).toHaveAttribute('aria-invalid', 'true')
    expect(seen.state?.wrong).toBe(1)

    // Fixing the answer makes it a fresh draft to sign again; Enter on the answer line signs it.
    await user.type(answerBox(), 'x')
    expect(seen.state?.status).toBe('draft')
    expect(signButton()).toBeVisible()
    await user.keyboard('{Enter}')
    await screen.findByText(/Returned\./)
    expect(seen.state?.wrong).toBe(2)
  })

  it("says so when the answer can't be read, without counting it wrong", async () => {
    const { user, seen } = setup()
    await user.type(answerBox(), '!!!')
    await user.click(signButton())
    expect(await screen.findByText(/Write the name out plainly/)).toBeVisible()
    expect(seen.state?.wrong).toBe(0)
  })

  it('accepts the right answer, written any reasonable way, and locks the form', async () => {
    const { user, seen } = setup()
    await user.type(answerBox(), '  ms nora   QUILL ')
    await user.click(signButton())
    expect(await screen.findByText(/Accepted\. The chief signed it off\./)).toBeVisible()
    expect(seen.state?.status).toBe('accepted')
    expect(seen.state?.acceptedAt).toBeTypeOf('number')
    expect(answerBox()).toHaveAttribute('readonly')
    expect(screen.queryByRole('button', { name: /sign here/i })).not.toBeInTheDocument()
  })
})

describe('CaseReport: giving up', () => {
  const giveUp = () => screen.getByRole('button', { name: 'I can’t solve this one' })

  it('asks first, and keeps the report if the player thinks again', async () => {
    const { user, seen } = setup()
    await user.type(answerBox(), 'Nora')
    await user.click(giveUp())
    const alert = screen.getByRole('alertdialog', { name: 'Give up on this case?' })
    expect(alert).toHaveTextContent('The Test goes down as unsolved')
    await user.click(screen.getByRole('button', { name: 'Keep at it' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(giveUp()).toHaveFocus()
    expect(seen.state?.status).toBe('draft')
    expect(answerBox()).toHaveValue('Nora')
  })

  it('closes the case unsolved, for good', async () => {
    const { user, seen, unmount } = setup()
    await user.type(answerBox(), 'Nora Quill')
    await user.click(giveUp())
    await user.click(screen.getByRole('button', { name: 'Give up' }))
    expect(seen.state).toMatchObject({ status: 'unsolved', wrong: 0, acceptedAt: undefined })
    expect(seen.state?.gaveUpAt).toBeTypeOf('number')
    expect(signButton()).toBeDisabled()

    // Not even the right answer closes it now.
    act(() => seen.state!.signAndFile())
    expect(seen.state?.status).toBe('unsolved')
    unmount()
    expect(setup().seen.state?.status).toBe('unsolved')
  })
})
