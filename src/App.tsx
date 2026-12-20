import { Settings as SettingsIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FrameBar } from './components/FrameBar.tsx'
import { buttonClass } from './components/Modal.tsx'
import { SettingsDialog } from './components/SettingsDialog.tsx'
import { Stats } from './components/Stats.tsx'
import { TaskList } from './components/TaskList.tsx'
import { ThemeToggle } from './components/ThemeToggle.tsx'
import { TimerCard } from './components/TimerCard.tsx'
import { useFocus } from './hooks/useFocus.ts'
import { useI18n } from './lib/i18n.ts'

export function App() {
  const { m } = useI18n()
  const focus = useFocus()
  const { state, dispatch, saveFailed } = focus
  const [settingsOpen, setSettingsOpen] = useState(false)
  const running = state.timer.status === 'running'

  // Space starts or pauses, R resets, S skips; never while typing or when a control has the key already.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return
      const el = event.target as HTMLElement
      if (el.closest('input, textarea, select')) return
      if (event.key === ' ' && el.closest('button, a, summary')) return
      if (event.key === ' ') {
        event.preventDefault()
        dispatch({ type: running ? 'pause' : 'start', now: Date.now() })
      } else if (event.key.toLowerCase() === 'r') dispatch({ type: 'reset' })
      else if (event.key.toLowerCase() === 's') dispatch({ type: 'skip' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch, running])

  return (
    <>
      <FrameBar />
      <div className="mx-auto grid max-w-[1180px] grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{m.title}</h1>
            <p className="mt-1 max-w-[60ch] text-muted">{m.tagline}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} onClick={() => setSettingsOpen(true)}><SettingsIcon size={16} aria-hidden="true" />{m.settings.open}</button>
            <ThemeToggle />
          </div>
        </header>

        {saveFailed ? (
          <p className="rounded-lg border border-down px-3 py-2 text-sm text-down" role="alert">{m.storageFailed}</p>
        ) : (
          <p className="text-sm text-muted">{m.storage}</p>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
          <TimerCard focus={focus} />
          <TaskList focus={focus} />
        </div>
        <Stats focus={focus} />
      </div>
      <SettingsDialog open={settingsOpen} settings={state.settings} running={state.timer.status !== 'idle'} onClose={() => setSettingsOpen(false)} onSave={(settings) => dispatch({ type: 'setSettings', settings })} />
    </>
  )
}
