# SSC Smart Revision Tracker

An offline-first study tracker for SSC exam preparation. Log what you study, schedule spaced revisions, and see what needs attention by subject.

[Open the app](https://masheddesigns.github.io/smart-revision-tracker/) · [Deployment and packaging](./DEPLOYMENT.md)

## What’s new in v1.3.0 · Build 14

- **Subject Details** shows due-today, overdue, and upcoming revisions alongside study days, questions logged, and revisions completed this week.
- **Subject Focus Sessions** review up to five topics. Today’s revisions come first, followed by the oldest overdue, with one revision per topic.
- **Topic records** can be searched, filtered by revision status, and sorted by study date, review priority, or title. Study dates distinguish repeated topic names.
- **Backup and recovery** rebuild Subject Details from the restored study log. Replacing that log ends an open Focus Session, including across tabs.

Open **Settings → What’s New & About** for the full version and build history.

---

## Features

- **Daily Timeline & Spaced Revision Scheduling:** Log topics with subject, question count, and original study date. Automatically schedules 7 revision stages (`R1–R7`, default `+1, +3, +7, +15, +30, +60, +120` days) with configurable intervals.
- **Overdue Catch-Up Queue:** Collapsible **Overdue Revisions** section on Today's Timeline to catch up on missed revisions without losing your place.
- **Search, Calendar & Stats:** Filter by topic, subject, or date (`DD-MM-YYYY`), browse monthly activity dots in the calendar modal, and track completion metrics in **Stats**.
- **Study tools:** Start a Focus Session from Revisions Due, filter Search by pinned topics, set an optional exam countdown, and see this week’s activity in Weekly Review.
- **Custom Subjects:** Add, remove, or reset up to 12 subjects in **Settings**.
- **Settings and release history:** Preview changes to pending revisions in **Study setup** and find version and build notes in **What’s New & About**.
- **Offline-First Storage & Cross-Tab Sync:**
  - Primary storage in **IndexedDB** (`ssc_revision_tracker_db` v2, per-record `entries` + `meta` stores) with `localStorage` fallback.
  - Real-time cross-tab synchronization via `BroadcastChannel`.
  - JSON backups include pins and the exam date. Import previews the replacement, validates revision stages, and saves a recovery snapshot (**Restore Previous Snapshot**).
- **Client-Side Google Drive Backup:**
  - Zero-backend sync using Google Identity Services and each device's own file (`ssc-revision-device-<deviceId>.json`) in the hidden `appDataFolder` scope.
  - Syncs on app open, on tab focus, periodically (every 5 minutes), after edits (debounced), and on reconnect, with causal `resetEpoch` and per-revision conflict merging.
  - **Backup & recovery** shows the latest Drive backup, this browser’s last sync, devices with backups, and the last JSON export. Competing restores prompt you to choose which study log to keep.
- **Daily Reminders:** Optional in-app/browser notification reminders when revisions are due today (requires HTTPS or installed PWA while open).
- **Responsive layouts and keyboard support** include a compact mobile view, a two-column desktop Timeline, focus management in dialogs, and status announcements.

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
├── icons/                      # SVG and 192px/512px PNG icons
├── tests/test.html             # Browser unit test suite
├── native/
│   ├── tauri/                  # Windows Tauri v2 wrapper scaffold
│   └── capacitor/              # Android Capacitor wrapper scaffold
├── server.ps1                  # Local Windows PowerShell HTTP server
└── DEPLOYMENT.md               # Hosting, OAuth, Windows, and Android guide
```
