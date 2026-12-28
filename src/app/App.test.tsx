import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { usePlayerStore } from '../state/player'
import App from './App'

describe('App', () => {
  it('shows the desk with its objects', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Cluery' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open the weekly case folder/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /story mode folder/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use the computer' })).toBeInTheDocument()
  })

  it('opens the case folder and keeps it open', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open the weekly case folder/i }))
    const folder = await screen.findByRole('region', { name: /case file/i })
    expect(folder).toHaveFocus()
    expect(screen.queryByRole('button', { name: /put it down/i })).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.getByRole('region', { name: /case file/i })).toBeInTheDocument()
  })

  it('shows a new player how to play, once, and keeps the memo on the desk', async () => {
    usePlayerStore.setState({ welcomed: false })
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    const memo = await screen.findByRole('dialog', { name: 'How to play' })
    expect(memo).toHaveTextContent('Read the case file')
    expect(usePlayerStore.getState().welcomed).toBe(false)
    await user.click(screen.getByRole('button', { name: /put it down/i }))
    expect(usePlayerStore.getState().welcomed).toBe(true)
    unmount()

    render(<App />)
    // Long enough for the case to have loaded (or failed to, here).
    await screen.findByText(/no case on file this week/i)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'How to play' }))
    expect(await screen.findByRole('dialog', { name: 'How to play' })).toBeVisible()
  })

  it('answers a knock on the sealed Story Mode folder', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /story mode folder/i }))
    expect(screen.getByRole('status')).toHaveTextContent('Not yet, agent.')
  })
})
