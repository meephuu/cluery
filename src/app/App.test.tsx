import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('shows the desk with its objects', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Cluery' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open the daily case folder/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /story mode folder/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use the computer' })).toBeInTheDocument()
  })

  it('opens the case folder and puts it down with Escape', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open the daily case folder/i }))
    expect(await screen.findByRole('dialog', { name: /case file/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /put it down/i })).toHaveFocus()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('answers a knock on the sealed Story Mode folder', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /story mode folder/i }))
    expect(screen.getByRole('status')).toHaveTextContent('Not yet, agent.')
  })
})
