/** A short three-note chime made with the Web Audio API (no audio files). Silent if the browser refuses. */
export function playChime(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const start = ctx.currentTime
    ;[660, 880, 1100].forEach((frequency, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = frequency
      const at = start + i * 0.22
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + 0.22)
    })
    setTimeout(() => void ctx.close(), 1200)
  } catch {
    // No audio available: the visual change is enough.
  }
}

export const notificationsSupported = (): boolean => typeof Notification !== 'undefined'

export function notify(title: string, body: string): void {
  try {
    if (notificationsSupported() && Notification.permission === 'granted') void new Notification(title, { body, silent: true })
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}
