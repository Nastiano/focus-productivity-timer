import type { Session } from './timer.ts'

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDays(ms: number, days: number): number {
  const d = new Date(ms)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

export interface DayTotal {
  key: string
  at: number
  minutes: number
  sessions: number
}

export function totalsByDay(sessions: Session[]): Map<string, DayTotal> {
  const map = new Map<string, DayTotal>()
  for (const s of sessions) {
    const key = dayKey(s.endedAt)
    const day = map.get(key) ?? { key, at: s.endedAt, minutes: 0, sessions: 0 }
    day.minutes += s.minutes
    day.sessions += 1
    map.set(key, day)
  }
  return map
}

export function today(sessions: Session[], now: number): { minutes: number; sessions: number } {
  const day = totalsByDay(sessions).get(dayKey(now))
  return { minutes: day?.minutes ?? 0, sessions: day?.sessions ?? 0 }
}

/** The last `n` days ending today, oldest first, with zeros for empty days. */
export function lastDays(sessions: Session[], now: number, n = 7): DayTotal[] {
  const totals = totalsByDay(sessions)
  return Array.from({ length: n }, (_, i) => {
    const at = addDays(now, i - (n - 1))
    const key = dayKey(at)
    return totals.get(key) ?? { key, at, minutes: 0, sessions: 0 }
  })
}

/** Consecutive days with at least one session. A day without one yet today does not break the streak. */
export function streak(sessions: Session[], now: number): number {
  const totals = totalsByDay(sessions)
  let cursor = now
  if (!totals.has(dayKey(cursor))) cursor = addDays(cursor, -1)
  let days = 0
  while (totals.has(dayKey(cursor))) {
    days += 1
    cursor = addDays(cursor, -1)
  }
  return days
}

export interface TaskTotal {
  taskId: string | null
  title: string | null
  sessions: number
  minutes: number
}

export function perTask(sessions: Session[]): TaskTotal[] {
  const map = new Map<string, TaskTotal>()
  for (const s of sessions) {
    const key = s.taskId ?? ''
    const row = map.get(key) ?? { taskId: s.taskId, title: s.taskTitle, sessions: 0, minutes: 0 }
    row.sessions += 1
    row.minutes += s.minutes
    map.set(key, row)
  }
  return [...map.values()].sort((a, b) => b.minutes - a.minutes || (a.title ?? '').localeCompare(b.title ?? ''))
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** A spreadsheet treats a cell starting with = + - @ as a formula; prefix those. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function toCsv(sessions: Session[]): string {
  const rows = [...sessions].sort((a, b) => a.startedAt - b.startedAt).map((s) =>
    [new Date(s.startedAt).toISOString(), new Date(s.endedAt).toISOString(), String(s.minutes), csvCell(s.taskTitle ?? '')].join(','),
  )
  return ['started_at,ended_at,minutes,task', ...rows].join('\r\n') + '\r\n'
}
