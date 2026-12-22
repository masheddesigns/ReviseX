(function (global) {
  'use strict';

  global.SSC_RELEASES = [
    {"version":"1.4.0","build":41,"changes":[
      "Replaced the unused Start Review banner on Desktop and Mobile with a live subject-aware Progress Card showing due count, completed count, percentage, and progress bar, and removed duplicate counts from the Revisions Due header."
    ]},
    {"version":"1.4.0","build":40,"changes":[
      "Fixed clipped sun/moon on the desktop hero banner (1100x110 viewBox) and hid duplicate mobile KPI/session rows on desktop (>= 960px)."
    ]},
    {"version":"1.4.0","build":39,"changes":[
      "Switched to the Midnight Pine night theme (#08120E / #14271F / #157A52) with distinct #BEF264 completed status indicators and seamless hero sky blending."
    ]},
    {"version":"1.4.0","build":38,"changes":[
      "Blended the Morning, Noon, Evening, and Night hero sky gradients, mountains, stars, and clouds with the pine-teal and cream theme."
    ]},
    {"version":"1.4.0","build":37,"changes":[
      "Refreshed the Revise X logo, browser and install icons, and the dark interface with the new teal, cream, and coral palette."
    ]},
    {"version":"1.4.0","build":36,"changes":[
      "Added Customer support (mashingdesigns@gmail.com) and collapsible Version sections in What’s New & About.",
      "Polished Settings & Reminders spacing, button alignment/padding, and removed the heading focus ring."
    ]},
    {"version":"1.4.0","build":35,"changes":[
      "Displayed all date inputs (Original Study Date, Exam Date, and Search Date filter) consistently in DD/MM/YYYY format regardless of browser or OS locale."
    ]},
    {"version":"1.4.0","build":34,"changes":[
      "Aligned Reminders buttons (+ Add Time inline with time chips, Save/Test on their own row) and improved notification reliability (30s schedule check, safe fallback on Android/desktop, per-slot tags, and Test toast feedback)."
    ]},
    {"version":"1.4.0","build":33,"changes":[
      "Improved button touch targets (44px icon and reorder buttons, taller mobile pills), kept full contrast on completed cards, and added flex-wrap on the mobile session banner."
    ]},
    {"version":"1.4.0","build":32,"changes":[
      "Applied UI/UX Pro Max audit fixes: >=44px mobile hero touch targets, 2x2 KPI grid on narrow phones, wrapped level header, aria-hidden decorative SVGs, cleaner desktop view header, and collapsed empty install row."
    ]},
    {"version":"1.4.0","build":30,"changes":[
      "Rebranded app to Revise X — Smart Revision Planner across UI, manifest, notifications, and native configs."
    ]},
    {"version":"1.4.0","build":29,"changes":[
      "Kept the Custom OAuth Client ID input blank by default unless a user saves a custom override."
    ]},
    {"version":"1.4.0","build":28,"changes":[
      "Added Install on phone and Check for Updates / Update Now controls in Settings → What’s New & About."
    ]},
    {"version":"1.4.0","build":27,"changes":[
      "Fixed stale stylesheet/script caching on mobile devices by adding build cache-busting and Service Worker no-cache revalidation."
    ]},
    {"version":"1.4.0","build":26,"changes":[
      "Restored missing release notes history for builds 16–24 in What’s New."
    ]},
    {"version":"1.4.0","build":25,"changes":[
      "Redesigned Desktop workspace (>= 960px) and Mobile Timeline dashboard with live KPI cards, daily revision session banner, and a time-of-day animated sky backdrop (Morning, Noon, Evening, Night).",
      "Added derived XP, Levels, Subject Mastery Tiers, Streak tracking, Achievements, a Progression modal, and XP/Achievement snackbar notifications.",
      "Added support for multiple Exam Dates in Study setup with Calendar exam highlighting and an Exam Countdown pill.",
      "Moved Jump to Today into the mobile date header row for quicker navigation."
    ]},
    {"version":"1.3.0","build":24,"changes":[
      "Compacted JSON export, recovery snapshot, and Google Drive backup payloads (~79% smaller)."
    ]},
    {"version":"1.3.0","build":23,"changes":[
      "Restricted the Floating Action Button (FAB) to mobile viewports (<= 740px)."
    ]},
    {"version":"1.3.0","build":22,"changes":[
      "Fixed UI/UX audit issues including responsive breakpoints, focus-visible outlines, touch targets, and FAB scope."
    ]},
    {"version":"1.3.0","build":21,"changes":[
      "Synced release notes, web manifest, deployment docs, and Capacitor configuration."
    ]},
    {"version":"1.3.0","build":20,"changes":[
      "Applied UI polish: 12px minimum typography, collapsible completed revisions, mobile Search Timeline link, and improved toast positioning."
    ]},
    {"version":"1.3.0","build":19,"changes":[
      "Unified mobile Log Study and header Add Study actions into a single Floating Action Button."
    ]},
    {"version":"1.3.0","build":18,"changes":[
      "Redesigned tab strips, bottom navigation active indicator, and segmented filter controls."
    ]},
    {"version":"1.3.0","build":17,"changes":[
      "Fixed search result card row alignment."
    ]},
    {"version":"1.3.0","build":16,"changes":[
      "Added subject priority reordering in Settings, quick-filter chips on Timeline & Stats, and priority-first sorting for Revisions Due and Overdue."
    ]},
    {"version":"1.3.0","build":15,"changes":[
      "Today’s review and Log study are available at the top of Timeline. Search results are easier to open and scan on phones.",
      "Browser Back closes dialogs and returns from Subject Details or Settings to the previous screen.",
      "Add Study uses a full-screen editor on compact phones with a separate Save bar and keeps unfinished drafts when you go back.",
      "Larger touch targets, clearer date hints, and reduced-motion support improve mobile accessibility.",
      "Focus Sessions show how many revisions you completed and skipped."
    ]},
    {"version":"1.3.0","build":14,"changes":[
      "Open a subject in Stats to see due, overdue, and upcoming revisions, this week’s activity, and topic records.",
      "Start a Focus Session for up to five topics in one subject. Today’s revisions come first, followed by the oldest overdue topics.",
      "Subject progress shows small completions as less than 1% and explains when there are no topics yet.",
      "Subject details refresh after backup restores and Drive sync. Replacing the study log ends any open Focus Session so it cannot change a restored topic.",
      "Search, filter, and sort topic records within a subject. More prominent study dates distinguish repeated topic names."
    ]},
    {"version":"1.3.0","build":13,"changes":[
      "Settings is grouped into Study setup, Reminders, Backup & recovery, and What’s New & About. What’s New shows changes by version and build.",
      "Weekly Review in Stats shows topics studied, questions studied, and revision completions by subject.",
      "Start a Focus Session from Revisions Due to work through one revision at a time. The current card stays protected when sync updates the queue.",
      "Pin topics from their details and find them with the Pinned filter in Search.",
      "Set an optional exam countdown in Study setup. It updates at midnight, and unsaved Settings edits survive navigation and refresh.",
      "Preview schedule changes before applying them to pending revisions. Completed stages are preserved, and older backups no longer bring back retired stages.",
      "Backup & recovery shows the latest Drive backup, the last sync on this device, the last JSON export, and devices with Drive backups.",
      "JSON backups include pinned topics and the exam date. Import rejects duplicate revision stages and supports due dates that cross into year 10000.",
      "Backup imports include edits saved in another tab in the recovery copy. Restored logs stay in place during sync, and competing restores prompt you to choose a backup.",
      "Drive disconnects apply across browser tabs, temporary lookup failures keep the last known backup details, and unchanged backups skip repeat uploads."
    ]},
    {"version":"1.2.0","build":12,"changes":["Fixed the update prompt so Later works immediately after closing a dialog."]},
    {"version":"1.2.0","build":11,"changes":["Kept the update prompt clear of dialogs and preserved unsaved study drafts across Refresh."]},
    {"version":"1.2.0","build":10,"changes":["Improved mobile alignment, Settings spacing, touch targets, and Delete button contrast.","Separated completed revision status from its Undo action."]},
    {"version":"1.2.0","build":9,"changes":["Updated the app’s caching behavior to pick up new web deployments sooner."]},
    {"version":"1.2.0","build":8,"changes":["Improved Drive sync timing and waited for local records to load before starting automatic sync."]},
    {"version":"1.2.0","build":7,"changes":["Added an update prompt when a new web build is available."]},
    {"version":"1.2.0","build":6,"changes":["Improved Drive session reuse when reopening the app."]},
    {"version":"1.2.0","build":5,"changes":["Added configurable revision stages, more subject colors, and multiple reminder times."]},
    {"version":"1.2.0","build":4,"changes":["Enabled centrally configured Google Drive sign-in on the hosted app."]},
    {"version":"1.2.0","build":3,"changes":["Fixed an unwanted sign-in redirect and moved custom Google sign-in setup into an expandable section."]},
    {"version":"1.2.0","build":2,"changes":["Added app version and build information to Settings."]}
  ];
})(window);
