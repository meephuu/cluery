import { useCallback, useEffect, useRef, useState } from 'react'
import type { CaseBundle, CaseObjective } from '../case/types'
import { checkAnswer } from '../lib/answers'

/** Where the case report stands. */
export type ReportStatus =
  /** Being filled in. */
  | 'draft'
  /** On the chief's desk: the answer is being checked. */
  | 'filing'
  /** Wrong: stamped RETURNED. */
  | 'returned'
  /** Not something the form can take (letters where a number goes): not counted as wrong. */
  | 'unreadable'
  /** Right: the case is solved. */
  | 'accepted'

/** How long the report sits with the chief before it comes back, in ms. */
export const REPORT_FILING_MS = 700

/** The case's main question: the one the report asks. */
export const mainObjective = (bundle: CaseBundle | undefined): CaseObjective | undefined =>
  bundle?.objectives.find((o) => o.id === 'main')

/**
 * The case report's state: the answer written on it, the signature, and what the chief made of it.
 * It lives in the desk, so putting the form down and picking it up again keeps everything.
 */
export function useCaseReport(bundle: CaseBundle | undefined, filingMs = REPORT_FILING_MS) {
  const [answer, setAnswerText] = useState('')
  const [signed, setSigned] = useState(false)
  const [status, setStatus] = useState<ReportStatus>('draft')
  /** Wrong answers filed, for the case's stats (#t26). Unreadable ones don't count. */
  const [wrong, setWrong] = useState(0)
  /** When the chief accepted it (ms since the epoch): the case was solved then. */
  const [acceptedAt, setAcceptedAt] = useState<number | undefined>(undefined)
  const timer = useRef<number | undefined>(undefined)

  const [caseId, setCaseId] = useState(bundle?.id)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // A new case brings a blank form.
  if (caseId !== bundle?.id) {
    setCaseId(bundle?.id)
    setAnswerText('')
    setSigned(false)
    setStatus('draft')
    setWrong(0)
    setAcceptedAt(undefined)
  }

  const setAnswer = useCallback((text: string) => {
    setAnswerText(text)
    // Changing the answer after the chief's verdict makes it a fresh draft: it needs signing again.
    setStatus((s) => {
      if (s !== 'returned' && s !== 'unreadable') return s
      setSigned(false)
      return 'draft'
    })
  }, [])

  /**
   * Sign the report, which files it with the chief: signing is the last thing done to a paper form.
   * Needs an answer; does nothing while it's with the chief or once it's accepted.
   */
  const signAndFile = useCallback(() => {
    const objective = mainObjective(bundle)
    if (!bundle || !objective || !answer.trim()) return
    if (status === 'filing' || status === 'accepted') return
    setSigned(true)
    setStatus('filing')
    const started = performance.now()
    void checkAnswer(bundle.id, objective, answer).then((verdict) => {
      const wait = Math.max(0, filingMs - (performance.now() - started))
      timer.current = window.setTimeout(() => {
        if (verdict === 'correct') {
          setAcceptedAt(Date.now())
          setStatus('accepted')
        } else if (verdict === 'unreadable') setStatus('unreadable')
        else {
          setStatus('returned')
          setWrong((n) => n + 1)
        }
      }, wait)
    })
  }, [bundle, answer, status, filingMs])

  return { answer, setAnswer, signed, status, wrong, acceptedAt, signAndFile }
}

export type CaseReportState = ReturnType<typeof useCaseReport>
