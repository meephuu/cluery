import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { useProgressStore } from '../state/progress'

afterEach(() => {
  cleanup()
  // Tests share case ids: one must not pick up where another left off.
  useProgressStore.setState({ cases: {} })
})
