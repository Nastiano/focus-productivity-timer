import { describe, expect, it } from 'vitest'
import { emptyData, load, save, STORAGE_KEY } from '../../src/lib/storage.ts'
import { fromData, initialState, reducer, type Action, type State } from '../../src/lib/state.ts'
import { DEFAULT_SETTINGS } from '../../src/lib/timer.ts'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const MIN = 60_000
const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state)

describe('reducer', () => {
  it('adds, validates, completes and deletes tasks', () => {
    let s = run(initialState(), { type: 'addTask', title: '  Write report  ', id: 'a', now: T0 })
    expect(s.tasks[0]).toMatchObject({ id: 'a', title: 'Write report', done: false })
    s = run(s, { type: 'addTask', title: '   ', id: 'b', now: T0 })
    expect(s.tasks).toHaveLength(1)
    expect(s.taskError).toBe('empty')
    s = run(s, { type: 'addTask', title: 'x'.repeat(81), id: 'c', now: T0 })
    expect(s.taskError).toBe('tooLong')
    s = run(s, { type: 'toggleTask', id: 'a' })
    expect(s.tasks[0].done).toBe(true)
    s = run(s, { type: 'deleteTask', id: 'a' })
    expect(s.tasks).toEqual([])
  })

  it('limits the list to 100 tasks', () => {
    let s = initialState()
    for (let i = 0; i < 100; i++) s = run(s, { type: 'addTask', title: `t${i}`, id: `i${i}`, now: T0 })
    s = run(s, { type: 'addTask', title: 'one more', id: 'z', now: T0 })
    expect(s.tasks).toHaveLength(100)
    expect(s.taskError).toBe('limit')
  })

  it('records a session for the selected task when a focus phase completes, once', () => {
    let s = run(initialState(), { type: 'addTask', title: 'Write', id: 'a', now: T0 }, { type: 'selectTask', id: 'a' }, { type: 'start', now: T0 })
    s = run(s, { type: 'tick', now: T0 + 10 * MIN, id: 'x' })
    expect(s.sessions).toHaveLength(0)
    s = run(s, { type: 'tick', now: T0 + 25 * MIN, id: 's1' })
    expect(s.sessions).toEqual([{ id: 's1', taskId: 'a', taskTitle: 'Write', startedAt: T0, endedAt: T0 + 25 * MIN, minutes: 25 }])
    expect(s.timer.phase).toBe('short')
    expect(s.lastCompleted).toEqual({ phase: 'focus', seq: 1 })
    const again = run(s, { type: 'tick', now: T0 + 26 * MIN, id: 's2' })
    expect(again.sessions).toHaveLength(1)
  })

  it('does not record abandoned sessions', () => {
    const s = run(initialState(), { type: 'start', now: T0 }, { type: 'pause', now: T0 + 10 * MIN }, { type: 'reset' })
    expect(s.sessions).toEqual([])
    expect(s.timer.status).toBe('idle')
  })

  it('completing or deleting the selected task clears the selection', () => {
    let s = run(initialState(), { type: 'addTask', title: 'A', id: 'a', now: T0 }, { type: 'selectTask', id: 'a' })
    expect(s.selectedTaskId).toBe('a')
    expect(run(s, { type: 'selectTask', id: 'a' }).selectedTaskId).toBeNull()
    expect(run(s, { type: 'toggleTask', id: 'a' }).selectedTaskId).toBeNull()
    s = run(s, { type: 'start', now: T0 }, { type: 'deleteTask', id: 'a' })
    expect(s.selectedTaskId).toBeNull()
    expect(s.timer.taskId).toBeNull()
  })

  it('applies settings and clears history', () => {
    let s = run(initialState(), { type: 'setSettings', settings: { ...DEFAULT_SETTINGS, focusMin: 30 } })
    expect(s.timer.durationMs).toBe(30 * MIN)
    s = { ...s, sessions: [{ id: 'q', taskId: null, taskTitle: null, startedAt: 1, endedAt: 2, minutes: 5 }] }
    expect(run(s, { type: 'clearHistory' }).sessions).toEqual([])
  })
})

class MemoryStorage {
  data = new Map<string, string>()
  getItem = (k: string) => this.data.get(k) ?? null
  setItem = (k: string, v: string) => void this.data.set(k, v)
}

describe('storage', () => {
  it('round-trips the data, including a running timer', () => {
    const storage = new MemoryStorage() as unknown as Storage
    const state = run(initialState(), { type: 'addTask', title: 'A', id: 'a', now: T0 }, { type: 'selectTask', id: 'a' }, { type: 'start', now: T0 })
    expect(save(storage, state)).toBe(true)
    const back = load(storage, T0 + MIN)
    expect(back.tasks).toEqual(state.tasks)
    expect(back.timer).toEqual(state.timer)
    expect(back.selectedTaskId).toBe('a')
  })

  it('falls back to defaults for corrupt or hostile data, part by part', () => {
    const storage = new MemoryStorage() as unknown as Storage
    storage.setItem(STORAGE_KEY, '{not json')
    expect(load(storage, T0)).toEqual(emptyData())
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ tasks: 'x', sessions: [{ id: 1 }, { id: 'ok', taskId: null, taskTitle: null, startedAt: T0, endedAt: T0 + 1, minutes: 25 }], settings: { focusMin: 9999 }, timer: { phase: 'nope' }, selectedTaskId: 'ghost' }),
    )
    const data = load(storage, T0)
    expect(data.tasks).toEqual([])
    expect(data.sessions).toHaveLength(1)
    expect(data.settings).toEqual(DEFAULT_SETTINGS)
    expect(data.timer.status).toBe('idle')
    expect(data.selectedTaskId).toBeNull()
  })

  it('drops sessions older than a year', () => {
    const storage = new MemoryStorage() as unknown as Storage
    const old = { id: 'o', taskId: null, taskTitle: null, startedAt: 1, endedAt: 2, minutes: 25 }
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...emptyData(), sessions: [old] }))
    expect(load(storage, T0).sessions).toEqual([])
  })

  it('reports a refused write', () => {
    const full = { setItem: () => { throw new DOMException('full', 'QuotaExceededError') } } as unknown as Storage
    expect(save(full, fromData(emptyData()))).toBe(false)
  })
})
