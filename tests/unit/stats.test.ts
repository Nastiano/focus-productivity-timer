import { describe, expect, it } from 'vitest'
import { dayKey, formatMinutes, lastDays, perTask, streak, toCsv, today } from '../../src/lib/stats.ts'
import type { Session } from '../../src/lib/timer.ts'

const noon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0).getTime()
const NOW = noon(2026, 12, 20)
const session = (day: number, minutes = 25, title: string | null = null, id = String(Math.random())): Session => ({
  id, taskId: title ? `t-${title}` : null, taskTitle: title, startedAt: noon(2026, 12, day) - minutes * 60_000, endedAt: noon(2026, 12, day), minutes,
})

describe('stats', () => {
  it('totals today only', () => {
    const s = [session(20), session(20, 50), session(19)]
    expect(today(s, NOW)).toEqual({ minutes: 75, sessions: 2 })
    expect(today([], NOW)).toEqual({ minutes: 0, sessions: 0 })
  })

  it('returns seven days oldest first, with zeros for empty days', () => {
    const days = lastDays([session(20), session(18, 30)], NOW)
    expect(days).toHaveLength(7)
    expect(days.map((d) => d.key)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(days.map((d) => d.minutes)).toEqual([0, 0, 0, 0, 30, 0, 25])
  })

  it('counts a streak of consecutive days and does not break it before the first session of today', () => {
    expect(streak([session(20), session(19), session(18), session(16)], NOW)).toBe(3)
    expect(streak([session(19), session(18)], NOW)).toBe(2)
    expect(streak([session(17)], NOW)).toBe(0)
    expect(streak([], NOW)).toBe(0)
  })

  it('groups minutes per task, biggest first, keeping untitled sessions together', () => {
    const rows = perTask([session(20, 25, 'Write'), session(20, 25, 'Write'), session(20, 30, 'Read'), session(19, 10)])
    expect(rows.map((r) => [r.title, r.sessions, r.minutes])).toEqual([['Write', 2, 50], ['Read', 1, 30], [null, 1, 10]])
  })

  it('formats minutes', () => {
    expect(formatMinutes(25)).toBe('25 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(135)).toBe('2 h 15 min')
  })

  it('exports CSV with quoting and protects against spreadsheet formulas', () => {
    const csv = toCsv([session(20, 25, 'Say "hi", ok'), session(19, 25, '=SUM(A1)')])
    const lines = csv.trim().split('\r\n')
    expect(lines[0]).toBe('started_at,ended_at,minutes,task')
    expect(lines[1].endsWith(",25,'=SUM(A1)")).toBe(true)
    expect(lines[2].endsWith(',25,"Say ""hi"", ok"')).toBe(true)
    expect(dayKey(NOW)).toBe('2026-12-20')
  })
})
