import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDesktop } from '../desk/desktopState'
import { LAYOUT } from '../desk/layout'
import {
  clearProgress,
  flushProgress,
  readProgress,
  saveProgress,
  usePlayClock,
  useProgressStore,
} from './progress'
import { useTerminalStore } from './terminal'

const KEY = 'cluery:progress'
const desk = {
  openedAt: 1,
  folderFrom: LAYOUT.weeklyFolder,
  folderShut: false,
  computerOn: false,
  notebookAt: LAYOUT.notebook,
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('saved progress', () => {
  it('survives the page closing', async () => {
    saveProgress('a', { desk })
    saveProgress('a', { playedMs: 1000 })
    window.dispatchEvent(new Event('pagehide'))
    const written = localStorage.getItem(KEY)!

    useProgressStore.setState({ cases: {} })
    flushProgress()
    localStorage.setItem(KEY, written)
    await useProgressStore.persist.rehydrate()
    expect(readProgress('a')).toEqual({ desk, playedMs: 1000 })
  })

  it('starts one case over and leaves the others', () => {
    const { remember } = useTerminalStore.getState()
    for (const id of ['a', 'b']) {
      saveProgress(id, { desk })
      remember(id, 'SELECT 1')
    }
    clearProgress('a')
    expect(readProgress('a')).toEqual({})
    expect(readProgress('b')).toEqual({ desk })
    expect(Object.keys(useTerminalStore.getState().history)).toEqual(['b'])
  })

  it('takes in what another tab saved', () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { cases: { a: { desk } } }, version: 1 }))
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    expect(readProgress('a')).toEqual({ desk })
  })

  it('starts empty from damaged storage, and plays on when storage is full', async () => {
    localStorage.setItem(KEY, '{"state":{"cas')
    await useProgressStore.persist.rehydrate()
    expect(readProgress('a')).toEqual({})

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    saveProgress('a', { desk })
    expect(flushProgress).not.toThrow()
    expect(readProgress('a')).toEqual({ desk })
  })
})

describe('usePlayClock', () => {
  let hidden = false
  const setHidden = (to: boolean) => {
    hidden = to
    document.dispatchEvent(new Event('visibilitychange'))
  }
  beforeEach(() => {
    hidden = false
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
    vi.useFakeTimers()
  })

  it('counts only while the game is in view, and adds to earlier visits', () => {
    saveProgress('a', { desk, playedMs: 10_000 })
    const { unmount } = renderHook(() => usePlayClock('a', true))
    vi.advanceTimersByTime(7000)
    setHidden(true)
    vi.advanceTimersByTime(3_600_000)
    setHidden(false)
    vi.advanceTimersByTime(2000)
    unmount()
    expect(readProgress('a').playedMs).toBe(19_000)
  })

  it('stops when the case is solved, and leaves a cleared case alone', () => {
    saveProgress('a', { desk })
    const { rerender, unmount } = renderHook(({ on }) => usePlayClock('a', on), {
      initialProps: { on: true },
    })
    vi.advanceTimersByTime(3000)
    rerender({ on: false })
    vi.advanceTimersByTime(60_000)
    expect(readProgress('a').playedMs).toBe(3000)

    rerender({ on: true })
    clearProgress('a')
    unmount()
    expect(readProgress('a')).toEqual({})
  })
})

describe('the computer as the player left it', () => {
  it('keeps the query, the windows and the drafts', () => {
    const first = renderHook(() => useDesktop('a'))
    act(() => {
      first.result.current.open('query')
      first.result.current.setQueryText('SELECT 42')
      first.result.current.setWarrantDraft('plate', 'ASH')
    })
    first.unmount()
    const { result } = renderHook(() => useDesktop('a'))
    expect(result.current.windows.map((w) => w.id)).toEqual(['query'])
    expect(result.current.queryText).toBe('SELECT 42')
    expect(result.current.warrantDrafts).toEqual({ plate: 'ASH' })
  })

  it('brings a window saved on a bigger screen back within reach', () => {
    const first = renderHook(() => useDesktop('a', { width: 2600, height: 1400 }))
    act(() => first.result.current.open('query'))
    act(() => first.result.current.place('query', { x: 2400, y: 1300 }))
    first.unmount()
    const { result } = renderHook(() => useDesktop('a', { width: 1600, height: 900 }))
    const [w] = result.current.windows
    expect(w!.x).toBeLessThan(1600)
    expect(w!.y).toBeLessThan(900)
  })
})
