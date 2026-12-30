import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CaseBundle, CaseObjective } from '../case/types'
import { checkAnswer } from '../lib/answers'
import { readProgress, useSaveProgress } from '../state/progress'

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
  /** The player gave up: the case is closed unsolved, and nothing more can be filed. */
  | 'unsolved'

/** The case is over, solved or given up on: the solution can be read. */
export const isOver = (status: ReportStatus) => status === 'accepted' || status === 'unsolved'

/** How long the report sits with the chief before it comes back, in ms. */
export const REPORT_FILING_MS = 700

/** The case's main question: the one the report asks. */
export const mainObjective = (bundle: CaseBundle | undefined): CaseObjective | undefined =>
  bundle?.objectives.find((o) => o.id === 'main')

/**
 * The case report's state: the answer written on it, the signature, and what the chief made of it.
 * It lives in the desk, so putting the form down and picking it up again keeps everything, and it is saved
 * with the case's progress. The desk mounts afresh for each case, which brings that case's own form.
 */
export function useCaseReport(bundle: CaseBundle | undefined, filingMs = REPORT_FILING_MS) {
  const [saved] = useState(() => readProgress(bundle?.id).report)
  const [answer, setAnswerText] = useState(saved?.answer ?? '')
  const [signed, setSigned] = useState(saved?.signed ?? false)
  const [status, setStatus] = useState<ReportStatus>(saved?.status ?? 'draft')
  /** Wrong answers filed, for the case's stats (#t26). Unreadable ones don't count. */
  const [wrong, setWrong] = useState(saved?.wrong ?? 0)
  /** When the chief accepted it (ms since the epoch): the case was solved then. */
  const [acceptedAt, setAcceptedAt] = useState<number | undefined>(saved?.acceptedAt)
  /** When the player gave up on it. */
  const [gaveUpAt, setGaveUpAt] = useState<number | undefined>(saved?.gaveUpAt)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Left while the chief has it, the report comes back unsigned, ready to file again.
  const filing = status === 'filing'
  const progress = useMemo(
    () => ({
      answer,
      signed: signed && !filing,
      status: filing ? ('draft' as const) : status,
      wrong,
      acceptedAt,
      gaveUpAt,
    }),
    [answer, signed, filing, status, wrong, acceptedAt, gaveUpAt],
  )
  useSaveProgress(bundle?.id, 'report', progress)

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
   * Needs an answer; does nothing while it's with the chief or once it's over.
   */
  const signAndFile = useCallback(() => {
    const objective = mainObjective(bundle)
    if (!bundle || !objective || !answer.trim()) return
    if (status === 'filing' || isOver(status)) return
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

  /** Close the case unsolved. Not while the chief has the report, nor once it's over. */
  const giveUp = useCallback(() => {
    if (!bundle || status === 'filing' || isOver(status)) return
    setGaveUpAt(Date.now())
    setStatus('unsolved')
  }, [bundle, status])

  return { answer, setAnswer, signed, status, wrong, acceptedAt, gaveUpAt, signAndFile, giveUp }
}

export type CaseReportState = ReturnType<typeof useCaseReport>
