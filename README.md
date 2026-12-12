# Revise X

**Smart Revision Planner** — An offline-first spaced revision tracker for competitive exam preparation. Log what you study, schedule `R1–R7` revisions automatically, track XP & consistency, and see what needs attention by subject.

[Open the app](https://masheddesigns.github.io/ReviseX/) · [Deployment and packaging](./DEPLOYMENT.md)

## What’s new in v1.4.0 · Build 30

- **Rebranded to Revise X — Smart Revision Planner:** Updated app title, sidebar/header branding, PWA manifest, notifications, and native wrapper configs.
- **Desktop Workspace & Mobile Dashboard:** Redesigned Desktop workspace (`>= 960px`) and Mobile Timeline dashboard with live KPI cards, daily revision session banner, `Jump to Today` in the mobile date header, and an animated **time-of-day sky & mountain backdrop** (Morning, Noon, Evening, Night).
- **Progression, XP, Levels & Achievements:** Derived XP, Level progression, Subject Mastery Tiers, Streak tracking, a **Progression & Consistency** modal, and XP/Achievement snackbar notifications.
- **Multiple Exam Dates & Calendar Highlights:** Configure multiple upcoming exam dates in **Study setup** with Exam Countdown pills and calendar exam-day indicators.
- **Compact Backups (~79% Smaller) & PWA Controls:** Compacted JSON/Drive sync payloads, kept Custom OAuth Client ID blank unless overridden, and added **Install on phone** & **Check for Updates / Update Now** in **Settings → What’s New & About**.

Open **Settings → What’s New & About** for the full version and build history.

---

## Features

- **Daily Timeline & Spaced Revision Scheduling:** Log topics with subject, question count, and original study date. Automatically schedules 7 revision stages (`R1–R7`, default `+1, +3, +7, +15, +30, +60, +120` days) with configurable intervals and a time-of-day animated sky backdrop on both desktop and mobile.
- **Overdue Catch-Up Queue & Priority Sorting:** Collapsible **Overdue Revisions** section on Today's Timeline sorted by subject priority first, then revision stage.
- **Focus Sessions & Subject Details:** Start a Focus Session from **Revisions Due** or inside **Subject Details** (up to 5 topics, today's revisions first followed by oldest overdue), with search, status filters, and sort controls.
- **Progression, XP & Consistency:** Earn derived XP from logged topics, completed revisions, questions, and topic mastery; unlock achievements and track active study streaks without altering backup schema.
- **Search, Calendar & Analytics:** Filter by topic, subject, pins, or date (`DD-MM-YYYY`), browse monthly activity and exam dates in the calendar modal, and inspect **Weekly Review** + per-subject completion metrics in **Stats / Analytics**.
- **Custom Subjects & Multiple Exam Dates:** Add, remove, reorder priority, or reset up to 12 subjects and manage multiple exam countdown dates in **Settings → Study setup**.
- **Offline-First Storage & Cross-Tab Sync:**
  - Primary storage in **IndexedDB** (`ssc_revision_tracker_db` v2, per-record `entries` + `meta` stores) with `localStorage` fallback.
  - Real-time cross-tab synchronization via `BroadcastChannel`.
  - Compact JSON backups (~79% smaller) include pins and exam preferences. Import previews the replacement, validates revision stages, and saves a recovery snapshot (**Restore Previous Snapshot**).
- **Client-Side Google Drive Backup:**
  - Zero-backend sync using Google Identity Services and each device's own file (`ssc-revision-device-<deviceId>.json`) in the hidden `appDataFolder` scope.
  - Syncs on app open, on tab focus, periodically (every 5 minutes), after edits (debounced), and on reconnect, with causal `resetEpoch` and per-revision conflict merging.
  - **Backup & recovery** shows the latest Drive backup, this browser’s last sync, devices with backups, and the last JSON export. Competing restores prompt you to choose which study log to keep.
- **Installable PWA, Updates & Reminders:** One-tap **Install on phone** & **Check for Updates / Update Now** in **Settings → What’s New & About**, plus optional daily reminder notifications.
- **Responsive Layouts & Accessibility:** Dedicated Desktop sidebar workspace (`>= 960px`), mobile bottom-nav & FAB (`<= 740px`), keyboard navigation, focus management in dialogs, and `prefers-reduced-motion` support.

---

## Quick Start (Local)

### Option 1: Windows PowerShell Server
```powershell
.\server.ps1 -Port 8080
```
Then open `http://localhost:8080` in your browser.

### Option 2: Any Static File Server (macOS / Linux / Windows)
```bash
npx serve . -l 8080
# or
python3 -m http.server 8080
```
Open `http://localhost:8080`.

---

## Hosting, Google Drive Backup, Windows & Android

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full instructions on:
1. **Hosting on HTTPS** (GitHub Pages, Cloudflare Pages, or Netlify).
2. **Linking Google Drive Backup** from **Settings → Backup & recovery**.
3. **Windows App:** Install directly as a PWA from Microsoft Edge / Chrome, or build a standalone `.exe`/`.msi` using the Tauri v2 scaffold in `native/tauri/`.
4. **Android App:** Package the hosted HTTPS URL as a Trusted Web Activity (TWA) via PWABuilder (`.well-known/assetlinks.json` template included), or build an offline APK using the Capacitor scaffold in `native/capacitor/`.

---

## Running Tests

Open `tests/test.html` in a browser via your local server to run the unit tests for date math, revision scheduling, subject statistics and filters, backup validation, recovery, and sync reconciliation.

---

## Project Structure

```text
├── index.html                  # App shell, views, and modals
├── css/styles.css              # Responsive dark-theme styles
├── js/
│   ├── date-utils.js           # UTC calendar math & DD-MM-YYYY formatting
│   ├── idb-storage.js          # IndexedDB v2 per-record storage helper
│   ├── store.js                # State, validation, merge, tombstones, cross-tab sync
│   ├── release-notes.js        # Version and build history shown in Settings
│   ├── sync-gdrive.js          # Google Drive appDataFolder OAuth & multi-device sync
│   ├── notifications.js        # Daily revision reminder scheduler
│   ├── ui.js                   # DOM rendering, accessibility, and event handlers
│   └── app.js                  # App bootstrap & Service Worker registration
├── sw.js                       # Network-first Service Worker with offline fallback
├── manifest.webmanifest        # PWA manifest
├── icons/                      # Logo, favicons, and install and notification icons
├── tests/test.html             # Browser unit test suite
├── native/
│   ├── tauri/                  # Windows Tauri v2 wrapper scaffold
│   └── capacitor/              # Android Capacitor wrapper scaffold
├── server.ps1                  # Local Windows PowerShell HTTP server
└── DEPLOYMENT.md               # Hosting, OAuth, Windows, and Android guide
```
