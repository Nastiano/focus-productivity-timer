import type { Task } from './tasks.ts'
import { DEFAULT_SETTINGS, initialTimer, validateSettings, type Phase, type Session, type Settings, type Timer } from './timer.ts'

export const STORAGE_KEY = 'focus.data.v1'
const MAX_SESSIONS = 5000
const KEEP_MS = 365 * 86_400_000

export interface Data {
  tasks: Task[]
  sessions: Session[]
  settings: Settings
  timer: Timer
  /** Task chosen for the next focus session. */
  selectedTaskId: string | null
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const PHASES: Phase[] = ['focus', 'short', 'long']

function readTasks(v: unknown): Task[] {
  if (!Array.isArray(v)) return []
  return v.filter((t): t is Task => isObject(t) && typeof t.id === 'string' && typeof t.title === 'string' && typeof t.done === 'boolean' && isNum(t.createdAt)).slice(0, 100)
}

function readSessions(v: unknown, now: number): Session[] {
  if (!Array.isArray(v)) return []
  return v
    .filter(
      (s): s is Session =>
        isObject(s) && typeof s.id === 'string' && isNum(s.startedAt) && isNum(s.endedAt) && isNum(s.minutes) && s.minutes > 0 && (s.taskId === null || typeof s.taskId === 'string') && (s.taskTitle === null || typeof s.taskTitle === 'string'),
    )
    .filter((s) => s.endedAt >= now - KEEP_MS)
    .slice(-MAX_SESSIONS)
}

function readSettings(v: unknown): Settings {
  if (!isObject(v)) return DEFAULT_SETTINGS
  const merged: Settings = {
    focusMin: isNum(v.focusMin) ? v.focusMin : DEFAULT_SETTINGS.focusMin,
    shortMin: isNum(v.shortMin) ? v.shortMin : DEFAULT_SETTINGS.shortMin,
    longMin: isNum(v.longMin) ? v.longMin : DEFAULT_SETTINGS.longMin,
    longEvery: isNum(v.longEvery) ? v.longEvery : DEFAULT_SETTINGS.longEvery,
    autoStart: v.autoStart === true,
    sound: v.sound !== false,
    notify: v.notify === true,
  }
  return Object.keys(validateSettings(merged)).length ? DEFAULT_SETTINGS : merged
}

function readTimer(v: unknown, settings: Settings): Timer {
  const fresh = initialTimer(settings)
  if (!isObject(v) || !PHASES.includes(v.phase as Phase)) return fresh
  const status = v.status
  if (status !== 'idle' && status !== 'running' && status !== 'paused') return fresh
  if (!isNum(v.durationMs) || v.durationMs <= 0 || !isNum(v.elapsedMs) || v.elapsedMs < 0) return fresh
  const running = status === 'running'
  if (running && !isNum(v.startedAt)) return fresh
  return {
    phase: v.phase as Phase,
    status,
    durationMs: v.durationMs,
    elapsedMs: v.elapsedMs,
    startedAt: running ? (v.startedAt as number) : null,
    firstStartedAt: isNum(v.firstStartedAt) ? v.firstStartedAt : null,
    taskId: typeof v.taskId === 'string' ? v.taskId : null,
    cycle: isNum(v.cycle) && v.cycle >= 0 ? Math.floor(v.cycle) : 0,
  }
}

export function emptyData(): Data {
  return { tasks: [], sessions: [], settings: DEFAULT_SETTINGS, timer: initialTimer(DEFAULT_SETTINGS), selectedTaskId: null }
}

/** Anything unreadable falls back to defaults for that part only. */
export function load(storage: Storage, now: number): Data {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return emptyData()
    const parsed: unknown = JSON.parse(raw)
    if (!isObject(parsed)) return emptyData()
    const settings = readSettings(parsed.settings)
    const tasks = readTasks(parsed.tasks)
    const selected = typeof parsed.selectedTaskId === 'string' && tasks.some((t) => t.id === parsed.selectedTaskId && !t.done) ? parsed.selectedTaskId : null
    return { tasks, sessions: readSessions(parsed.sessions, now), settings, timer: readTimer(parsed.timer, settings), selectedTaskId: selected }
  } catch {
    return emptyData()
  }
}

/** Returns false when the browser refused the write (private mode, quota). */
export function save(storage: Storage, data: Data): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
