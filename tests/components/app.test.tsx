import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Root } from '../../src/Root.tsx'

const START = new Date(2026, 11, 20, 10, 0, 0)
const MIN = 60_000

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(START)
})
afterEach(() => vi.useRealTimers())

const setup = () => ({ user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }), ...render(<Root />) })
const advance = (ms: number) => act(async () => void vi.advanceTimersByTime(ms))
const clock = () => screen.getByTestId('clock').textContent
const timer = () => screen.getByTestId('timer')

async function addTask(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.type(screen.getByLabelText('New task'), title)
  await user.click(screen.getByRole('button', { name: 'Add task' }))
}

describe('Focus', () => {
  it('starts idle at 25:00 with empty states', () => {
    setup()
    expect(clock()).toBe('25:00')
    expect(timer().dataset.status).toBe('idle')
    expect(screen.getByText('No tasks yet. Add one to see how much time it takes.')).toBeTruthy()
    expect(screen.getByText(/No finished sessions yet/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Export CSV' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('counts down in real time, pauses and resumes without losing time', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    await advance(5 * MIN)
    expect(clock()).toBe('20:00')
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    await advance(10 * MIN)
    expect(clock()).toBe('20:00')
    expect(timer().dataset.status).toBe('paused')
    await user.click(screen.getByRole('button', { name: 'Resume' }))
    await advance(MIN)
    expect(clock()).toBe('19:00')
  })

  it('records a finished focus session for the selected task and moves to a short break', async () => {
    const { user } = setup()
    await addTask(user, 'Write report')
    await user.click(screen.getByRole('button', { name: 'Work on Write report' }))
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByTestId('current-task').textContent).toBe('Working on: Write report')
    await advance(25 * MIN)
    expect(timer().dataset.phase).toBe('short')
    expect(timer().dataset.status).toBe('idle')
    expect(clock()).toBe('05:00')
    const totals = within(screen.getByTestId('totals'))
    expect(totals.getAllByText('25 min')).toHaveLength(2) // today and all time
    expect(within(screen.getByTestId('by-task')).getByText('Write report')).toBeTruthy()
    expect(within(screen.getByTestId('tasks')).getByText(/1 session/)).toBeTruthy()
  })

  it('does not record a session that was reset before it finished', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    await advance(10 * MIN)
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(clock()).toBe('25:00')
    expect(screen.getByText(/No finished sessions yet/)).toBeTruthy()
  })

  it('catches up when the page was asleep past the end of the session', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    // The browser throttled the page: the clock jumps and the tick runs once.
    vi.setSystemTime(new Date(START.getTime() + 40 * MIN))
    await advance(15_000)
    expect(timer().dataset.phase).toBe('short')
    expect(within(screen.getByTestId('totals')).getAllByText('25 min')).toHaveLength(2)
  })

  it('validates new tasks', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(screen.getByRole('alert').textContent).toBe('Write a task name first.')
    await user.type(screen.getByLabelText('New task'), 'x'.repeat(81))
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(screen.getByRole('alert').textContent).toBe('Keep the name under 80 characters.')
  })

  it('keyboard: space starts and pauses, R resets, S skips', async () => {
    const { user } = setup()
    await user.keyboard(' ')
    expect(timer().dataset.status).toBe('running')
    await user.keyboard(' ')
    expect(timer().dataset.status).toBe('paused')
    await user.keyboard('r')
    expect(timer().dataset.status).toBe('idle')
    await user.keyboard('s')
    expect(timer().dataset.phase).toBe('short')
  })

  it('does not trigger shortcuts while typing a task name', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText('New task'), 'a s r')
    expect(timer().dataset.status).toBe('idle')
    expect(timer().dataset.phase).toBe('focus')
  })

  it('applies new durations and rejects out-of-range ones', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Settings', hidden: true }))
    const focusField = dialog.getByLabelText('Focus (minutes)')
    await user.clear(focusField)
    await user.type(focusField, '500')
    await user.click(dialog.getByRole('button', { name: 'Save settings' }))
    expect(dialog.getByText('Enter a whole number from 1 to 120.')).toBeTruthy()
    await user.clear(focusField)
    await user.type(focusField, '30')
    await user.click(dialog.getByRole('button', { name: 'Save settings' }))
    expect(clock()).toBe('30:00')
  })

  it('keeps tasks, history and a running timer after a reload', async () => {
    const first = setup()
    await addTask(first.user, 'Keep me')
    await first.user.click(screen.getByRole('button', { name: 'Start' }))
    await advance(5 * MIN)
    first.unmount()
    await act(async () => void vi.advanceTimersByTime(2 * MIN))
    setup()
    expect(screen.getByText('Keep me')).toBeTruthy()
    expect(timer().dataset.status).toBe('running')
    expect(clock()).toBe('18:00')
  })

  it('clears history only after confirmation', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Start' }))
    await advance(25 * MIN)
    await user.click(screen.getByRole('button', { name: 'Clear history' }))
    const buttons = screen.getAllByRole('button', { name: 'Delete' })
    await user.click(buttons[buttons.length - 1])
    expect(screen.getByText(/No finished sessions yet/)).toBeTruthy()
  })

  it('switches to Spanish and remembers it', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'ES' }))
    expect(screen.getByRole('button', { name: 'Iniciar' })).toBeTruthy()
    expect(localStorage.getItem('focus.lang')).toBe('es')
    expect(document.documentElement.lang).toBe('es')
  })

  it('shows a visible warning when the browser refuses to save', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    setup()
    await advance(0)
    expect(screen.getByRole('alert').textContent).toMatch(/refused to save/)
    spy.mockRestore()
  })
})
