import { emptyData, type Data } from './storage.ts'
import { validateTitle, type Task, type TaskError } from './tasks.ts'
import * as timer from './timer.ts'
import type { Phase, Settings } from './timer.ts'

export interface State extends Data {
  /** Set when a phase just ran to zero; the UI turns it into a sound or notification once per `seq`. */
  lastCompleted: { phase: Phase; seq: number } | null
  taskError: TaskError | null
}

export type Action =
  | { type: 'addTask'; title: string; id: string; now: number }
  | { type: 'toggleTask'; id: string }
  | { type: 'deleteTask'; id: string }
  | { type: 'selectTask'; id: string | null }
  | { type: 'start'; now: number }
  | { type: 'pause'; now: number }
  | { type: 'reset' }
  | { type: 'skip' }
  | { type: 'setPhase'; phase: Phase }
  | { type: 'tick'; now: number; id: string }
  | { type: 'setSettings'; settings: Settings }
  | { type: 'clearHistory' }

export const fromData = (data: Data): State => ({ ...data, lastCompleted: null, taskError: null })
export const initialState = (): State => fromData(emptyData())

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'addTask': {
      const error = validateTitle(action.title, state.tasks.length)
      if (error) return { ...state, taskError: error }
      const task: Task = { id: action.id, title: action.title.trim(), done: false, createdAt: action.now }
      return { ...state, tasks: [...state.tasks, task], taskError: null }
    }
    case 'toggleTask': {
      const tasks = state.tasks.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t))
      const nowDone = tasks.find((t) => t.id === action.id)?.done
      return { ...state, tasks, selectedTaskId: nowDone && state.selectedTaskId === action.id ? null : state.selectedTaskId }
    }
    case 'deleteTask':
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.id),
        selectedTaskId: state.selectedTaskId === action.id ? null : state.selectedTaskId,
        timer: state.timer.taskId === action.id ? { ...state.timer, taskId: null } : state.timer,
      }
    case 'selectTask':
      return { ...state, selectedTaskId: action.id === state.selectedTaskId ? null : action.id }
    case 'start':
      return { ...state, timer: timer.start(state.timer, action.now, state.selectedTaskId) }
    case 'pause':
      return { ...state, timer: timer.pause(state.timer, action.now) }
    case 'reset':
      return { ...state, timer: timer.reset(state.timer, state.settings) }
    case 'skip':
      return { ...state, timer: timer.skip(state.timer, state.settings) }
    case 'setPhase':
      return { ...state, timer: timer.selectPhase(state.timer, state.settings, action.phase) }
    case 'tick': {
      if (!timer.isDone(state.timer, action.now)) return state
      const title = state.tasks.find((t) => t.id === state.timer.taskId)?.title ?? null
      const done = timer.complete(state.timer, state.settings, action.now, action.id, title)
      return {
        ...state,
        timer: done.timer,
        sessions: done.session ? [...state.sessions, done.session] : state.sessions,
        lastCompleted: { phase: state.timer.phase, seq: (state.lastCompleted?.seq ?? 0) + 1 },
      }
    }
    case 'setSettings':
      return { ...state, settings: action.settings, timer: timer.applySettings(state.timer, action.settings) }
    case 'clearHistory':
      return { ...state, sessions: [] }
  }
}
