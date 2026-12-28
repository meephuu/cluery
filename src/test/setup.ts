import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { usePlayerStore } from '../state/player'
import { useProgressStore } from '../state/progress'

// The tests' player has been here before; a test of a new one says so.
beforeEach(() => usePlayerStore.setState({ welcomed: true }))

afterEach(() => {
  cleanup()
  // Tests share case ids: one must not pick up where another left off.
  useProgressStore.setState({ cases: {} })
})
