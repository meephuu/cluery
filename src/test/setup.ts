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

// jsdom has no modal dialogs: Alert only needs to be open or shut.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
}
