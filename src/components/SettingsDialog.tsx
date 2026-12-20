import { useState, type FormEvent } from 'react'
import { notificationsSupported } from '../lib/alerts.ts'
import { useI18n } from '../lib/i18n.ts'
import { LIMITS, validateSettings, type Settings } from '../lib/timer.ts'
import { buttonClass, errorClass, fieldClass, labelClass, Modal, primaryClass } from './Modal.tsx'

type NumKey = 'focusMin' | 'shortMin' | 'longMin' | 'longEvery'
const NUMBERS: NumKey[] = ['focusMin', 'shortMin', 'longMin', 'longEvery']

export function SettingsDialog({ open, settings, running, onClose, onSave }: { open: boolean; settings: Settings; running: boolean; onClose: () => void; onSave: (s: Settings) => void }) {
  const { m } = useI18n()
  return (
    <Modal open={open} title={m.settings.title} onClose={onClose}>
      <Form settings={settings} running={running} onClose={onClose} onSave={onSave} />
    </Modal>
  )
}

function Form({ settings, running, onClose, onSave }: { settings: Settings; running: boolean; onClose: () => void; onSave: (s: Settings) => void }) {
  const { m } = useI18n()
  const [numbers, setNumbers] = useState<Record<NumKey, string>>({
    focusMin: String(settings.focusMin), shortMin: String(settings.shortMin), longMin: String(settings.longMin), longEvery: String(settings.longEvery),
  })
  const [flags, setFlags] = useState({ autoStart: settings.autoStart, sound: settings.sound, notify: settings.notify })
  const [submitted, setSubmitted] = useState(false)
  const [notifyNote, setNotifyNote] = useState<string | null>(null)

  const draft: Settings = {
    ...flags,
    focusMin: numbers.focusMin.trim() === '' ? NaN : Number(numbers.focusMin),
    shortMin: numbers.shortMin.trim() === '' ? NaN : Number(numbers.shortMin),
    longMin: numbers.longMin.trim() === '' ? NaN : Number(numbers.longMin),
    longEvery: numbers.longEvery.trim() === '' ? NaN : Number(numbers.longEvery),
  }
  const errors = validateSettings(draft)

  async function toggleNotify(checked: boolean) {
    setNotifyNote(null)
    if (!checked) return setFlags((f) => ({ ...f, notify: false }))
    if (!notificationsSupported()) return setNotifyNote(m.settings.notifyUnsupported)
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    if (permission === 'granted') setFlags((f) => ({ ...f, notify: true }))
    else setNotifyNote(m.settings.notifyDenied)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length === 0) {
      onSave(draft)
      onClose()
    }
  }

  const labels: Record<NumKey, string> = { focusMin: m.settings.focusMin, shortMin: m.settings.shortMin, longMin: m.settings.longMin, longEvery: m.settings.longEvery }

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <div className="grid grid-cols-2 gap-3">
        {NUMBERS.map((key) => (
          <label key={key} className={labelClass}>
            {labels[key]}
            <input className={fieldClass} value={numbers[key]} inputMode="numeric" autoComplete="off" onChange={(e) => setNumbers((n) => ({ ...n, [key]: e.target.value }))} aria-invalid={submitted && !!errors[key]} />
            {submitted && errors[key] && <span className={errorClass} role="alert">{m.settings.range(LIMITS[key][0], LIMITS[key][1])}</span>}
          </label>
        ))}
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={flags.autoStart} onChange={(e) => setFlags((f) => ({ ...f, autoStart: e.target.checked }))} />{m.settings.autoStart}</label>
      <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={flags.sound} onChange={(e) => setFlags((f) => ({ ...f, sound: e.target.checked }))} />{m.settings.sound}</label>
      <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={flags.notify} onChange={(e) => void toggleNotify(e.target.checked)} />{m.settings.notify}</label>
      {notifyNote && <p className={errorClass} role="alert">{notifyNote}</p>}
      {running && <p className="text-sm text-muted">{m.settings.running}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={buttonClass} onClick={onClose}>{m.settings.cancel}</button>
        <button type="submit" className={primaryClass}>{m.settings.save}</button>
      </div>
    </form>
  )
}
