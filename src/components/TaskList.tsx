import { Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { Focus } from '../hooks/useFocus.ts'
import { useI18n } from '../lib/i18n.ts'
import { MAX_TITLE } from '../lib/tasks.ts'
import { buttonClass, errorClass, fieldClass, primaryClass } from './Modal.tsx'

export function TaskList({ focus }: { focus: Focus }) {
  const { m } = useI18n()
  const { state, dispatch } = focus
  const [title, setTitle] = useState('')

  const counts = new Map<string, number>()
  for (const s of state.sessions) if (s.taskId) counts.set(s.taskId, (counts.get(s.taskId) ?? 0) + 1)

  function submit(event: FormEvent) {
    event.preventDefault()
    dispatch({ type: 'addTask', title, id: crypto.randomUUID(), now: Date.now() })
    // Clear only when the task was accepted.
    if (title.trim() !== '' && title.trim().length <= MAX_TITLE && state.tasks.length < 100) setTitle('')
  }

  return (
    <section aria-labelledby="tasks-title" className="grid content-start gap-4 rounded-2xl border border-line bg-surface p-5">
      <h2 id="tasks-title" className="text-lg font-semibold">{m.tasks.title}</h2>
      <form onSubmit={submit} className="grid gap-2" noValidate>
        <label className="sr-only" htmlFor="new-task">{m.tasks.inputLabel}</label>
        <div className="flex gap-2">
          <input id="new-task" className={fieldClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={m.tasks.placeholder} autoComplete="off" aria-invalid={state.taskError !== null} aria-describedby={state.taskError ? 'task-error' : undefined} />
          <button type="submit" className={primaryClass}><Plus size={16} aria-hidden="true" />{m.tasks.add}</button>
        </div>
        {state.taskError && <p id="task-error" className={errorClass} role="alert">{m.tasks.errors[state.taskError]}</p>}
      </form>

      {state.tasks.length === 0 ? (
        <p className="text-sm text-muted">{m.tasks.empty}</p>
      ) : (
        <ul className="grid gap-2" data-testid="tasks">
          {state.tasks.map((task) => {
            const selected = state.selectedTaskId === task.id
            const n = counts.get(task.id) ?? 0
            return (
              <li key={task.id} className={`flex items-center gap-2 rounded-lg border p-2 ${selected ? 'border-accent bg-raised' : 'border-line'}`} data-selected={selected}>
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[var(--accent)]"
                  checked={task.done}
                  onChange={() => dispatch({ type: 'toggleTask', id: task.id })}
                  aria-label={task.done ? m.tasks.undo(task.title) : m.tasks.done(task.title)}
                />
                <button
                  type="button"
                  className={`min-h-10 min-w-0 flex-1 rounded-md px-2 text-left text-sm font-semibold hover:bg-raised disabled:cursor-default disabled:hover:bg-transparent ${task.done ? 'text-muted line-through' : ''}`}
                  disabled={task.done}
                  aria-pressed={selected}
                  aria-label={m.tasks.select(task.title)}
                  onClick={() => dispatch({ type: 'selectTask', id: task.id })}
                >
                  <span className="block truncate">{task.title}</span>
                  <span className="block text-xs font-normal text-muted">{selected ? `${m.tasks.selected} · ` : ''}{m.tasks.sessions(n)}</span>
                </button>
                <button type="button" className={`${buttonClass} min-w-10 px-2`} onClick={() => dispatch({ type: 'deleteTask', id: task.id })} aria-label={m.tasks.remove(task.title)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
