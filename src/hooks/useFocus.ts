import { useEffect, useReducer, useRef, useState } from 'react'
import { notify, playChime } from '../lib/alerts.ts'
import { useI18n } from '../lib/i18n.ts'
import { reportSave, useSaveFailed } from '../lib/saveStatus.ts'
import { fromData, reducer, type State } from '../lib/state.ts'
import { load, save } from '../lib/storage.ts'
import { formatClock, remainingMs } from '../lib/timer.ts'

export function useFocus() {
  const { m } = useI18n()
  const [state, dispatch] = useReducer(reducer, null, () => {
    let data
    try {
      data = load(window.localStorage, Date.now())
    } catch {
      data = load({ getItem: () => null } as unknown as Storage, Date.now())
    }
    return fromData(data)
  })
  const [now, setNow] = useState(() => Date.now())
  const saveFailed = useSaveFailed()
  const { tasks, sessions, settings, timer, selectedTaskId } = state
  const running = timer.status === 'running'

  // The clock reads real time on every tick, so a throttled background tab catches up instead of drifting.
  useEffect(() => {
    const tick = () => {
      const at = Date.now()
      setNow(at)
      dispatch({ type: 'tick', now: at, id: crypto.randomUUID() })
    }
    tick()
    const id = setInterval(tick, running ? 250 : 15_000)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [running])

  useEffect(() => {
    try {
      reportSave(save(window.localStorage, { tasks, sessions, settings, timer, selectedTaskId }))
    } catch {
      reportSave(false)
    }
  }, [tasks, sessions, settings, timer, selectedTaskId])

  // One chime/notification per finished phase.
  const lastSeq = useRef(state.lastCompleted?.seq ?? 0)
  useEffect(() => {
    const done = state.lastCompleted
    if (!done || done.seq === lastSeq.current) return
    lastSeq.current = done.seq
    if (state.settings.sound) playChime()
    if (state.settings.notify) notify(m.title, done.phase === 'focus' ? m.notification.focusDone : m.notification.breakDone)
  }, [state.lastCompleted, state.settings.sound, state.settings.notify, m])

  const clock = formatClock(remainingMs(timer, now))
  useEffect(() => {
    document.title = running ? `${clock} · ${m.phase[timer.phase]} — ${m.title}` : `${m.title} — Pomodoro`
  }, [clock, running, timer.phase, m])

  return { state: state as State, dispatch, now, clock, saveFailed }
}

export type Focus = ReturnType<typeof useFocus>
