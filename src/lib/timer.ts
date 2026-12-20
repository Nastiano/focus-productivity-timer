/** Pure timer logic. Time is always passed in, never read here, so every rule is testable. */

export type Phase = 'focus' | 'short' | 'long'
export type Status = 'idle' | 'running' | 'paused'

export interface Settings {
  focusMin: number
  shortMin: number
  longMin: number
  /** A long break comes after this many completed focus sessions. */
  longEvery: number
  autoStart: boolean
  sound: boolean
  notify: boolean
}

export const DEFAULT_SETTINGS: Settings = { focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4, autoStart: false, sound: true, notify: false }

export const LIMITS = {
  focusMin: [1, 120],
  shortMin: [1, 60],
  longMin: [1, 90],
  longEvery: [2, 8],
} as const

export type SettingsErrors = Partial<Record<'focusMin' | 'shortMin' | 'longMin' | 'longEvery', 'range'>>

export function validateSettings(s: Settings): SettingsErrors {
  const errors: SettingsErrors = {}
  for (const key of ['focusMin', 'shortMin', 'longMin', 'longEvery'] as const) {
    const [min, max] = LIMITS[key]
    if (!Number.isInteger(s[key]) || s[key] < min || s[key] > max) errors[key] = 'range'
  }
  return errors
}

export interface Timer {
  phase: Phase
  status: Status
  durationMs: number
  /** Epoch ms of the last start/resume while running, else null. */
  startedAt: number | null
  /** Time already counted before the last start/resume. */
  elapsedMs: number
  /** Epoch ms when the first start of this phase happened. */
  firstStartedAt: number | null
  /** Task the focus session counts for; set when a focus phase starts. */
  taskId: string | null
  /** Focus sessions completed since the last long break. */
  cycle: number
}

export interface Session {
  id: string
  taskId: string | null
  /** Title at the time, so history survives deleting the task. */
  taskTitle: string | null
  startedAt: number
  endedAt: number
  minutes: number
}

export function phaseMs(settings: Settings, phase: Phase): number {
  return (phase === 'focus' ? settings.focusMin : phase === 'short' ? settings.shortMin : settings.longMin) * 60_000
}

export function initialTimer(settings: Settings, phase: Phase = 'focus', cycle = 0): Timer {
  return { phase, status: 'idle', durationMs: phaseMs(settings, phase), startedAt: null, elapsedMs: 0, firstStartedAt: null, taskId: null, cycle }
}

export function elapsedMs(t: Timer, now: number): number {
  const running = t.status === 'running' && t.startedAt !== null ? Math.max(0, now - t.startedAt) : 0
  return Math.min(t.durationMs, t.elapsedMs + running)
}

export const remainingMs = (t: Timer, now: number): number => t.durationMs - elapsedMs(t, now)

export const isDone = (t: Timer, now: number): boolean => t.status === 'running' && remainingMs(t, now) <= 0

export function start(t: Timer, now: number, taskId: string | null): Timer {
  if (t.status === 'running') return t
  return {
    ...t,
    status: 'running',
    startedAt: now,
    firstStartedAt: t.firstStartedAt ?? now,
    taskId: t.phase === 'focus' ? (t.firstStartedAt === null ? taskId : t.taskId) : null,
  }
}

export function pause(t: Timer, now: number): Timer {
  if (t.status !== 'running') return t
  return { ...t, status: 'paused', elapsedMs: elapsedMs(t, now), startedAt: null }
}

/** Back to the start of the current phase. */
export function reset(t: Timer, settings: Settings): Timer {
  return initialTimer(settings, t.phase, t.cycle)
}

/** Choosing a phase by hand (only while nothing is running). */
export function selectPhase(t: Timer, settings: Settings, phase: Phase): Timer {
  if (t.status === 'running') return t
  return initialTimer(settings, phase, t.cycle)
}

function nextPhase(phase: Phase, cycle: number, longEvery: number): { phase: Phase; cycle: number } {
  if (phase !== 'focus') return { phase: 'focus', cycle: phase === 'long' ? 0 : cycle }
  const done = cycle + 1
  return done >= longEvery ? { phase: 'long', cycle: done } : { phase: 'short', cycle: done }
}

/** Skip to the next phase without recording anything. */
export function skip(t: Timer, settings: Settings): Timer {
  const next = t.phase === 'focus' ? { phase: (t.cycle + 1 >= settings.longEvery ? 'long' : 'short') as Phase, cycle: t.cycle } : nextPhase(t.phase, t.cycle, settings.longEvery)
  return initialTimer(settings, next.phase, next.cycle)
}

export interface Completion {
  timer: Timer
  /** Present only when a focus phase ran to its full length. */
  session: Session | null
}

/**
 * A phase reached zero. The end time is computed from the start, so a tab that was asleep
 * still records when the session really ended.
 */
export function complete(t: Timer, settings: Settings, now: number, id: string, taskTitle: string | null): Completion {
  const endedAt = t.startedAt !== null ? t.startedAt + (t.durationMs - t.elapsedMs) : now
  const session: Session | null =
    t.phase === 'focus'
      ? { id, taskId: t.taskId, taskTitle, startedAt: t.firstStartedAt ?? endedAt - t.durationMs, endedAt, minutes: Math.round(t.durationMs / 60_000) }
      : null
  const next = nextPhase(t.phase, t.cycle, settings.longEvery)
  const base = initialTimer(settings, next.phase, next.cycle)
  const timer: Timer = settings.autoStart ? { ...base, status: 'running', startedAt: now, firstStartedAt: now, taskId: next.phase === 'focus' ? t.taskId : null } : base
  return { timer, session }
}

/** Apply new settings: an idle timer takes the new length, a running one keeps its own. */
export function applySettings(t: Timer, settings: Settings): Timer {
  if (t.status !== 'idle') return t
  return { ...t, durationMs: phaseMs(settings, t.phase) }
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
