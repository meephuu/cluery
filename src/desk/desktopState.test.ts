import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { frontWindow, useDesktop } from './desktopState'
import { WINDOW_SIZE } from './windowFrame'

describe('useDesktop windows', () => {
  it('opens a window at its app size, not maximized', () => {
    const { result } = renderHook(() => useDesktop())
    act(() => result.current.open('query'))
    expect(result.current.windows).toEqual([
      { id: 'query', x: 190, y: 72, ...WINDOW_SIZE.query, maximized: false, minimized: false },
    ])
  })

  it('moves, resizes and maximizes a window, keeping its frame to restore to', () => {
    const { result } = renderHook(() => useDesktop())
    act(() => result.current.open('schema'))
    act(() => result.current.place('schema', { x: 40, y: 30, width: 700, height: 450 }))
    act(() => result.current.place('schema', { maximized: true }))
    expect(result.current.windows[0]).toMatchObject({
      x: 40,
      y: 30,
      width: 700,
      height: 450,
      maximized: true,
    })
  })

  it('reopens a closed window where it was, at the size it was', () => {
    const { result } = renderHook(() => useDesktop())
    act(() => result.current.open('records'))
    act(() => result.current.place('records', { x: 300, y: 120, width: 640, height: 400 }))
    act(() => result.current.close('records'))
    expect(result.current.windows).toEqual([])
    act(() => result.current.open('records'))
    expect(result.current.windows[0]).toMatchObject({ x: 300, y: 120, width: 640, height: 400 })
  })

  it('minimizes a window into the taskbar; the next one up is in front', () => {
    const { result } = renderHook(() => useDesktop())
    act(() => result.current.open('records'))
    act(() => result.current.open('query'))
    act(() => result.current.minimize('query'))
    expect(result.current.windows.find((w) => w.id === 'query')?.minimized).toBe(true)
    expect(frontWindow(result.current.windows)?.id).toBe('records')
    act(() => result.current.minimize('records'))
    expect(frontWindow(result.current.windows)).toBeUndefined()
  })

  it('brings a minimized window back to the front, from the taskbar or its icon', () => {
    const { result } = renderHook(() => useDesktop())
    act(() => result.current.open('records'))
    act(() => result.current.open('schema'))
    act(() => result.current.minimize('records'))
    act(() => result.current.focus('records'))
    expect(result.current.windows.at(-1)).toMatchObject({ id: 'records', minimized: false })
    act(() => result.current.minimize('schema'))
    act(() => result.current.open('schema'))
    expect(frontWindow(result.current.windows)?.id).toBe('schema')
  })
})
