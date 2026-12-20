import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { useI18n } from '../lib/i18n.ts'
import type { Focus } from '../hooks/useFocus.ts'
import { elapsedMs, type Phase } from '../lib/timer.ts'
import { buttonClass, primaryClass } from './Modal.tsx'

const PHASES: Phase[] = ['focus', 'short', 'long']
const COLOR: Record<Phase, string> = { focus: 'var(--accent)', short: 'var(--rest)', long: 'var(--long)' }
const R = 104
const CIRC = 2 * Math.PI * R

export function TimerCard({ focus }: { focus: Focus }) {
  const { m } = useI18n()
  const { state, dispatch, now, clock } = focus
  const { timer, settings, tasks, selectedTaskId } = state
  const running = timer.status === 'running'
  const progress = elapsedMs(timer, now) / timer.durationMs
  const activeTask = tasks.find((t) => t.id === (timer.firstStartedAt !== null ? timer.taskId : selectedTaskId))
  const statusText = running ? m.timer.running : timer.status === 'paused' ? m.timer.paused : m.timer.ready

  return (
    <section aria-labelledby="timer-title" className="grid justify-items-center gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <h2 id="timer-title" className="sr-only">{m.title}</h2>
      <fieldset className="m-0 inline-flex min-w-0 max-w-full overflow-hidden rounded-lg border border-line p-0">
        <legend className="sr-only">{m.phaseLabel}</legend>
        {PHASES.map((phase) => (
          <button
            key={phase}
            type="button"
            aria-pressed={timer.phase === phase}
            disabled={running}
            onClick={() => dispatch({ type: 'setPhase', phase })}
            className={`min-h-10 px-3 text-sm font-semibold sm:px-4 ${timer.phase === phase ? 'bg-ink text-bg' : 'bg-raised text-ink hover:bg-surface'} disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {m.phase[phase]}
          </button>
        ))}
      </fieldset>

      <div className="relative grid size-[min(78vw,280px)] place-items-center" data-testid="timer" data-phase={timer.phase} data-status={timer.status}>
        <svg viewBox="0 0 240 240" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="120" cy="120" r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
          <circle cx="120" cy="120" r={R} fill="none" stroke={COLOR[timer.phase]} strokeWidth="10" strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)} />
        </svg>
        <div className="grid justify-items-center gap-1">
          <p className="tabular text-[clamp(2.6rem,14vw,4rem)] leading-none font-semibold" data-testid="clock" aria-hidden="true">{clock}</p>
          <p className="sr-only">{m.timer.remaining(clock)}</p>
          <p className="text-sm font-semibold text-muted" style={{ color: COLOR[timer.phase] }}>{m.phase[timer.phase]} · {statusText}</p>
        </div>
      </div>

      <output className="sr-only" aria-live="polite">{`${m.phase[timer.phase]}, ${statusText}`}</output>

      <div className="flex flex-wrap justify-center gap-2">
        {running ? (
          <button type="button" className={primaryClass} onClick={() => dispatch({ type: 'pause', now: Date.now() })}>
            <Pause size={16} aria-hidden="true" />{m.timer.pause}
          </button>
        ) : (
          <button type="button" className={primaryClass} onClick={() => dispatch({ type: 'start', now: Date.now() })}>
            <Play size={16} aria-hidden="true" />{timer.status === 'paused' ? m.timer.resume : m.timer.start}
          </button>
        )}
        <button type="button" className={buttonClass} onClick={() => dispatch({ type: 'reset' })} disabled={timer.status === 'idle'}>
          <RotateCcw size={16} aria-hidden="true" />{m.timer.reset}
        </button>
        <button type="button" className={buttonClass} onClick={() => dispatch({ type: 'skip' })}>
          <SkipForward size={16} aria-hidden="true" />{m.timer.skip}
        </button>
      </div>

      <div className="grid justify-items-center gap-1 text-center text-sm text-muted">
        {timer.phase === 'focus' && <p data-testid="current-task">{activeTask ? m.timer.task(activeTask.title) : m.timer.noTask}</p>}
        <p>{m.timer.cycle(timer.cycle, settings.longEvery)}</p>
        <p className="hidden sm:block">{m.timer.shortcuts}</p>
      </div>
    </section>
  )
}
