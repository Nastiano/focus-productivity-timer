import { Download, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Focus } from '../hooks/useFocus.ts'
import { useI18n } from '../lib/i18n.ts'
import { formatMinutes, lastDays, perTask, streak, toCsv, today } from '../lib/stats.ts'
import { buttonClass, dangerClass, Modal } from './Modal.tsx'

export function Stats({ focus }: { focus: Focus }) {
  const { m } = useI18n()
  const { state, dispatch, now } = focus
  const [confirming, setConfirming] = useState(false)
  const sessions = state.sessions
  const t = today(sessions, now)
  const days = lastDays(sessions, now)
  const weekFormat = new Intl.DateTimeFormat(m.locale, { weekday: 'short' })
  const dayFormat = new Intl.DateTimeFormat(m.locale, { weekday: 'long', day: 'numeric', month: 'short' })
  const whenFormat = new Intl.DateTimeFormat(m.locale, { dateStyle: 'medium', timeStyle: 'short' })
  const data = days.map((d) => ({ label: weekFormat.format(d.at), minutes: d.minutes, full: dayFormat.format(d.at) }))
  const summary = days.map((d) => m.stats.dayLabel(dayFormat.format(d.at), d.minutes)).join('; ')
  const total = sessions.reduce((sum, s) => sum + s.minutes, 0)
  const recent = [...sessions].sort((a, b) => b.endedAt - a.endedAt).slice(0, 8)
  const byTask = perTask(sessions)

  function exportCsv() {
    const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(sessions)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'focus-sessions.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const tiles: [string, string, string][] = [
    [m.stats.today, formatMinutes(t.minutes), m.tasks.sessions(t.sessions)],
    [m.stats.streak, m.stats.days(streak(sessions, now)), ''],
    [m.stats.total, formatMinutes(total), m.tasks.sessions(sessions.length)],
  ]

  return (
    <section aria-labelledby="stats-title" className="grid min-w-0 gap-5 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="stats-title" className="text-lg font-semibold">{m.stats.title}</h2>
        <div className="flex gap-2">
          <button type="button" className={buttonClass} onClick={exportCsv} disabled={sessions.length === 0}><Download size={16} aria-hidden="true" />{m.stats.export}</button>
          <button type="button" className={buttonClass} onClick={() => setConfirming(true)} disabled={sessions.length === 0}><Trash2 size={16} aria-hidden="true" />{m.stats.clear}</button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 sm:gap-3" data-testid="totals">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="rounded-xl border border-line bg-raised p-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="tabular text-base font-semibold sm:text-2xl">{value}</dd>
            {sub && <dd className="text-xs text-muted">{sub}</dd>}
          </div>
        ))}
      </dl>

      {sessions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">{m.stats.empty}</p>
      ) : (
        <>
          <figure className="m-0 grid gap-2">
            <figcaption className="text-sm font-semibold">{m.stats.week}</figcaption>
            <p className="sr-only">{m.stats.weekLabel(summary)}</p>
            <div className="h-[200px] w-full" aria-hidden="true" data-testid="week-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--muted)" tick={{ fontSize: 12 }} tickLine={false} />
                  <YAxis stroke="var(--muted)" tick={{ fontSize: 11 }} width={32} allowDecimals={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'var(--raised)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)', fontSize: 12 }} labelFormatter={(_, p) => p[0]?.payload.full} formatter={(v) => [`${v} min`, m.stats.focusTime]} />
                  <Bar dataKey="minutes" fill="var(--accent)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </figure>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="grid min-w-0 content-start gap-2">
              <h3 className="text-sm font-semibold">{m.stats.byTask}</h3>
              <table className="w-full text-left text-sm" data-testid="by-task">
                <thead className="text-xs text-muted"><tr><th className="py-1.5 font-semibold">{m.stats.columns.task}</th><th className="py-1.5 text-right font-semibold">{m.stats.sessions}</th><th className="py-1.5 text-right font-semibold">{m.stats.columns.minutes}</th></tr></thead>
                <tbody>
                  {byTask.map((row) => (
                    <tr key={row.taskId ?? 'none'} className="border-t border-line"><td className="max-w-[12rem] truncate py-2">{row.title ?? m.stats.untitled}</td><td className="tabular py-2 text-right">{row.sessions}</td><td className="tabular py-2 text-right">{row.minutes}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid min-w-0 content-start gap-2">
              <h3 className="text-sm font-semibold">{m.stats.recent}</h3>
              <table className="w-full text-left text-sm" data-testid="recent">
                <thead className="text-xs text-muted"><tr><th className="py-1.5 font-semibold">{m.stats.columns.when}</th><th className="py-1.5 font-semibold">{m.stats.columns.task}</th><th className="py-1.5 text-right font-semibold">{m.stats.columns.minutes}</th></tr></thead>
                <tbody>
                  {recent.map((s) => (
                    <tr key={s.id} className="border-t border-line"><td className="py-2 pr-2">{whenFormat.format(s.endedAt)}</td><td className="max-w-[9rem] truncate py-2 pr-2">{s.taskTitle ?? m.stats.untitled}</td><td className="tabular py-2 text-right">{s.minutes}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      <p className="text-xs text-muted">{m.stats.note}</p>

      <Modal open={confirming} title={m.stats.confirmClear} onClose={() => setConfirming(false)}>
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={() => setConfirming(false)}>{m.stats.cancel}</button>
          <button type="button" className={dangerClass} onClick={() => { dispatch({ type: 'clearHistory' }); setConfirming(false) }}>{m.stats.confirm}</button>
        </div>
      </Modal>
    </section>
  )
}
