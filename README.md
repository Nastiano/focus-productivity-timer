# Focus

Pomodoro timer with a task list, session history and statistics. An independent portfolio project: a small, working demo, not a commercial product.

**Live demo:** not published yet. After deployment it will be at https://nastiano.github.io/focus-productivity-timer/ (GitHub Pages).

## Purpose

Shows a timer that stays correct in a background tab, state that survives a reload, and statistics that count only what really happened.

## Key features

- Focus, short break and long break phases; a long break after a configurable number of focus sessions (default 25 / 5 / 15 minutes, every 4).
- Tasks (up to 100): add, select, mark done, delete. A focus session counts for the selected task, or for no task.
- **A session is recorded only when its timer reaches zero.** Reset, skipped and abandoned sessions are not recorded.
- The clock is computed from the start time, not from ticks, so a throttled or sleeping tab catches up with the right end time.
- Statistics: today, day streak, all time, focus minutes per day (last 7 days), totals by task, recent sessions. CSV export (cells that start with `=`, `+`, `-` or `@` are neutralised) and history clearing with confirmation.
- Settings: lengths (validated ranges), auto-start of the next phase, end-of-session chime (Web Audio, no files), optional browser notification (asks permission, explains when blocked).
- Keyboard: Space start/pause, R reset, S skip (not while typing). The tab title shows the remaining time while running.
- Light, dark and system theme; English and Spanish; labelled controls, visible focus, reduced-motion respected; the chart has a text equivalent.
- If the browser refuses to save (private mode, full storage), a visible warning says so.

## Screenshots

![Focus on desktop](docs/screenshot.webp)

![Focus on a phone](docs/screenshot-phone.webp)

The screenshots come from the Playwright run: a week of sessions was produced by running the real app on a **simulated clock** (each session started and fast-forwarded to zero), not by writing data into storage. The dates and times shown are therefore simulated.

## Technology stack

React 19, TypeScript, Vite, Tailwind CSS 4, Recharts, `localStorage`. No backend, no accounts, no network requests.

## Architecture

```
src/lib/timer.ts     pure timer rules (start, pause, complete, skip, phases); time is always passed in
src/lib/state.ts     reducer: tasks, selection, timer, settings, history
src/lib/stats.ts     daily totals, streak, per-task totals, CSV
src/lib/storage.ts   versioned localStorage load/save with validation of every field
src/hooks/useFocus.ts  ticks on real time, persists, plays the chime/notification once per finished phase
src/components/      TimerCard, TaskList, Stats, SettingsDialog, FrameBar, ThemeToggle
```

Data lives in `localStorage` under `focus.data.v1`. Corrupt or tampered data falls back to defaults field by field; sessions older than a year are dropped.

## Installation

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | type-check and production build |
| `npm run lint` | oxlint |
| `npm run typecheck` | `tsc -b` |
| `npm test` | Vitest: timer rules, statistics, reducer, storage, UI components |
| `npm run test:e2e` | Playwright, desktop and phone, on a simulated clock |

## Tests

Run on 2026-12-19: lint, type-check and build clean; 43 unit and component tests; 8 Playwright tests (desktop and phone).

## Deployment

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages (Settings → Pages → Source: GitHub Actions). No configuration or secrets are needed.

## Limitations

- Data stays in one browser; there is no sync between devices.
- A timer only advances while the page is open or when it is reopened (it catches up on return). It cannot ring while the browser is closed.
- Notifications depend on the browser; some mobile browsers do not allow them from a normal page.
- Sound may be blocked by the browser until the page has had a user interaction (starting the timer counts).

## Licence

MIT (see `LICENSE`). Third-party packages: `THIRD_PARTY_NOTICES.md`.
