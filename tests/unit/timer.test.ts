import { describe, expect, it } from 'vitest'
import { applySettings, complete, DEFAULT_SETTINGS, elapsedMs, formatClock, initialTimer, isDone, pause, remainingMs, reset, selectPhase, skip, start, validateSettings } from '../../src/lib/timer.ts'

const S = DEFAULT_SETTINGS
const T0 = Date.parse('2026-12-20T10:00:00Z')
const MIN = 60_000

describe('timer', () => {
  it('counts from the start time, not from ticks', () => {
    const t = start(initialTimer(S), T0, null)
    expect(remainingMs(t, T0)).toBe(25 * MIN)
    expect(remainingMs(t, T0 + 10 * MIN)).toBe(15 * MIN)
  })

  it('pause keeps the elapsed time and resume continues from it', () => {
    let t = start(initialTimer(S), T0, null)
    t = pause(t, T0 + 5 * MIN)
    expect(t.status).toBe('paused')
    expect(remainingMs(t, T0 + 60 * MIN)).toBe(20 * MIN)
    t = start(t, T0 + 60 * MIN, null)
    expect(remainingMs(t, T0 + 70 * MIN)).toBe(10 * MIN)
  })

  it('is done only while running and at zero', () => {
    const t = start(initialTimer(S), T0, null)
    expect(isDone(t, T0 + 24 * MIN)).toBe(false)
    expect(isDone(t, T0 + 25 * MIN)).toBe(true)
    expect(isDone(initialTimer(S), T0 + 99 * MIN)).toBe(false)
  })

  it('never reports more than the full duration', () => {
    const t = start(initialTimer(S), T0, null)
    expect(elapsedMs(t, T0 + 99 * MIN)).toBe(25 * MIN)
    expect(remainingMs(t, T0 + 99 * MIN)).toBe(0)
  })

  it('a completed focus phase records one session with its real end time, even if the tab slept', () => {
    const t = start(initialTimer(S), T0, 'task-1')
    const { timer, session } = complete(t, S, T0 + 3 * 60 * MIN, 's1', 'Write report')
    expect(session).toEqual({ id: 's1', taskId: 'task-1', taskTitle: 'Write report', startedAt: T0, endedAt: T0 + 25 * MIN, minutes: 25 })
    expect(timer.phase).toBe('short')
    expect(timer.status).toBe('idle')
    expect(timer.cycle).toBe(1)
  })

  it('a paused-then-resumed session ends when the remaining time ran out', () => {
    let t = start(initialTimer(S), T0, null)
    t = pause(t, T0 + 10 * MIN)
    t = start(t, T0 + 20 * MIN, null)
    const { session } = complete(t, S, T0 + 40 * MIN, 's', null)
    expect(session?.endedAt).toBe(T0 + 35 * MIN)
    expect(session?.startedAt).toBe(T0)
  })

  it('breaks record nothing and lead back to focus', () => {
    const t = start(initialTimer(S, 'short', 1), T0, null)
    const { timer, session } = complete(t, S, T0 + 5 * MIN, 'x', null)
    expect(session).toBeNull()
    expect(timer.phase).toBe('focus')
    expect(timer.cycle).toBe(1)
  })

  it('takes a long break after the configured number of focus sessions, then restarts the cycle', () => {
    let t = initialTimer(S, 'focus', 3)
    const done = complete(start(t, T0, null), S, T0 + 25 * MIN, 'a', null)
    expect(done.timer.phase).toBe('long')
    expect(done.timer.durationMs).toBe(15 * MIN)
    t = start(done.timer, T0 + 30 * MIN, null)
    const back = complete(t, S, T0 + 45 * MIN, 'b', null)
    expect(back.timer.phase).toBe('focus')
    expect(back.timer.cycle).toBe(0)
  })

  it('auto-start begins the next phase and keeps the task for the next focus', () => {
    const auto = { ...S, autoStart: true }
    const t = start(initialTimer(auto, 'short', 1), T0, null)
    const { timer } = complete(t, auto, T0 + 5 * MIN, 'x', null)
    expect(timer.status).toBe('running')
    expect(timer.phase).toBe('focus')
  })

  it('skip and manual phase choice move on without recording and are blocked while running', () => {
    expect(skip(initialTimer(S), S).phase).toBe('short')
    expect(skip(initialTimer(S, 'focus', 3), S).phase).toBe('long')
    expect(skip(initialTimer(S, 'short', 1), S).phase).toBe('focus')
    const running = start(initialTimer(S), T0, null)
    expect(selectPhase(running, S, 'long')).toBe(running)
    expect(selectPhase(initialTimer(S), S, 'long').phase).toBe('long')
  })

  it('reset returns to the start of the same phase', () => {
    const t = pause(start(initialTimer(S, 'short', 2), T0, null), T0 + MIN)
    const r = reset(t, S)
    expect(r).toMatchObject({ phase: 'short', status: 'idle', elapsedMs: 0, cycle: 2 })
  })

  it('new settings change an idle timer but not a running one', () => {
    const next = { ...S, focusMin: 50 }
    expect(applySettings(initialTimer(S), next).durationMs).toBe(50 * MIN)
    const running = start(initialTimer(S), T0, null)
    expect(applySettings(running, next).durationMs).toBe(25 * MIN)
  })

  it('validates setting ranges', () => {
    expect(validateSettings(S)).toEqual({})
    expect(validateSettings({ ...S, focusMin: 0, longEvery: 1, shortMin: 2.5, longMin: 91 })).toEqual({ focusMin: 'range', longEvery: 'range', shortMin: 'range', longMin: 'range' })
  })

  it('formats the clock rounding partial seconds up', () => {
    expect(formatClock(25 * MIN)).toBe('25:00')
    expect(formatClock(59_001)).toBe('01:00')
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(-5)).toBe('00:00')
  })
})
