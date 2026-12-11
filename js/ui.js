(function (global) {
  'use strict';

  var DateUtils = global.SSCDateUtils;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createUI(store, gdriveSync, notifier) {
    function renderSubjectBadge(subj) {
      var c = typeof store.getSubjectColor === 'function' ? store.getSubjectColor(subj) : null;
      var styleAttr = c
        ? ' style="color:' + escapeHtml(c.text) + ';background:' + escapeHtml(c.bg) + ';"'
        : '';
      return '<span class="subject-badge subject-' + escapeHtml(subj) + '"' + styleAttr + '>' +
        escapeHtml(subj) + '</span>';
    }
    var DRAFTS_SESSION_KEY = 'ssc_entry_drafts_v1';
    var SETTINGS_DRAFTS_SESSION_KEY = 'ssc_settings_drafts_v1';
    var LAST_JSON_EXPORT_KEY = 'ssc_last_json_export_v1';
    var SETTINGS_DRAFT_FIELDS = ['intervalDraft', 'reminderDraft', 'examDateDraft', 'clientIdDraft'];
    function loadSessionDrafts() {
      var map = Object.create(null);
      try {
        var raw = window.sessionStorage && window.sessionStorage.getItem(DRAFTS_SESSION_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            Object.keys(parsed).forEach(function (k) {
              if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
                map[k] = parsed[k];
              }
            });
          }
        }
      } catch (e) {}
      return map;
    }

    function persistSessionDrafts() {
      try {
        if (window.sessionStorage) {
          window.sessionStorage.setItem(DRAFTS_SESSION_KEY, JSON.stringify(state.entryDrafts));
        }
      } catch (e) {}
    }

    function loadSettingsDrafts() {
      try {
        var saved = JSON.parse(window.sessionStorage.getItem(SETTINGS_DRAFTS_SESSION_KEY));
        return saved && typeof saved === 'object' ? saved : {};
      } catch (error) {
        return {};
      }
    }

    function setSettingsDraft(field, value) {
      state[field] = value;
      try {
        var drafts = {};
        SETTINGS_DRAFT_FIELDS.forEach(function (name) {
          if (state[name] !== null) drafts[name] = state[name];
        });
        if (Object.keys(drafts).length > 0) {
          window.sessionStorage.setItem(SETTINGS_DRAFTS_SESSION_KEY, JSON.stringify(drafts));
        } else {
          window.sessionStorage.removeItem(SETTINGS_DRAFTS_SESSION_KEY);
        }
      } catch (error) {
        // The current tab still retains its drafts when session storage is unavailable.
      }
    }

    var settingsDrafts = loadSettingsDrafts();
    var state = {
      activeView: 'timeline',
      selectedDate: DateUtils.getTodayISO(),
      calendarYear: 2026,
      calendarMonth: 12,
      detailEntryId: null,
      entryModalSubject: 'Maths',
      searchQuery: '',
      searchSubject: '__ALL__',
      timelineSubject: '__ALL__',
      searchDateISO: '',
      searchLimit: 50,
      searchPinned: false,
      statsPeriod: 'all',
      statsSubject: null,
      subjectRecordsLimit: 25,
      reviewSubject: null,
      reviewGeneration: null,
      settingsPage: 'study',
      intervalDraft: settingsDrafts.intervalDraft && Array.isArray(settingsDrafts.intervalDraft.values)
        ? settingsDrafts.intervalDraft : null,
      reminderDraft: settingsDrafts.reminderDraft && Array.isArray(settingsDrafts.reminderDraft.times)
        ? settingsDrafts.reminderDraft : null,
      examDateDraft: typeof settingsDrafts.examDateDraft === 'string' ? settingsDrafts.examDateDraft : null,
      clientIdDraft: typeof settingsDrafts.clientIdDraft === 'string' ? settingsDrafts.clientIdDraft : null,
      reviewQueue: [],
      reviewTotal: 0,
      reviewCompleted: 0,
      reviewSkipped: 0,
      reviewDisplayedKey: null,
      reviewActionKey: null,
      overdueLimit: 30,
      overdueExpanded: false,
      completedExpanded: false,
      entryDrafts: loadSessionDrafts(),
      pendingDraftDate: null,
      lastFocusedElement: null,
      confirmAction: null
    };

    var todayParts = DateUtils.parseISO(state.selectedDate);
    if (todayParts) {
      state.calendarYear = todayParts.year;
      state.calendarMonth = todayParts.month;
    }

    var els = {
      headerSubtitle: document.getElementById('header-subtitle'),
      timelineHeaderActions: document.getElementById('timeline-header-actions'),
      storageErrorBanner: document.getElementById('storage-error-banner'),
      storageErrorText: document.getElementById('storage-error-text'),
      btnHeaderSync: document.getElementById('btn-header-sync'),
      gdriveConflict: document.getElementById('gdrive-conflict'),
      gdriveConflictChoice: document.getElementById('gdrive-conflict-choice'),
      gdriveConflictPreview: document.getElementById('gdrive-conflict-preview'),
      btnGDriveKeepBackup: document.getElementById('btn-gdrive-keep-backup'),
      syncStatusStrip: document.getElementById('sync-status-strip'),
      btnStripSync: document.getElementById('btn-strip-sync'),
      btnJumpToday: document.getElementById('btn-jump-today'),
      btnGoToDate: document.getElementById('btn-go-to-date'),
      btnOpenCalendar: document.getElementById('btn-open-calendar'),

      views: {
        timeline: document.getElementById('view-timeline'),
        search: document.getElementById('view-search'),
        stats: document.getElementById('view-stats'),
        settings: document.getElementById('view-settings')
      },
      navItems: document.querySelectorAll('.nav-item'),

      // Timeline
      btnPrevDay: document.getElementById('btn-prev-day'),
      btnNextDay: document.getElementById('btn-next-day'),
      btnCenterDate: document.getElementById('btn-center-date'),
      labelPrevDay: document.getElementById('label-prev-day'),
      labelNextDay: document.getElementById('label-next-day'),
      labelRelativeDay: document.getElementById('label-relative-day'),
      labelSelectedDate: document.getElementById('label-selected-date'),
      timelineSwipeArea: document.getElementById('timeline-swipe-area'),
      timelineSubjectChips: document.getElementById('timeline-subject-chips'),
      statsSubjectChips: document.getElementById('stats-subject-chips'),
      studyLogCount: document.getElementById('study-log-count'),
      studyLogContainer: document.getElementById('study-log-container'),
      btnAddForDay: document.getElementById('btn-add-for-day'),
      revisionsDueCount: document.getElementById('revisions-due-count'),
      revisionsDueMeta: document.getElementById('revisions-due-meta'),
      revisionsDueContainer: document.getElementById('revisions-due-container'),
      btnStartReview: document.getElementById('btn-start-review'),
      examCountdown: document.getElementById('exam-countdown'),
      btnTimelineNudge: document.getElementById('btn-timeline-nudge'),

      sidebarItems: document.querySelectorAll('[data-sidebar-view]'),
      btnSidebarCalendar: document.getElementById('btn-sidebar-calendar'),
      btnSidebarProgression: document.getElementById('btn-sidebar-progression'),
      desktopHeroDate: document.getElementById('desktop-hero-date'),
      desktopHeroTitle: document.getElementById('desktop-hero-title'),
      desktopTimelineHero: document.getElementById('desktop-timeline-hero'),
      mobileTimelineHero: document.getElementById('mobile-timeline-hero'),
      btnDesktopSync: document.getElementById('btn-desktop-sync'),
      btnDesktopHeroAdd: document.getElementById('btn-desktop-hero-add'),
      desktopKpiGrid: document.getElementById('desktop-kpi-grid'),
      desktopSessionBanner: document.getElementById('desktop-session-banner'),
      btnDesktopPrevDay: document.getElementById('btn-desktop-prev-day'),
      btnDesktopPickDate: document.getElementById('btn-desktop-pick-date'),
      btnDesktopNextDay: document.getElementById('btn-desktop-next-day'),
      btnMobilePrevDay: document.getElementById('btn-mobile-prev-day'),
      btnMobilePickDate: document.getElementById('btn-mobile-pick-date'),
      btnMobileNextDay: document.getElementById('btn-mobile-next-day'),
      mobileHeroTitle: document.getElementById('mobile-hero-title'),
      btnMobileExamPill: document.getElementById('btn-mobile-exam-pill'),
      mobileKpiGrid: document.getElementById('mobile-kpi-grid'),
      mobileSessionBanner: document.getElementById('mobile-session-banner'),
      overdueSection: document.getElementById('overdue-section'),
      overdueCount: document.getElementById('overdue-count'),
      btnToggleOverdue: document.getElementById('btn-toggle-overdue'),
      overdueContainer: document.getElementById('overdue-container'),

      // FAB & Desktop Add
      btnFabAdd: document.getElementById('btn-fab-add'),
      btnDesktopAdd: document.getElementById('btn-desktop-add'),
      entrySchedulePreview: document.getElementById('entry-schedule-preview'),

      // Search
      searchQueryInput: document.getElementById('search-query-input'),
      btnClearSearchQuery: document.getElementById('btn-clear-search-query'),
      searchSubjectChips: document.getElementById('search-subject-chips'),
      searchDateInput: document.getElementById('search-date-input'),
      btnClearSearchDate: document.getElementById('btn-clear-search-date'),
      searchResultsCount: document.getElementById('search-results-count'),
      searchResultsContainer: document.getElementById('search-results-container'),
      btnSearchPinned: document.getElementById('btn-search-pinned'),

      // Stats
      statsContainer: document.getElementById('stats-container'),
      statsPeriodButtons: document.querySelectorAll('[data-stats-period]'),
      statsOverview: document.getElementById('stats-overview'),
      subjectStats: document.getElementById('subject-stats'),
      subjectStatsTitle: document.getElementById('subject-stats-title'),
      btnSubjectStatsBack: document.getElementById('btn-subject-stats-back'),
      subjectWorkload: document.getElementById('subject-workload'),
      btnStartSubjectReview: document.getElementById('btn-start-subject-review'),
      subjectReviewHint: document.getElementById('subject-review-hint'),
      subjectWeekRange: document.getElementById('subject-week-range'),
      subjectWeekMetrics: document.getElementById('subject-week-metrics'),
      subjectRecordsCount: document.getElementById('subject-records-count'),
      subjectRecordSearch: document.getElementById('subject-record-search'),
      subjectRecordStatus: document.getElementById('subject-record-status'),
      subjectRecordSort: document.getElementById('subject-record-sort'),
      subjectRecords: document.getElementById('subject-records'),
      btnSubjectRecordsMore: document.getElementById('btn-subject-records-more'),
      reviewTitle: document.getElementById('review-title'),

      // Settings
      settingsLayout: document.getElementById('settings-layout'),
      settingsButtons: document.querySelectorAll('[data-settings-page]'),
      btnAllSettings: document.getElementById('btn-all-settings'),
      settingsStudySummary: document.getElementById('settings-study-summary'),
      settingsRemindersSummary: document.getElementById('settings-reminders-summary'),
      settingsBackupSummary: document.getElementById('settings-backup-summary'),
      settingsVersionSummary: document.getElementById('settings-version-summary'),
      settingsExamsList: document.getElementById('settings-exams-list'),
      examDateForm: document.getElementById('exam-date-form'),
      inputExamName: document.getElementById('input-exam-name'),
      inputExamDate: document.getElementById('input-exam-date'),
      btnClearExamDate: document.getElementById('btn-clear-exam-date'),
      releaseHistory: document.getElementById('release-history'),
      intervalsForm: document.getElementById('intervals-form'),
      intervalsInputsGrid: document.getElementById('intervals-inputs-grid'),
      btnAddInterval: document.getElementById('btn-add-interval'),
      chkApplyExistingPending: document.getElementById('chk-apply-existing-pending'),
      btnResetIntervals: document.getElementById('btn-reset-intervals'),
      btnDiscardIntervalDraft: document.getElementById('btn-discard-interval-draft'),
      settingsSubjectsList: document.getElementById('settings-subjects-list'),
      inputNewSubject: document.getElementById('input-new-subject'),
      btnAddSubject: document.getElementById('btn-add-subject'),
      btnResetSubjects: document.getElementById('btn-reset-subjects'),
      notificationsForm: document.getElementById('notifications-form'),
      chkNotifEnabled: document.getElementById('chk-notif-enabled'),
      notifTimesList: document.getElementById('notif-times-list'),
      btnAddNotifTime: document.getElementById('btn-add-notif-time'),
      btnTestNotif: document.getElementById('btn-test-notif'),
      btnDiscardReminderDraft: document.getElementById('btn-discard-reminder-draft'),
      notifPermissionStatus: document.getElementById('notif-permission-status'),
      gdriveStatusBadge: document.getElementById('gdrive-status-badge'),
      gdriveAccountEmail: document.getElementById('gdrive-account-email'),
      gdriveStatusMeta: document.getElementById('gdrive-status-meta'),
      gdriveActivity: document.getElementById('gdrive-activity'),
      gdriveLastBackup: document.getElementById('gdrive-last-backup'),
      gdriveLastSync: document.getElementById('gdrive-last-sync'),
      gdriveDevices: document.getElementById('gdrive-devices'),
      gdriveDevicesNote: document.getElementById('gdrive-devices-note'),
      gdriveDeviceList: document.getElementById('gdrive-device-list'),
      lastJsonExport: document.getElementById('backup-last-json-export'),
      inputGDriveClientId: document.getElementById('input-gdrive-client-id'),
      btnSaveGDriveClientId: document.getElementById('btn-save-gdrive-client-id'),
      btnGDriveConnect: document.getElementById('btn-gdrive-connect'),
      btnGDriveSyncNow: document.getElementById('btn-gdrive-sync-now'),
      btnGDriveDisconnect: document.getElementById('btn-gdrive-disconnect'),
      btnExportData: document.getElementById('btn-export-data'),
      btnImportData: document.getElementById('btn-import-data'),
      inputImportData: document.getElementById('input-import-data'),
      btnRestoreRecovery: document.getElementById('btn-restore-recovery'),
      btnClearAllData: document.getElementById('btn-clear-all-data'),
      appVersionText: document.getElementById('app-version-text'),
      appBuildText: document.getElementById('app-build-text'),
      appUpdatedText: document.getElementById('app-updated-text'),
      appUpdateStatus: document.getElementById('app-update-status'),
      btnCheckUpdates: document.getElementById('btn-check-updates'),
      installAppStatus: document.getElementById('install-app-status'),
      btnInstallApp: document.getElementById('btn-install-app'),

      // Modals
      modalEntry: document.getElementById('modal-entry'),
      modalEntryTitle: document.getElementById('modal-entry-title'),
      entryForm: document.getElementById('entry-form'),
      entryIdInput: document.getElementById('entry-id-input'),
      entryDraftBanner: document.getElementById('entry-draft-banner'),
      entryDraftBannerText: document.getElementById('entry-draft-banner-text'),
      btnResumeDraft: document.getElementById('btn-resume-draft'),
      btnDiscardDraft: document.getElementById('btn-discard-draft'),
      entrySubjectPicker: document.getElementById('entry-subject-picker'),
      entryTopicInput: document.getElementById('entry-topic-input'),
      topicSuggestionsList: document.getElementById('topic-suggestions-list'),
      entryQuestionsInput: document.getElementById('entry-questions-input'),
      entryDateInput: document.getElementById('entry-date-input'),
      entryDateFormattedHint: document.getElementById('entry-date-formatted-hint'),
      entrySchedulePills: document.getElementById('entry-schedule-pills'),
      entryFormError: document.getElementById('entry-form-error'),
      btnSaveEntry: document.getElementById('btn-save-entry'),

      modalDetail: document.getElementById('modal-detail'),
      detailSubjectBadge: document.getElementById('detail-subject-badge'),
      detailTopicTitle: document.getElementById('detail-topic-title'),
      detailModalBody: document.getElementById('detail-modal-body'),
      btnDetailDelete: document.getElementById('btn-detail-delete'),
      btnDetailEdit: document.getElementById('btn-detail-edit'),
      btnDetailPin: document.getElementById('btn-detail-pin'),

      modalReview: document.getElementById('modal-review'),
      reviewContent: document.getElementById('review-content'),
      btnReviewSkip: document.getElementById('btn-review-skip'),
      btnReviewComplete: document.getElementById('btn-review-complete'),

      modalProgression: document.getElementById('modal-progression'),
      progressionModalBody: document.getElementById('progression-modal-body'),

      modalCalendar: document.getElementById('modal-calendar'),
      calendarMonthTitle: document.getElementById('calendar-month-title'),
      btnCalPrevMonth: document.getElementById('btn-cal-prev-month'),
      btnCalNextMonth: document.getElementById('btn-cal-next-month'),
      btnCalToday: document.getElementById('btn-cal-today'),
      calendarGrid: document.getElementById('calendar-grid'),

      modalGotoDate: document.getElementById('modal-goto-date'),
      gotoDateForm: document.getElementById('goto-date-form'),
      gotoDaySelect: document.getElementById('goto-day-select'),
      gotoMonthSelect: document.getElementById('goto-month-select'),
      gotoYearSelect: document.getElementById('goto-year-select'),
      btnGotoToday: document.getElementById('btn-goto-today'),

      modalConfirm: document.getElementById('modal-confirm'),
      confirmTitle: document.getElementById('confirm-title'),
      confirmMessage: document.getElementById('confirm-message'),
      btnConfirmOk: document.getElementById('btn-confirm-ok'),

      toast: document.getElementById('toast')
    };

    var toastTimer = null;
    var backStack = [];
    var retiringBackEntry = false;
    var modalTriggers = new Map();
    var appShell = document.querySelector('.app-shell');

    function showToast(message, variant) {
      els.toast.textContent = message;
      els.toast.classList.remove('hidden', 'toast-xp', 'toast-celebrate');
      if (variant === 'xp') els.toast.classList.add('toast-xp');
      else if (variant === 'celebrate') els.toast.classList.add('toast-celebrate');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        els.toast.classList.add('hidden');
      }, variant === 'celebrate' ? 3600 : 2600);
    }

    function notifyProgressionDelta(prevGami, nextGami, baseMessage) {
      if (!prevGami || !nextGami) {
        if (baseMessage) showToast(baseMessage);
        return;
      }
      var xpDelta = nextGami.totalXP - prevGami.totalXP;
      var leveledUp = nextGami.level > prevGami.level;
      var prevUnlocked = new Set(
        (prevGami.achievements || []).filter(function (a) { return a.unlocked; }).map(function (a) { return a.id; })
      );
      var newlyUnlocked = (nextGami.achievements || []).filter(function (a) {
        return a.unlocked && !prevUnlocked.has(a.id);
      });
      var streakExtended = nextGami.currentStreak > prevGami.currentStreak && nextGami.currentStreak >= 2;

      if (leveledUp) {
        var extra = newlyUnlocked.length ? ' · ' + newlyUnlocked[0].title : '';
        showToast('Level Up! Lv ' + nextGami.level + ' · ' + nextGami.rank + extra + (xpDelta > 0 ? ' (+' + xpDelta + ' XP)' : ''), 'celebrate');
        return;
      }
      if (newlyUnlocked.length > 0) {
        var more = newlyUnlocked.length > 1 ? ' (+' + (newlyUnlocked.length - 1) + ' more)' : '';
        showToast('Achievement: ' + newlyUnlocked[0].title + more + (xpDelta > 0 ? ' · +' + xpDelta + ' XP' : ''), 'celebrate');
        return;
      }
      if (streakExtended && xpDelta > 0) {
        showToast((baseMessage ? baseMessage + ' · ' : '') + '+' + xpDelta + ' XP · ' + nextGami.currentStreak + 'd streak!', 'xp');
        return;
      }
      if (xpDelta > 0) {
        showToast((baseMessage ? baseMessage + ' · ' : '') + '+' + xpDelta + ' XP', 'xp');
        return;
      }
      if (baseMessage) showToast(baseMessage);
    }

    function getFocusableElements(container) {
      return Array.prototype.slice.call(
        container.querySelectorAll(
          'button:not([disabled]):not(.hidden), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(function (el) {
        return el.offsetParent !== null;
      });
    }

    function syncUpdateSnackbarVisibility() {
      var bar = document.getElementById('update-snackbar');
      if (!bar) return;
      if (isAnyModalOpen()) {
        bar.classList.add('hidden');
      } else if (bar.dataset.updatePending === '1') {
        bar.classList.remove('hidden');
      }
    }

    function syncBackEntry() {
      var guarded = window.history.state && window.history.state.sscBack;
      if (isAnyModalOpen() || backStack.length) {
        if (!guarded) window.history.pushState({ sscBack: true }, '');
      } else if (guarded && !retiringBackEntry) {
        retiringBackEntry = true;
        window.history.back();
      }
    }

    function updateModalAccess() {
      var open = getOpenModals();
      appShell.inert = open.length > 0;
      document.body.classList.toggle('dialog-open', open.length > 0);
      open.forEach(function (modal, index) {
        modal.inert = index !== open.length - 1;
      });
      syncUpdateSnackbarVisibility();
      sizeEntryEditor();
      syncBackEntry();
    }

    function sizeEntryEditor() {
      var viewport = window.visualViewport;
      var sheet = els.modalEntry;
      if (!viewport || viewport.scale !== 1 || sheet.classList.contains('hidden')) {
        sheet.style.removeProperty('--editor-height');
        sheet.style.removeProperty('--editor-top');
        return;
      }
      sheet.style.setProperty('--editor-height', Math.floor(viewport.height) + 'px');
      sheet.style.setProperty('--editor-top', Math.round(viewport.offsetTop) + 'px');
      var control = document.activeElement;
      if (sheet.contains(control) && control.matches('input, select, textarea')) {
        var bounds = control.getBoundingClientRect();
        var body = els.entryForm.getBoundingClientRect();
        if (bounds.top < body.top || bounds.bottom > body.bottom) control.scrollIntoView({ block: 'nearest' });
      }
    }

    function openModal(modalEl) {
      modalTriggers.set(modalEl, document.activeElement);
      if (!isAnyModalOpen()) {
        state.lastFocusedElement = document.activeElement;
      }
      modalEl.inert = false;
      modalEl.classList.remove('hidden');
      updateModalAccess();
      setTimeout(function () {
        if (modalEl.inert || modalEl.classList.contains('hidden')) return;
        var focusables = getFocusableElements(modalEl);
        if (focusables.length > 0) {
          focusables[0].focus();
        }
      }, 10);
    }

    function closeModal(modalEl) {
      if (modalEl.classList.contains('hidden')) return;
      var trigger = modalTriggers.get(modalEl);
      modalTriggers.delete(modalEl);
      modalEl.classList.add('hidden');
      updateModalAccess();
      var open = getOpenModals();
      if (!open.length) restoreModalFocus();
      else {
        var top = open[open.length - 1];
        var next = top.contains(trigger) && trigger.isConnected ? trigger : getFocusableElements(top)[0];
        if (next) next.focus({ preventScroll: true });
      }
    }

    function restoreModalFocus() {
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
        var toFocus = state.lastFocusedElement;
        state.lastFocusedElement = null;
        if (toFocus === els.btnStartReview && toFocus.offsetParent === null) toFocus = els.btnNextDay;
        if (state.activeView === 'stats' && state.statsSubject !== null) {
          if (toFocus === els.btnStartSubjectReview && (toFocus.disabled || toFocus.offsetParent === null)) {
            toFocus = els.subjectStatsTitle;
          } else if (!toFocus.isConnected && toFocus.dataset.openDetail) {
            toFocus = findSubjectRecord(toFocus.dataset.openDetail) || els.subjectStatsTitle;
          }
        }
        if (state.activeView === 'stats' && state.statsSubject === null &&
          (toFocus === els.btnStartSubjectReview || !toFocus.isConnected)) {
          toFocus = els.statsPeriodButtons[state.statsPeriod === 'week' ? 1 : 0];
        }
        if (!toFocus.isConnected && state.activeView === 'search') toFocus = els.btnSearchPinned;
        toFocus.focus();
      }
    }

    function getOpenModals() {
      return [
        els.modalEntry,
        els.modalDetail,
        els.modalReview,
        els.modalProgression,
        els.modalCalendar,
        els.modalGotoDate,
        els.modalConfirm
      ].filter(function (m) {
        return !m.classList.contains('hidden');
      });
    }

    function isAnyModalOpen() {
      return getOpenModals().length > 0;
    }

    // ---------------- View Switching ----------------
    function rememberRoute(trigger) {
      var focused = trigger || document.activeElement;
      backStack.push({
        view: state.activeView,
        settingsOpen: els.settingsLayout.hasAttribute('data-open'),
        settingsPage: state.settingsPage,
        selectedDate: state.selectedDate,
        overdueExpanded: state.overdueExpanded,
        overdueLimit: state.overdueLimit,
        searchQuery: state.searchQuery,
        searchSubject: state.searchSubject,
        searchDateISO: state.searchDateISO,
        searchPinned: state.searchPinned,
        searchLimit: state.searchLimit,
        statsPeriod: state.statsPeriod,
        subject: state.statsSubject,
        subjectFocus: focused && focused.dataset.statsSubject,
        recordFocus: focused && focused.dataset.openDetail,
        subjectQuery: els.subjectRecordSearch.value,
        subjectStatus: els.subjectRecordStatus.value,
        subjectSort: els.subjectRecordSort.value,
        subjectLimit: state.subjectRecordsLimit,
        scrollY: window.scrollY
      });
      syncBackEntry();
    }

    function restoreRoute(route) {
      state.selectedDate = route.selectedDate;
      state.overdueExpanded = route.overdueExpanded;
      state.overdueLimit = route.overdueLimit;
      state.searchQuery = route.searchQuery;
      state.searchSubject = route.searchSubject;
      state.searchDateISO = route.searchDateISO;
      state.searchPinned = route.searchPinned;
      state.searchLimit = route.searchLimit;
      els.searchQueryInput.value = route.searchQuery;
      els.searchDateInput.value = route.searchDateISO;
      syncDateDisplay(els.searchDateInput);
      state.statsPeriod = route.statsPeriod;
      syncStatsPeriodButtons();
      state.statsSubject = route.subject;
      state.subjectRecordsLimit = route.subjectLimit;
      state.settingsPage = route.settingsPage;
      els.subjectRecordSearch.value = route.subjectQuery;
      els.subjectRecordStatus.value = route.subjectStatus;
      els.subjectRecordSort.value = route.subjectSort;
      switchView(route.view, false);
      els.settingsLayout.toggleAttribute('data-open', route.settingsOpen);
      var focus = Array.from(els.navItems).find(function (button) { return button.dataset.view === route.view; });
      if (route.view === 'stats') {
        focus = route.subject === null
          ? findSubjectCard(route.subjectFocus) || focus
          : findSubjectRecord(route.recordFocus) || els.subjectStatsTitle;
      } else if (route.view === 'settings') {
        focus = route.settingsOpen ? document.getElementById('settings-' + route.settingsPage + '-title')
          : els.settingsLayout.querySelector('[aria-current="true"]');
      }
      if (focus) focus.focus({ preventScroll: true });
      window.scrollTo(0, route.scrollY);
    }

    function goBackInApp() {
      var open = getOpenModals();
      if (open.length) closeModal(open[open.length - 1]);
      else if (backStack.length) restoreRoute(backStack.pop());
      syncBackEntry();
    }

    function switchView(viewName, track) {
      if (track !== false && viewName !== state.activeView) rememberRoute();
      state.activeView = viewName;
      appShell.dataset.view = viewName;
      if (viewName === 'settings') els.settingsLayout.removeAttribute('data-open');
      Object.keys(els.views).forEach(function (key) {
        els.views[key].classList.toggle('active', key === viewName);
      });
      els.navItems.forEach(function (btn) {
        var isActive = btn.dataset.view === viewName;
        btn.classList.toggle('active', isActive);
        if (isActive) {
          btn.setAttribute('aria-current', 'page');
        } else {
          btn.removeAttribute('aria-current');
        }
      });
      if (els.sidebarItems) {
        els.sidebarItems.forEach(function (btn) {
          var isActive = btn.dataset.sidebarView === viewName;
          btn.classList.toggle('active', isActive);
          if (isActive) {
            btn.setAttribute('aria-current', 'page');
          } else {
            btn.removeAttribute('aria-current');
          }
        });
      }

      var subtitles = {
        timeline: 'Daily Timeline',
        search: 'Search Topics',
        stats: 'Preparation Stats',
        settings: 'Settings'
      };
      els.headerSubtitle.textContent = subtitles[viewName] || 'Daily Timeline';
      var isTimeline = viewName === 'timeline';
      els.btnGoToDate.classList.toggle('hidden', !isTimeline);
      els.btnOpenCalendar.classList.toggle('hidden', !isTimeline);
      if (!isTimeline) {
        els.btnJumpToday.classList.add('hidden');
      }
      els.btnFabAdd.classList.toggle('hidden', viewName !== 'timeline');
      if (els.btnDesktopAdd) {
        els.btnDesktopAdd.classList.toggle('hidden', viewName === 'settings');
      }

      renderActiveView();
      if (typeof window.scrollTo === 'function') {
        window.scrollTo(0, 0);
      }
    }

    function renderActiveView() {
      renderSidebarProgression();
      if (state.activeView === 'timeline') renderTimeline();
      else if (state.activeView === 'search') renderSearch();
      else if (state.activeView === 'stats') renderStats();
      else if (state.activeView === 'settings') renderSettings();

      if (!els.modalDetail.classList.contains('hidden') && state.detailEntryId) {
        renderDetailModal(state.detailEntryId);
      }
      if (!els.modalReview.classList.contains('hidden')) renderFocusReview();
      if (els.modalProgression && !els.modalProgression.classList.contains('hidden')) renderProgressionModal();
    }

    // ---------------- Timeline View ----------------
    function setSelectedDate(newISO, slideDirection) {
      if (!DateUtils.parseISO(newISO)) return;
      state.selectedDate = newISO;
      var parsed = DateUtils.parseISO(newISO);
      if (parsed) {
        state.calendarYear = parsed.year;
        state.calendarMonth = parsed.month;
      }

      if (slideDirection) {
        els.timelineSwipeArea.classList.remove('slide-left', 'slide-right');
        void els.timelineSwipeArea.offsetWidth;
        els.timelineSwipeArea.classList.add(slideDirection === 'left' ? 'slide-left' : 'slide-right');
      }

      if (state.activeView !== 'timeline') {
        switchView('timeline');
      } else {
        renderTimeline();
      }
    }

    function shiftSelectedDate(deltaDays) {
      var next = DateUtils.addDaysISO(state.selectedDate, deltaDays);
      setSelectedDate(next, deltaDays > 0 ? 'left' : 'right');
    }

    function getExamDatesList() {
      var prefs = store.getStudyPreferences();
      if (Array.isArray(prefs.examDates) && prefs.examDates.length > 0) {
        return prefs.examDates;
      }
      if (prefs.examDate) {
        return [{ id: 'exam_' + prefs.examDate, name: 'Exam', date: prefs.examDate }];
      }
      return [];
    }

    function getUpcomingExamSummary(todayISO) {
      var list = getExamDatesList();
      var upcoming = list.filter(function (item) {
        return DateUtils.compareISO(item.date, todayISO) >= 0;
      });
      var next = upcoming[0] || null;
      return {
        next: next,
        upcomingCount: upcoming.length,
        daysToNext: next ? DateUtils.diffDaysISO(todayISO, next.date) : -1
      };
    }

    function renderExamCountdown(todayISO) {
      var info = getUpcomingExamSummary(todayISO);
      var daysToExam = info.daysToNext;
      els.examCountdown.classList.toggle('hidden', daysToExam < 0);
      if (daysToExam >= 0 && info.next) {
        var label = info.next.name && info.next.name !== 'Exam' ? info.next.name : 'your exam';
        var extra = info.upcomingCount > 1 ? ' (+' + (info.upcomingCount - 1) + ' more)' : '';
        els.examCountdown.textContent = (daysToExam === 0
          ? 'Exam day is today: ' + label
          : (daysToExam === 1 ? '1 day' : daysToExam + ' days') + ' until ' + label) + extra;
      }
    }

    var countdownTimer;
    function refreshCountdownAtMidnight() {
      window.clearTimeout(countdownTimer);
      renderExamCountdown(DateUtils.getTodayISO());
      if (state.activeView === 'stats') renderStats();
      var midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      countdownTimer = window.setTimeout(refreshCountdownAtMidnight, Math.max(100, midnight.getTime() - Date.now()));
    }

    function renderSubjectFilterChips(containerEl, activeValue) {
      if (!containerEl) return activeValue;
      var userSubjects = store.getSubjects();
      var current = activeValue;
      if (current !== '__ALL__' && userSubjects.indexOf(current) === -1) {
        current = '__ALL__';
      }
      var allActive = current === '__ALL__';
      var html = '<button type="button" class="chip' + (allActive ? ' active' : '') +
        '" data-subject="__ALL__" aria-pressed="' + (allActive ? 'true' : 'false') + '">All</button>';
      html += userSubjects
        .map(function (subj) {
          var active = subj === current;
          return '<button type="button" class="chip' + (active ? ' active' : '') + '" data-subject="' +
            escapeHtml(subj) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            escapeHtml(subj) + '</button>';
        })
        .join('');
      containerEl.innerHTML = html;
      return current;
    }

    function renderTimelineNudge(todayISO) {
      if (!els.btnTimelineNudge) return;
      if (state.selectedDate !== todayISO) {
        els.btnTimelineNudge.classList.add('hidden');
        return;
      }
      var gami = store.getGamificationStats(todayISO);
      var xpLeft = gami.nextLevelXP - gami.levelXP;
      var streakText = gami.currentStreak > 0 ? gami.currentStreak + 'd' : '0d';
      els.btnTimelineNudge.innerHTML =
        '<span class="mobile-level-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4z" />' +
        '<path d="m9 12 2 2 4-4" /></svg></span>' +
        '<span class="mobile-level-body">' +
        '<span class="mobile-level-top">' +
        '<span class="mobile-level-title">Lv ' + gami.level + ' &middot; ' + escapeHtml(gami.rank) + '</span>' +
        '<span class="mobile-level-next">' + xpLeft + ' XP to Level ' + (gami.level + 1) + '</span>' +
        '</span>' +
        '<span class="progress-track mobile-level-track" aria-hidden="true">' +
        '<span class="progress-fill" style="width:' + gami.progressPct + '%"></span></span>' +
        '</span>' +
        '<span class="mobile-streak-pill">' + escapeHtml(streakText) + ' &#128293;</span>';
      els.btnTimelineNudge.classList.remove('hidden');
    }

    function formatDesktopHeroDate(iso) {
      var d = DateUtils.parseISO(iso);
      if (!d) return DateUtils.formatDisplayDate(iso);
      var dt = new Date(d.year, d.month - 1, d.day);
      return dt.toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }

    function renderSidebarProgression() {
      if (!els.btnSidebarProgression) return;
      var gami = store.getGamificationStats(DateUtils.getTodayISO());
      var streakText = gami.currentStreak > 0
        ? gami.currentStreak + '-day streak'
        : 'Start your streak';
      els.btnSidebarProgression.innerHTML =
        '<span class="sidebar-level-kicker">LEVEL ' + gami.level + '</span>' +
        '<span class="sidebar-level-rank">' + escapeHtml(gami.rank) + '</span>' +
        '<span class="progress-track sidebar-level-track" aria-hidden="true">' +
        '<span class="progress-fill" style="width:' + gami.progressPct + '%"></span></span>' +
        '<span class="sidebar-level-meta">' + escapeHtml(streakText) + '</span>';
    }

    function renderDesktopTimelineSummary(todayISO) {
      if (!els.desktopKpiGrid || !els.desktopSessionBanner) return;
      var isToday = state.selectedDate === todayISO;
      if (els.desktopHeroDate) {
        els.desktopHeroDate.textContent = formatDesktopHeroDate(state.selectedDate);
      }
      if (els.desktopHeroTitle) {
        els.desktopHeroTitle.textContent = isToday
          ? 'Today\u2019s plan'
          : DateUtils.formatDisplayDate(state.selectedDate);
      }
      if (els.btnDesktopPickDate) {
        els.btnDesktopPickDate.textContent = isToday
          ? 'Today'
          : DateUtils.formatShortDate(state.selectedDate, false);
      }

      var allRevs = store.getRevisionsDueForDate(state.selectedDate);
      var filteredRevs = state.timelineSubject === '__ALL__'
        ? allRevs
        : allRevs.filter(function (it) { return it.entry.subject === state.timelineSubject; });
      var pendingRevs = filteredRevs.filter(function (it) { return !it.revision.completed; });
      var completedRevsCount = filteredRevs.length - pendingRevs.length;
      var totalRevsCount = filteredRevs.length;

      var sessionXP = pendingRevs.reduce(function (sum, it) {
        return sum + 10 + Math.min(it.revisionIndex || 0, 6) * 2;
      }, 0);
      var earnedRevsXP = filteredRevs.reduce(function (sum, it) {
        return it.revision.completed ? sum + 10 + Math.min(it.revisionIndex || 0, 6) * 2 : sum;
      }, 0);
      var sessionPct = totalRevsCount > 0 ? Math.round((completedRevsCount / totalRevsCount) * 100) : 0;

      var studyLog = store.getStudyLogForDate(state.selectedDate);
      var studiedCount = state.timelineSubject === '__ALL__'
        ? (studyLog.totalEntries || 0)
        : (studyLog.groups || [])
            .filter(function (g) { return g.subject === state.timelineSubject; })
            .reduce(function (sum, g) { return sum + (g.entries ? g.entries.length : 0); }, 0);

      var overdueAll = isToday ? store.getOverdueRevisions(todayISO) : [];
      var overdueFiltered = state.timelineSubject === '__ALL__'
        ? overdueAll
        : overdueAll.filter(function (it) { return it.entry.subject === state.timelineSubject; });

      var examInfo = getUpcomingExamSummary(todayISO);
      renderMobileTimelineSummary(todayISO, isToday, pendingRevs.length, completedRevsCount, totalRevsCount, sessionXP, earnedRevsXP, overdueFiltered.length, examInfo);
      var daysToExam = examInfo.daysToNext;
      var examVal = daysToExam < 0 ? 'Not set' : (daysToExam === 0 ? 'Today!' : daysToExam + (daysToExam === 1 ? ' day' : ' days'));
      var examSub = 'Set exam date';
      if (examInfo.next) {
        var nextName = examInfo.next.name && examInfo.next.name !== 'Exam' ? examInfo.next.name : 'Upcoming exam';
        examSub = nextName + ' · ' + DateUtils.formatShortDate(examInfo.next.date, false) +
          (examInfo.upcomingCount > 1 ? ' (+' + (examInfo.upcomingCount - 1) + ')' : '');
      }

      els.desktopKpiGrid.innerHTML =
        '<div class="desktop-kpi-card">' +
        '<div class="desktop-kpi-label">' + (isToday ? 'Due today' : 'Due on day') + '</div>' +
        '<div class="desktop-kpi-value">' + pendingRevs.length + '</div>' +
        '<div class="desktop-kpi-sub">' + completedRevsCount + ' completed</div>' +
        '</div>' +
        '<button type="button" class="desktop-kpi-card desktop-kpi-btn" data-kpi-action="exam">' +
        '<span class="desktop-kpi-label">Exam countdown</span>' +
        '<span class="desktop-kpi-value desktop-kpi-accent">' + escapeHtml(examVal) + '</span>' +
        '<span class="desktop-kpi-sub">' + escapeHtml(examSub) + '</span>' +
        '</button>' +
        '<div class="desktop-kpi-card">' +
        '<div class="desktop-kpi-label">' + (isToday ? 'Studied today' : 'Studied') + '</div>' +
        '<div class="desktop-kpi-value">' + studiedCount + '</div>' +
        '<div class="desktop-kpi-sub">' + (studiedCount === 1 ? 'Topic logged' : 'Topics logged') + '</div>' +
        '</div>' +
        '<button type="button" class="desktop-kpi-card desktop-kpi-btn" data-kpi-action="overdue">' +
        '<span class="desktop-kpi-label">Overdue</span>' +
        '<span class="desktop-kpi-value' + (overdueFiltered.length > 0 ? ' desktop-kpi-warn' : '') + '">' + overdueFiltered.length + '</span>' +
        '<span class="desktop-kpi-sub">' + (overdueFiltered.length > 0 ? 'Needs attention' : 'All caught up') + '</span>' +
        '</button>';

      if (pendingRevs.length > 0) {
        els.desktopSessionBanner.innerHTML =
          '<div class="desktop-session-left">' +
          '<div class="desktop-session-title">Your daily revision session</div>' +
          '<div class="desktop-session-sub">' + pendingRevs.length + ' revision' + (pendingRevs.length === 1 ? '' : 's') +
          ' remaining &middot; Earn up to ' + sessionXP + ' XP</div>' +
          '<div class="progress-track desktop-session-track" aria-hidden="true">' +
          '<span class="progress-fill" style="width:' + sessionPct + '%"></span></div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="btn-desktop-start-review">Start review &rarr;</button>';
      } else if (totalRevsCount > 0) {
        els.desktopSessionBanner.innerHTML =
          '<div class="desktop-session-left">' +
          '<div class="desktop-session-title">Daily revision session complete</div>' +
          '<div class="desktop-session-sub">All ' + totalRevsCount + ' revision' + (totalRevsCount === 1 ? '' : 's') + ' completed!</div>' +
          '<div class="progress-track desktop-session-track" aria-hidden="true">' +
          '<span class="progress-fill" style="width:100%"></span></div>' +
          '</div>' +
          '<span class="mastered-pill">&#10003; All done</span>';
      } else {
        els.desktopSessionBanner.innerHTML =
          '<div class="desktop-session-left">' +
          '<div class="desktop-session-title">No revisions scheduled</div>' +
          '<div class="desktop-session-sub">Log a new study topic to build your spaced revision queue.</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="btn-desktop-banner-add">+ Log study</button>';
      }
    }

    function renderMobileTimelineSummary(todayISO, isToday, pendingCount, completedCount, totalCount, sessionXP, earnedXP, overdueCount, examInfo) {
      if (!els.mobileKpiGrid || !els.mobileSessionBanner) return;
      var parsed = DateUtils.parseISO(state.selectedDate);
      if (els.btnMobilePickDate && parsed) {
        var dt = new Date(parsed.year, parsed.month - 1, parsed.day);
        els.btnMobilePickDate.textContent = dt.toLocaleDateString(undefined, {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
      }
      if (els.mobileHeroTitle) {
        els.mobileHeroTitle.textContent = isToday
          ? 'Today\u2019s Plan'
          : DateUtils.formatDisplayDate(state.selectedDate);
      }
      if (els.btnMobileExamPill) {
        if (examInfo && examInfo.daysToNext >= 0 && examInfo.next) {
          var label = examInfo.next.name && examInfo.next.name !== 'Exam' ? examInfo.next.name : 'your exam';
          var text = examInfo.daysToNext === 0
            ? 'Exam day is today: ' + label
            : (examInfo.daysToNext === 1 ? '1 day' : examInfo.daysToNext + ' days') + ' until ' + label;
          els.btnMobileExamPill.innerHTML = '&#128197; ' + escapeHtml(text) + ' <span aria-hidden="true">&rsaquo;</span>';
          els.btnMobileExamPill.classList.remove('hidden');
        } else {
          els.btnMobileExamPill.classList.add('hidden');
        }
      }

      var gainXP = pendingCount > 0 ? sessionXP : earnedXP;
      var gainLabel = pendingCount > 0 ? 'Potential XP' : 'Earned today';
      els.mobileKpiGrid.innerHTML =
        '<div class="mobile-kpi-card">' +
        '<span class="mobile-kpi-icon kpi-blue" aria-hidden="true">&#9678;</span>' +
        '<span class="mobile-kpi-val">' + pendingCount + '</span>' +
        '<span class="mobile-kpi-lbl">' + (isToday ? 'Due today' : 'Due') + '</span>' +
        '</div>' +
        '<div class="mobile-kpi-card">' +
        '<span class="mobile-kpi-icon kpi-green" aria-hidden="true">&#10003;</span>' +
        '<span class="mobile-kpi-val">' + completedCount + '</span>' +
        '<span class="mobile-kpi-lbl">Completed</span>' +
        '</div>' +
        '<button type="button" class="mobile-kpi-card mobile-kpi-btn" data-mobile-kpi="overdue">' +
        '<span class="mobile-kpi-icon kpi-purple" aria-hidden="true">&#9776;</span>' +
        '<span class="mobile-kpi-val">' + overdueCount + '</span>' +
        '<span class="mobile-kpi-lbl">Overdue</span>' +
        '</button>' +
        '<div class="mobile-kpi-card">' +
        '<span class="mobile-kpi-icon kpi-amber" aria-hidden="true">&#9889;</span>' +
        '<span class="mobile-kpi-val">' + gainXP + ' XP</span>' +
        '<span class="mobile-kpi-lbl">' + gainLabel + '</span>' +
        '</div>';

      if (pendingCount > 0) {
        var minMins = Math.max(5, Math.round(pendingCount * 1.5));
        var maxMins = Math.max(minMins + 5, Math.round(pendingCount * 2));
        els.mobileSessionBanner.innerHTML =
          '<div class="mobile-session-left">' +
          '<span class="mobile-session-play" aria-hidden="true">&#9654;</span>' +
          '<div>' +
          '<div class="mobile-session-title">' + (isToday ? 'Start today\u2019s revision' : 'Start revision') + '</div>' +
          '<div class="mobile-session-sub">' + pendingCount + ' revision' + (pendingCount === 1 ? '' : 's') +
          ' &middot; &approx; ' + minMins + '&ndash;' + maxMins + ' min</div>' +
          '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-mobile-start-review">Start Review &rarr;</button>';
      } else if (totalCount > 0) {
        els.mobileSessionBanner.innerHTML =
          '<div class="mobile-session-left">' +
          '<span class="mobile-session-play is-done" aria-hidden="true">&#10003;</span>' +
          '<div>' +
          '<div class="mobile-session-title">All caught up!</div>' +
          '<div class="mobile-session-sub">' + totalCount + ' of ' + totalCount + ' revisions done</div>' +
          '</div>' +
          '</div>' +
          '<span class="mastered-pill">&#10003; Done</span>';
      } else {
        els.mobileSessionBanner.innerHTML =
          '<div class="mobile-session-left">' +
          '<span class="mobile-session-play" aria-hidden="true">+</span>' +
          '<div>' +
          '<div class="mobile-session-title">No revisions due</div>' +
          '<div class="mobile-session-sub">Log a topic to schedule spaced revisions</div>' +
          '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-mobile-banner-add">+ Add Study</button>';
      }
    }

    function getTimeOfDaySky(date) {
      var hour = (date || new Date()).getHours();
      if (hour >= 5 && hour < 12) return 'morning';
      if (hour >= 12 && hour < 17) return 'noon';
      if (hour >= 17 && hour < 20) return 'evening';
      return 'night';
    }

    function updateHeroSkyTheme() {
      var sky = getTimeOfDaySky(new Date());
      if (els.desktopTimelineHero) els.desktopTimelineHero.setAttribute('data-sky', sky);
      if (els.mobileTimelineHero) els.mobileTimelineHero.setAttribute('data-sky', sky);
    }

    function renderTimeline() {
      updateHeroSkyTheme();
      var todayISO = DateUtils.getTodayISO();
      renderExamCountdown(todayISO);
      renderTimelineNudge(todayISO);
      state.timelineSubject = renderSubjectFilterChips(els.timelineSubjectChips, state.timelineSubject);
      renderDesktopTimelineSummary(todayISO);
      var prevISO = DateUtils.addDaysISO(state.selectedDate, -1);
      var nextISO = DateUtils.addDaysISO(state.selectedDate, 1);

      var prevLabel = DateUtils.formatShortDate(prevISO, false);
      var nextLabel = DateUtils.formatShortDate(nextISO, false);
      els.labelPrevDay.textContent = prevLabel;
      els.labelNextDay.textContent = nextLabel;
      els.btnPrevDay.setAttribute('aria-label', prevLabel + ', previous day');
      els.btnNextDay.setAttribute('aria-label', nextLabel + ', next day');
      els.labelSelectedDate.textContent = DateUtils.formatDisplayDate(state.selectedDate);
      els.labelRelativeDay.textContent = DateUtils.getRelativeDayLabel(state.selectedDate, todayISO);
      els.btnJumpToday.classList.toggle('hidden', state.selectedDate === todayISO);

      renderOverdueSection(todayISO);
      renderStudyLogSection();
      renderRevisionsDueSection();
    }

    function renderOverdueSection(todayISO) {
      if (!els.overdueSection || !els.overdueContainer) return;
      if (state.selectedDate !== todayISO) {
        els.overdueSection.classList.add('hidden');
        els.overdueContainer.innerHTML = '';
        return;
      }
      var overdue = store.getOverdueRevisions(todayISO);
      if (state.timelineSubject !== '__ALL__') {
        overdue = overdue.filter(function (it) { return it.entry.subject === state.timelineSubject; });
      }
      if (overdue.length === 0) {
        els.overdueSection.classList.add('hidden');
        els.overdueContainer.innerHTML = '';
        return;
      }
      var visible = overdue.slice(0, state.overdueLimit);
      els.overdueSection.classList.remove('hidden');
      els.overdueCount.textContent = state.overdueExpanded && overdue.length > visible.length
        ? visible.length + ' of ' + overdue.length + ' overdue'
        : overdue.length + ' overdue';
      els.btnToggleOverdue.textContent = state.overdueExpanded ? 'Hide' : 'Show';
      els.btnToggleOverdue.setAttribute('aria-expanded', state.overdueExpanded ? 'true' : 'false');
      els.overdueContainer.classList.toggle('hidden', !state.overdueExpanded);

      if (!state.overdueExpanded) {
        els.overdueContainer.innerHTML = '';
        return;
      }

      var html = '<div class="revision-list">';
      visible.forEach(function (item) {
        var entry = item.entry;
        var rev = item.revision;
        html += '<article class="revision-card">';
        html += '<div class="revision-card-top">';
        html += '<div class="revision-card-info">';
        html += '<div class="revision-badges">';
        html += '<span class="rev-stage-badge">' + escapeHtml(rev.label) + '</span>';
        html += renderSubjectBadge(entry.subject);
        html += '</div>';
        html += '<button type="button" class="revision-title-btn" data-open-detail="' + escapeHtml(entry.id) + '">' +
          escapeHtml(rev.label + ' - ' + entry.topic) + '</button>';
        html += '<div class="revision-subtext">Was due: ' +
          escapeHtml(DateUtils.formatDDMMYYYY(rev.dueDate)) + ' &middot; ' +
          entry.questions + ' Questions</div>';
        html += '</div>';
        html += '</div>';
        html += '<div class="revision-card-actions">';
        html += '<button type="button" class="text-btn" data-jump-date="' + escapeHtml(rev.dueDate) + '">Go to date</button>';
        html += '<button type="button" class="btn-complete" data-toggle-rev="' +
          escapeHtml(entry.id) + '" data-rev-index="' + item.revisionIndex + '">&#10003; Mark Completed</button>';
        html += '</div>';
        html += '</article>';
      });
      html += '</div>';
      if (overdue.length > visible.length) {
        var remaining = overdue.length - visible.length;
        html += '<div class="search-load-more-wrap">' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btn-overdue-load-more">Show More (' +
          remaining + ' remaining)</button></div>';
      }
      els.overdueContainer.innerHTML = html;
    }

    function renderStudyLogSection() {
      var log = store.getStudyLogForDate(state.selectedDate);
      var groups = log.groups;
      var totalEntries = log.totalEntries;
      var totalQuestions = log.totalQuestions;
      if (state.timelineSubject !== '__ALL__') {
        groups = groups.filter(function (g) { return g.subject === state.timelineSubject; });
        totalEntries = groups.reduce(function (s, g) { return s + g.entries.length; }, 0);
        totalQuestions = groups.reduce(function (s, g) {
          return s + g.entries.reduce(function (qSum, e) { return qSum + (e.questions || 0); }, 0);
        }, 0);
      }

      els.studyLogCount.textContent =
        totalEntries === 1
          ? '1 topic · ' + totalQuestions + ' Qs'
          : totalEntries + ' topics · ' + totalQuestions + ' Qs';

      if (totalEntries === 0) {
        var emptyLabel = state.timelineSubject !== '__ALL__'
          ? 'No ' + escapeHtml(state.timelineSubject) + ' topics logged on ' + escapeHtml(DateUtils.formatDDMMYYYY(state.selectedDate)) + '.'
          : 'No topics logged on ' + escapeHtml(DateUtils.formatDDMMYYYY(state.selectedDate)) + '.';
        els.studyLogContainer.innerHTML =
          '<div class="empty-box empty-box-compact">' +
          '<span>' + emptyLabel + '</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btn-empty-add-study">+ Log Topic</button>' +
          '</div>';
        var emptyBtn = document.getElementById('btn-empty-add-study');
        if (emptyBtn) {
          emptyBtn.addEventListener('click', function () {
            openAddEntryModal(state.selectedDate);
          });
        }
        return;
      }

      var html = '<div class="study-log-groups">';
      groups.forEach(function (group) {
        html += '<div class="study-group-card">';
        html += '<div class="study-group-header">';
        html += renderSubjectBadge(group.subject);
        html += '<span class="section-meta">' + group.entries.length + (group.entries.length === 1 ? ' topic' : ' topics') + '</span>';
        html += '</div>';
        html += '<div class="study-group-list">';
        group.entries.forEach(function (entry) {
          var doneCount = entry.revisions.filter(function (r) { return r.completed; }).length;
          html += '<button type="button" class="study-topic-row" data-open-detail="' + escapeHtml(entry.id) + '">';
          html += '<span class="study-topic-name">' + escapeHtml(entry.topic) + '</span>';
          html += '<span class="study-topic-meta">';
          html += '<span>(' + entry.questions + ' Questions)</span>';
          html += '<span class="mini-progress-pill">' + doneCount + '/' + entry.revisions.length + ' ✓</span>';
          html += '</span>';
          html += '</button>';
        });
        html += '</div></div>';
      });
      html += '</div>';
      els.studyLogContainer.innerHTML = html;
    }

    function renderRevisionsDueSection() {
      var items = store.getRevisionsDueForDate(state.selectedDate);
      if (state.timelineSubject !== '__ALL__') {
        items = items.filter(function (it) { return it.entry.subject === state.timelineSubject; });
      }
      var pendingCount = items.filter(function (it) { return !it.revision.completed; }).length;
      els.btnStartReview.classList.toggle('hidden', pendingCount === 0);
      els.btnStartReview.textContent = state.selectedDate === DateUtils.getTodayISO()
        ? 'Start today’s review' : 'Start review';
      var completedCount = items.length - pendingCount;

      els.revisionsDueCount.textContent = pendingCount + ' due';
      els.revisionsDueMeta.textContent = items.length > 0
        ? completedCount + ' of ' + items.length + ' completed'
        : '';

      if (items.length === 0) {
        els.revisionsDueContainer.innerHTML =
          '<div class="empty-box">' +
          'No revisions scheduled for ' + escapeHtml(DateUtils.formatDisplayDate(state.selectedDate)) + '.' +
          '</div>';
        return;
      }

      function renderRevisionCardHtml(item) {
        var entry = item.entry;
        var rev = item.revision;
        var completed = rev.completed;
        var cardClass = completed ? 'revision-card is-completed' : 'revision-card';
        var card = '<article class="' + cardClass + '">';
        card += '<div class="revision-card-top">';
        card += '<div class="revision-card-info" data-open-detail="' + escapeHtml(entry.id) + '">';
        card += '<div class="revision-badges">';
        card += '<span class="rev-stage-badge">' + escapeHtml(rev.label) + '</span>';
        card += renderSubjectBadge(entry.subject);
        card += '</div>';
        card += '<button type="button" class="revision-title-btn" data-open-detail="' + escapeHtml(entry.id) + '">' +
          escapeHtml(rev.label + ' - ' + entry.topic) + '</button>';
        card += '<div class="revision-subtext">Original Study Date: ' +
          escapeHtml(DateUtils.formatDDMMYYYY(entry.studyDate)) + ' &middot; ' +
          entry.questions + ' Questions</div>';
        card += '</div>';
        card += '</div>';

        card += '<div class="revision-card-actions">';
        if (completed) {
          var completedDate = store.getRevisionCompletionDate(rev);
          var completionNote = completedDate ? 'Completed on ' + DateUtils.formatDDMMYYYY(completedDate) : 'Completed';
          card += '<span class="rev-completion-note">' + escapeHtml(completionNote) + '</span>';
          card += '<div class="rev-actions-right">';
          card += '<span class="rev-done-badge">&#10003; Completed</span>';
          card += '<button type="button" class="btn-complete completed" data-toggle-rev="' +
            escapeHtml(entry.id) + '" data-rev-index="' + item.revisionIndex + '">Undo</button>';
          card += '</div>';
        } else {
          card += '<span class="rev-completion-note">Interval: +' + rev.intervalDays + (rev.intervalDays === 1 ? ' day' : ' days') + '</span>';
          card += '<button type="button" class="btn-complete" data-toggle-rev="' +
            escapeHtml(entry.id) + '" data-rev-index="' + item.revisionIndex + '">&#10003; Mark Completed</button>';
        }
        card += '</div>';
        card += '</article>';
        return card;
      }

      var pendingItems = items.filter(function (it) { return !it.revision.completed; });
      var completedItems = items.filter(function (it) { return it.revision.completed; });

      var html = '';
      if (pendingItems.length > 0) {
        html += '<div class="revision-list">';
        pendingItems.forEach(function (item) {
          html += renderRevisionCardHtml(item);
        });
        html += '</div>';
      } else {
        var isTodayClosure = state.selectedDate === DateUtils.getTodayISO();
        html += '<div class="empty-box empty-box-compact daily-closure-box">' +
          '<span class="daily-closure-check" aria-hidden="true">&#10003;</span> ' +
          '<span>' + (isTodayClosure
            ? 'All caught up for today &mdash; ' + completedItems.length + ' of ' + completedItems.length + ' revision' + (completedItems.length === 1 ? '' : 's') + ' completed!'
            : 'All ' + completedItems.length + ' revision' + (completedItems.length === 1 ? '' : 's') + ' completed!') + '</span>' +
          '</div>';
      }

      if (completedItems.length > 0) {
        html += '<div class="completed-revs-section">';
        html += '<div class="completed-revs-header">';
        html += '<span class="completed-revs-title">Completed (' + completedItems.length + ')</span>';
        html += '<button type="button" class="text-btn" id="btn-toggle-completed" aria-expanded="' +
          (state.completedExpanded ? 'true' : 'false') + '">' +
          (state.completedExpanded ? 'Hide' : 'Show') + '</button>';
        html += '</div>';
        if (state.completedExpanded) {
          html += '<div class="revision-list">';
          completedItems.forEach(function (item) {
            html += renderRevisionCardHtml(item);
          });
          html += '</div>';
        }
        html += '</div>';
      }

      els.revisionsDueContainer.innerHTML = html;
    }

    // ---------------- Add / Edit Modal ----------------
    function reviewGeneration() {
      var meta = store.getState().meta;
      return JSON.stringify([meta.resetEpoch, meta.resetId, meta.resetAt]);
    }

    function startFocusReview(items, subject) {
      state.reviewSubject = subject || null;
      state.reviewGeneration = reviewGeneration();
      els.reviewTitle.textContent = subject ? subject + ' focus session' : 'Focus session';
      state.reviewQueue = items.map(function (item) {
          return { id: item.entry.id, stage: item.revision.label, dueDate: item.revision.dueDate };
        });
      state.reviewTotal = state.reviewQueue.length;
      state.reviewCompleted = 0;
      state.reviewSkipped = 0;
      if (state.reviewTotal === 0) return;
      state.reviewActionKey = null;
      renderFocusReview();
      openModal(els.modalReview);
    }

    function renderFocusReview() {
      var logReplaced = state.reviewGeneration !== reviewGeneration();
      if (logReplaced) state.reviewQueue = [];
      var entry;
      var revision;
      while (state.reviewQueue.length > 0) {
        var item = state.reviewQueue[0];
        entry = store.getEntryById(item.id);
        revision = entry && entry.revisions.find(function (candidate) {
          return candidate.label === item.stage && candidate.dueDate === item.dueDate;
        });
        if (revision && !revision.completed && (!state.reviewSubject || entry.subject === state.reviewSubject)) break;
        state.reviewQueue.shift();
      }
      var hasItem = state.reviewQueue.length > 0;
      state.reviewDisplayedKey = hasItem
        ? JSON.stringify([state.reviewQueue[0], entry.subject, entry.topic])
        : null;
      els.btnReviewSkip.classList.toggle('hidden', !hasItem);
      els.btnReviewComplete.classList.toggle('hidden', !hasItem);
      if (!hasItem) {
        els.reviewContent.textContent = logReplaced
          ? 'The study log was replaced. Start a new session to review the current topics.'
          : 'Session finished. ' + state.reviewCompleted + ' completed · ' + state.reviewSkipped + ' skipped';
        if (!els.modalReview.classList.contains('hidden')) {
          els.modalReview.querySelector('.focus-review-actions [data-close-modal]').focus();
        }
        return;
      }
      var position = state.reviewTotal - state.reviewQueue.length + 1;
      els.reviewContent.innerHTML =
        '<p class="section-meta">' + (state.reviewSubject ? 'Topic ' : 'Revision ') + position + ' of ' + state.reviewTotal + '</p>' +
        '<h3 class="panel-title">' + escapeHtml(entry.topic) + '</h3>' +
        '<div class="revision-badges">' + renderSubjectBadge(entry.subject) +
        '<span class="rev-stage-badge">' + escapeHtml(revision.label) + '</span></div>' +
        '<p class="section-meta">Due ' + escapeHtml(DateUtils.formatDisplayDate(revision.dueDate)) + '</p>';
    }

    function populateTopicSuggestions(subject) {
      var topics = store.getTopicSuggestions(subject);
      els.topicSuggestionsList.innerHTML = topics
        .map(function (t) {
          return '<option value="' + escapeHtml(t) + '"></option>';
        })
        .join('');
    }

    function renderEntrySubjectPicker(selectedSubject) {
      var subjects = store.getSubjects();
      if (selectedSubject && subjects.indexOf(selectedSubject) === -1) {
        subjects.push(selectedSubject);
      }
      els.entrySubjectPicker.innerHTML = subjects
        .map(function (subj) {
          var active = subj === selectedSubject;
          var activeCls = active ? ' active' : '';
          return '<button type="button" class="subject-option' + activeCls + '" data-subject="' +
            escapeHtml(subj) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            escapeHtml(subj) + '</button>';
        })
        .join('');
    }

    function setEntryModalSubject(subject) {
      state.entryModalSubject = subject;
      renderEntrySubjectPicker(subject);
      populateTopicSuggestions(subject);
    }

    function syncDateDisplay(input) {
      if (!input) return;
      var wrap = input.closest('.date-ddmmyyyy-wrap');
      if (!wrap) return;
      var label = wrap.querySelector('.date-ddmmyyyy-text');
      if (!label) return;
      var val = input.value;
      if (val && DateUtils.parseISO(val)) {
        label.textContent = DateUtils.formatDDMMYYYY(val).replace(/-/g, '/');
        label.classList.remove('is-placeholder');
      } else {
        label.textContent = 'DD/MM/YYYY';
        label.classList.add('is-placeholder');
      }
    }

    function syncAllDateDisplays() {
      var inputs = document.querySelectorAll('.date-native-input');
      for (var i = 0; i < inputs.length; i++) {
        syncDateDisplay(inputs[i]);
      }
    }

    function updateEntrySchedulePreview() {
      var dateISO = els.entryDateInput.value;
      syncDateDisplay(els.entryDateInput);
      if (!DateUtils.parseISO(dateISO)) {
        els.entryDateFormattedHint.textContent = '';
        els.entrySchedulePills.innerHTML = '<span class="preview-pill">Select a valid date</span>';
        return;
      }

      els.entryDateFormattedHint.textContent = DateUtils.formatDDMMYYYY(dateISO);

      var entryId = els.entryIdInput.value;
      var existing = entryId ? store.getEntryById(entryId) : null;
      var intervals = existing
        ? existing.revisions.map(function (r) { return { label: r.label, days: r.intervalDays }; })
        : store.getIntervals();

      els.entrySchedulePills.innerHTML = intervals
        .map(function (iv) {
          var due = DateUtils.addDaysISO(dateISO, iv.days);
          return (
            '<span class="preview-pill"><strong>' + escapeHtml(iv.label) + '</strong> &rarr; ' +
            escapeHtml(DateUtils.formatDDMMYYYY(due)) + '</span>'
          );
        })
        .join('');
    }

    function saveAddEntryDraft() {
      if (els.entryIdInput.value) return;
      var dateKey = els.entryDateInput.value || state.selectedDate || DateUtils.getTodayISO();
      var topic = els.entryTopicInput.value;
      var questions = els.entryQuestionsInput.value;
      if (!topic && !questions) {
        delete state.entryDrafts[dateKey];
        persistSessionDrafts();
        return;
      }
      state.entryDrafts[dateKey] = {
        subject: state.entryModalSubject,
        topic: topic,
        questions: questions,
        studyDate: dateKey
      };
      persistSessionDrafts();
    }

    function getOtherDraft(targetDate) {
      var keys = Object.keys(state.entryDrafts);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i] !== targetDate && state.entryDrafts[keys[i]]) {
          return state.entryDrafts[keys[i]];
        }
      }
      return null;
    }

    function openAddEntryModal(defaultDateISO) {
      els.modalEntryTitle.textContent = 'Add Study Entry';
      els.btnSaveEntry.textContent = 'Save Entry';
      els.entryIdInput.value = '';
      var defaultSubjects = store.getSubjects();
      var targetDate = defaultDateISO || state.selectedDate || DateUtils.getTodayISO();
      var currentDraft = state.entryDrafts[targetDate] || null;
      var otherDraft = getOtherDraft(targetDate);

      if (currentDraft) {
        setEntryModalSubject(currentDraft.subject || defaultSubjects[0] || 'Maths');
        els.entryTopicInput.value = currentDraft.topic || '';
        els.entryQuestionsInput.value = currentDraft.questions || '';
        els.entryDateInput.value = targetDate;
      } else {
        setEntryModalSubject(defaultSubjects[0] || 'Maths');
        els.entryTopicInput.value = '';
        els.entryQuestionsInput.value = '';
        els.entryDateInput.value = targetDate;
      }

      if (otherDraft && els.entryDraftBanner && els.entryDraftBannerText) {
        state.pendingDraftDate = otherDraft.studyDate;
        els.entryDraftBannerText.textContent =
          'Unsaved draft for ' + DateUtils.formatDisplayDate(otherDraft.studyDate) + '.';
        els.entryDraftBanner.classList.remove('hidden');
      } else {
        state.pendingDraftDate = null;
        if (els.entryDraftBanner) els.entryDraftBanner.classList.add('hidden');
      }

      els.entryFormError.classList.add('hidden');
      if (els.entrySchedulePreview) {
        els.entrySchedulePreview.open = window.innerHeight >= 520;
      }
      updateEntrySchedulePreview();
      openModal(els.modalEntry);
      setTimeout(function () {
        els.entryTopicInput.focus();
      }, 60);
    }

    function openEditEntryModal(entryId) {
      var entry = store.getEntryById(entryId);
      if (!entry) return;
      if (els.entryDraftBanner) els.entryDraftBanner.classList.add('hidden');
      els.modalEntryTitle.textContent = 'Edit Study Entry';
      els.btnSaveEntry.textContent = 'Update Entry';
      els.entryIdInput.value = entry.id;
      setEntryModalSubject(entry.subject);
      els.entryTopicInput.value = entry.topic;
      els.entryQuestionsInput.value = String(entry.questions);
      els.entryDateInput.value = entry.studyDate;
      els.entryFormError.classList.add('hidden');
      updateEntrySchedulePreview();
      openModal(els.modalEntry);
    }

    // ---------------- Topic Detail Modal ----------------
    function openDetailModal(entryId) {
      if (!store.getEntryById(entryId)) return;
      state.detailEntryId = entryId;
      renderDetailModal(entryId);
      openModal(els.modalDetail);
    }

    function renderDetailModal(entryId) {
      var entry = store.getEntryById(entryId);
      if (!entry) {
        closeModal(els.modalDetail);
        return;
      }

      els.detailSubjectBadge.className = 'subject-badge subject-' + entry.subject;
      if (typeof store.getSubjectColor === 'function') {
        var c = store.getSubjectColor(entry.subject);
        els.detailSubjectBadge.style.color = c.text;
        els.detailSubjectBadge.style.background = c.bg;
      }
      els.detailSubjectBadge.textContent = entry.subject;
      els.detailTopicTitle.textContent = entry.topic;
      var pinned = store.getStudyPreferences().pins.includes(entry.id);
      els.btnDetailPin.textContent = pinned ? 'Unpin topic' : 'Pin topic';
      els.btnDetailPin.setAttribute('aria-pressed', String(pinned));

      var completedCount = entry.revisions.filter(function (r) { return r.completed; }).length;

      var html = '';
      html += '<div class="detail-summary-grid">';
      html += '<div class="detail-metric"><div class="detail-metric-label">Questions Studied</div><div class="detail-metric-val">' +
        entry.questions + ' Questions</div></div>';
      html += '<div class="detail-metric"><div class="detail-metric-label">Original Study Date</div><div class="detail-metric-val">' +
        escapeHtml(DateUtils.formatDDMMYYYY(entry.studyDate)) +
        ' <button type="button" class="text-btn" data-jump-date="' + escapeHtml(entry.studyDate) + '">View Day</button></div></div>';
      html += '</div>';

      var isMasteredTopic = entry.revisions.length > 0 && completedCount === entry.revisions.length;
      html += '<div class="section-header"><div class="section-title-group"><h3 class="section-title">Revision Progress</h3>' +
        '<span class="section-count">' + completedCount + ' / ' + entry.revisions.length + '</span>' +
        (isMasteredTopic ? '<span class="mastered-pill">&#10003; Mastered</span>' : '') +
        '</div></div>';

      html += '<div class="detail-revisions-list">';
      entry.revisions.forEach(function (rev, idx) {
        html += '<div class="detail-rev-row">';
        html += '<div class="detail-rev-left">';
        html += '<div class="detail-rev-head">';
        html += '<span>' + escapeHtml(rev.label) + '</span>';
        html += '<span class="mini-progress-pill">+' + rev.intervalDays + 'd</span>';
        html += '<span>' + (rev.completed ? '&#10003;' : 'Pending') + '</span>';
        html += '</div>';
        html += '<div class="detail-rev-date">Scheduled: ' + escapeHtml(DateUtils.formatDDMMYYYY(rev.dueDate));
        var completedDate = store.getRevisionCompletionDate(rev);
        if (completedDate) {
          html += ' &middot; Completed: ' + escapeHtml(DateUtils.formatDDMMYYYY(completedDate));
        }
        html += '</div>';
        html += '</div>';

        html += '<button type="button" class="btn-complete ' + (rev.completed ? 'completed' : '') +
          '" data-toggle-rev="' + escapeHtml(entry.id) + '" data-rev-index="' + idx + '">' +
          (rev.completed ? '&#10003; Completed' : '&#10003; Mark Completed') + '</button>';
        html += '</div>';
      });
      html += '</div>';

      els.detailModalBody.innerHTML = html;
    }

    // ---------------- Monthly Calendar Modal ----------------
    function openCalendarModal() {
      var parsed = DateUtils.parseISO(state.selectedDate);
      if (parsed) {
        state.calendarYear = parsed.year;
        state.calendarMonth = parsed.month;
      }
      renderCalendarModal();
      openModal(els.modalCalendar);
    }

    function renderCalendarModal() {
      var year = state.calendarYear;
      var month = state.calendarMonth;
      var todayISO = DateUtils.getTodayISO();
      var activityMap = store.getDateActivityMap();
      var examByDate = Object.create(null);
      getExamDatesList().forEach(function (ex) {
        if (!examByDate[ex.date]) examByDate[ex.date] = [];
        examByDate[ex.date].push(ex.name || 'Exam');
      });

      els.calendarMonthTitle.textContent = DateUtils.MONTH_NAMES_FULL[month - 1] + ' ' + year;
      var cells = DateUtils.getMonthGrid(year, month);

      var html = '';
      cells.forEach(function (iso) {
        if (!iso) {
          html += '<div class="cal-cell empty"></div>';
          return;
        }
        var dayNum = parseInt(iso.slice(8, 10), 10);
        var cls = ['cal-cell'];
        if (iso === todayISO) cls.push('is-today');
        if (iso === state.selectedDate) cls.push('is-selected');
        var exams = examByDate[iso];
        if (exams && exams.length) cls.push('is-exam');

        var act = activityMap[iso];
        var dots = '';
        if (act) {
          if (act.studyCount > 0) dots += '<i class="dot dot-study"></i>';
          if (act.duePending > 0) dots += '<i class="dot dot-pending"></i>';
          else if (act.dueCompleted > 0) dots += '<i class="dot dot-done"></i>';
        }
        if (exams && exams.length) dots += '<i class="dot dot-exam"></i>';

        var examNote = exams && exams.length ? ('Exam: ' + exams.join(', ')) : '';
        var titleAttr = examNote ? ' title="' + escapeHtml(examNote) + '"' : '';
        var ariaAttr = ' aria-label="' + escapeHtml(DateUtils.formatDisplayDate(iso) + (examNote ? ' — ' + examNote : '')) + '"';
        html += '<button type="button" class="' + cls.join(' ') + '" data-cal-date="' + iso + '"' + titleAttr + ariaAttr + '>';
        html += '<span>' + dayNum + '</span>';
        html += '<span class="cal-dots">' + dots + '</span>';
        html += '</button>';
      });
      els.calendarGrid.innerHTML = html;
    }

    function shiftCalendarMonth(delta) {
      var m = state.calendarMonth + delta;
      var y = state.calendarYear;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      state.calendarMonth = m;
      state.calendarYear = y;
      renderCalendarModal();
    }

    // ---------------- Go To Date Modal (Day / Month / Year) ----------------
    function populateGotoSelectors(targetISO) {
      var parsed = DateUtils.parseISO(targetISO) || DateUtils.parseISO(DateUtils.getTodayISO());
      var currentYear = new Date().getFullYear();
      var minYear = Math.min(2020, parsed.year - 2);
      var maxYear = Math.max(currentYear + 5, parsed.year + 2);

      var yearHtml = '';
      for (var y = minYear; y <= maxYear; y++) {
        yearHtml += '<option value="' + y + '"' + (y === parsed.year ? ' selected' : '') + '>' + y + '</option>';
      }
      els.gotoYearSelect.innerHTML = yearHtml;

      var monthHtml = '';
      for (var m = 1; m <= 12; m++) {
        monthHtml += '<option value="' + m + '"' + (m === parsed.month ? ' selected' : '') + '>' +
          DateUtils.MONTH_NAMES_SHORT[m - 1] + ' (' + DateUtils.pad2(m) + ')</option>';
      }
      els.gotoMonthSelect.innerHTML = monthHtml;

      refreshGotoDayOptions(parsed.day);
    }

    function refreshGotoDayOptions(preferredDay) {
      var y = parseInt(els.gotoYearSelect.value, 10);
      var m = parseInt(els.gotoMonthSelect.value, 10);
      var maxDays = DateUtils.daysInMonth(y, m);
      var chosen = Math.min(preferredDay || parseInt(els.gotoDaySelect.value, 10) || 1, maxDays);

      var dayHtml = '';
      for (var d = 1; d <= maxDays; d++) {
        dayHtml += '<option value="' + d + '"' + (d === chosen ? ' selected' : '') + '>' + DateUtils.pad2(d) + '</option>';
      }
      els.gotoDaySelect.innerHTML = dayHtml;
    }

    function openGotoDateModal() {
      populateGotoSelectors(state.selectedDate);
      openModal(els.modalGotoDate);
    }

    // ---------------- Search View ----------------
    function renderSearchSubjectChips() {
      var userSubjects = store.getSubjects();
      if (state.searchSubject !== '__ALL__' && userSubjects.indexOf(state.searchSubject) === -1) {
        state.searchSubject = '__ALL__';
      }
      var allActive = state.searchSubject === '__ALL__';
      var html = '<button type="button" class="chip' + (allActive ? ' active' : '') +
        '" data-subject="__ALL__" aria-pressed="' + (allActive ? 'true' : 'false') + '">All</button>';
      html += userSubjects
        .map(function (subj) {
          var active = subj === state.searchSubject;
          var activeCls = active ? ' active' : '';
          return '<button type="button" class="chip' + activeCls + '" data-subject="' +
            escapeHtml(subj) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            escapeHtml(subj) + '</button>';
        })
        .join('');
      els.searchSubjectChips.innerHTML = html;
    }

    function renderSearch() {
      renderSearchSubjectChips();
      els.btnClearSearchQuery.classList.toggle('hidden', !state.searchQuery);
      els.btnClearSearchDate.classList.toggle('hidden', !state.searchDateISO);

      var results = store.searchEntries({
        query: state.searchQuery,
        subject: state.searchSubject,
        dateISO: state.searchDateISO
      });
      if (state.searchPinned) {
        var pins = new Set(store.getStudyPreferences().pins);
        results = results.filter(function (entry) { return pins.has(entry.id); });
      }
      els.btnSearchPinned.setAttribute('aria-pressed', String(state.searchPinned));
      els.btnSearchPinned.classList.toggle('active', state.searchPinned);

      els.searchResultsCount.textContent =
        results.length === 1 ? '1 topic found' : results.length + ' topics found';

      if (results.length === 0) {
        els.searchResultsContainer.innerHTML = state.searchPinned
          ? '<div class="empty-box">No pinned topics match. Pin a topic from its details or adjust your filters.</div>'
          : '<div class="empty-box">No matching study entries found. Try another topic, subject, or date (DD-MM-YYYY).</div>';
        return;
      }

      var visible = results.slice(0, state.searchLimit);
      var html = '';
      visible.forEach(function (entry, index) {
        var completed = entry.revisions.filter(function (revision) { return revision.completed; }).length;
        var descriptionId = 'search-result-meta-' + index;
        html += '<article class="entry-card search-result-card">' +
          '<button type="button" class="entry-card-title-btn search-result-button" aria-label="' +
          escapeHtml(entry.topic) + '" aria-describedby="' + descriptionId + '" data-open-detail="' + escapeHtml(entry.id) + '">' +
          '<span class="search-result-heading"><strong>' + escapeHtml(entry.topic) + '</strong>' +
          renderSubjectBadge(entry.subject) + '</span>' +
          '<span class="search-result-meta" id="' + descriptionId + '">' + escapeHtml(entry.subject) +
          ' · Studied ' + escapeHtml(DateUtils.formatDisplayDate(entry.studyDate)) +
          ' · ' + entry.questions + ' questions · ' + completed + ' of ' + entry.revisions.length + ' stages done</span></button>' +
          '<button type="button" class="text-btn search-result-timeline" data-jump-date="' +
          escapeHtml(entry.studyDate) + '">Timeline &rarr;</button></article>';
      });

      if (results.length > visible.length) {
        var remaining = results.length - visible.length;
        html += '<div class="search-load-more-wrap">' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btn-search-load-more">Show More (' +
          remaining + ' remaining)</button></div>';
      }

      els.searchResultsContainer.innerHTML = html;
    }

    // ---------------- Statistics View ----------------
    function findSubjectCard(subject) {
      return Array.from(els.statsContainer.querySelectorAll('[data-stats-subject]')).find(function (button) {
        return button.dataset.statsSubject === subject;
      });
    }

    function syncStatsPeriodButtons() {
      els.statsPeriodButtons.forEach(function (button) {
        var active = button.dataset.statsPeriod === state.statsPeriod;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    }

    function renderStats() {
      var focused = document.activeElement;
      var restoreOverviewFocus = false;
      var today = DateUtils.getTodayISO();
      var chosenStatsFilter = renderSubjectFilterChips(
        els.statsSubjectChips,
        state.statsSubject === null ? '__ALL__' : state.statsSubject
      );
      if (chosenStatsFilter === '__ALL__') {
        state.statsSubject = null;
      }
      var showingSubject = state.statsSubject !== null;
      var subjectDetails = showingSubject ? store.getSubjectDetails(state.statsSubject, today) : null;
      if (showingSubject && !subjectDetails.stats) {
        restoreOverviewFocus = els.subjectStats.contains(focused) && !isAnyModalOpen();
        state.statsSubject = null;
        showingSubject = false;
      }
      els.statsOverview.hidden = showingSubject;
      els.subjectStats.hidden = !showingSubject;
      if (showingSubject) {
        renderSubjectStats(subjectDetails, today);
        return;
      }
      var focusedSubject = focused && focused.dataset.statsSubject;
      if (state.statsPeriod === 'week') renderWeeklyReview();
      else renderStatsOverview();
      if (restoreOverviewFocus) {
        els.statsPeriodButtons[state.statsPeriod === 'week' ? 1 : 0].focus();
      } else if (focusedSubject !== undefined) {
        var button = findSubjectCard(focusedSubject);
        if (button) button.focus({ preventScroll: true });
      }
    }

    function renderProgressionModal() {
      var today = DateUtils.getTodayISO();
      var gami = store.getGamificationStats(today);
      var consistencyPct = Math.round((gami.activeDays30 / 30) * 100);
      var html = '';

      html += '<div class="prog-section">';
      html += '<div class="gami-top">';
      html += '<div class="gami-level-group">';
      html += '<span class="gami-level-badge">Level ' + gami.level + ' &middot; ' + escapeHtml(gami.rank) + '</span>';
      html += '<span class="gami-xp-total">' + gami.totalXP + ' XP</span>';
      html += '</div>';
      html += '<span class="momentum-pill momentum-' + escapeHtml(gami.momentum.id) + '">' + escapeHtml(gami.momentum.label) + '</span>';
      html += '</div>';
      html += '<div class="progress-track gami-progress-track" aria-hidden="true">' +
        '<span class="progress-fill" style="width:' + gami.progressPct + '%"></span></div>';
      html += '<div class="gami-sub">';
      html += '<span>' + (gami.nextLevelXP - gami.levelXP) + ' XP to Level ' + (gami.level + 1) + '</span>';
      html += '<span>' + (gami.nextRank
        ? gami.levelsToNextRank + (gami.levelsToNextRank === 1 ? ' level' : ' levels') + ' to ' + escapeHtml(gami.nextRank)
        : 'Top rank reached') + '</span>';
      html += '</div>';
      html += '<p class="prog-hint">' + escapeHtml(gami.momentum.hint) + '</p>';
      html += '</div>';

      html += '<div class="prog-section">';
      html += '<h3 class="panel-title">XP Breakdown</h3>';
      html += '<div class="xp-breakdown-list">';
      html += '<div class="xp-breakdown-row"><span>Topics logged (' + gami.totalTopics + ' &times; 20 XP)</span><strong>+' + gami.xpBreakdown.topicsXP + ' XP</strong></div>';
      html += '<div class="xp-breakdown-row"><span>Questions solved (' + gami.totalQuestions + ' Qs)</span><strong>+' + gami.xpBreakdown.questionsXP + ' XP</strong></div>';
      html += '<div class="xp-breakdown-row"><span>Spaced revisions (' + gami.completedRevisions + ' completed)</span><strong>+' + gami.xpBreakdown.revisionsXP + ' XP</strong></div>';
      html += '<div class="xp-breakdown-row"><span>Topic mastery bonuses (' + gami.masteredTopics + ' &times; 50 XP)</span><strong>+' + gami.xpBreakdown.masteryXP + ' XP</strong></div>';
      html += '</div>';
      if (gami.dueTodayPendingCount > 0) {
        html += '<p class="prog-nudge">Next quick win: Complete ' + gami.dueTodayPendingCount + ' due revision' +
          (gami.dueTodayPendingCount === 1 ? '' : 's') + ' today for <strong>+' + gami.dueTodayXP + ' XP</strong>.</p>';
      }
      html += '</div>';

      html += '<div class="prog-section">';
      html += '<div class="section-header"><h3 class="panel-title">Streak &amp; 30-Day Consistency</h3>' +
        '<span class="section-meta">' + consistencyPct + '% active</span></div>';
      html += '<div class="streak-grid">';
      html += '<div class="stat-card"><div class="stat-value">' + gami.currentStreak + 'd</div><div class="stat-label">Current Streak</div></div>';
      html += '<div class="stat-card"><div class="stat-value">' + gami.bestStreak + 'd</div><div class="stat-label">Best Streak</div></div>';
      html += '<div class="stat-card"><div class="stat-value">' + gami.activeDays30 + '/30</div><div class="stat-label">Last 30 Days</div></div>';
      html += '<div class="stat-card"><div class="stat-value">' + gami.activeDays7 + '/7</div><div class="stat-label">Last 7 Days</div></div>';
      html += '</div>';
      html += '<div class="heatmap-strip" role="img" aria-label="Last 30 days activity: ' + gami.activeDays30 + ' of 30 active days">';
      gami.activity30.forEach(function (day) {
        var lvl = day.count === 0 ? 0 : (day.count >= 4 ? 3 : (day.count >= 2 ? 2 : 1));
        var label = DateUtils.formatDisplayDate(day.iso) + ': ' + day.count + (day.count === 1 ? ' activity' : ' activities');
        html += '<span class="heatmap-cell lvl-' + lvl + '" title="' + escapeHtml(label) + '"></span>';
      });
      html += '</div>';
      html += '<p class="prog-hint">' + (gami.activeToday
        ? 'Active today &#10003; Your streak is safe for today.'
        : (gami.currentStreak > 0
          ? 'Log 1 topic or complete 1 revision today to extend your ' + gami.currentStreak + '-day streak.'
          : 'Log 1 topic or complete 1 revision today to start a new streak.')) + '</p>';
      html += '</div>';

      var achievements = gami.achievements || [];
      var unlockedCount = achievements.filter(function (a) { return a.unlocked; }).length;
      html += '<div class="prog-section">';
      html += '<div class="section-header"><h3 class="panel-title">Achievements</h3>' +
        '<span class="section-meta">' + unlockedCount + ' / ' + achievements.length + ' unlocked</span></div>';
      html += '<div class="achievements-grid">';
      achievements.forEach(function (ach) {
        html += '<div class="achievement-pill' + (ach.unlocked ? ' is-unlocked' : '') + '">' +
          '<span class="achievement-title">' + (ach.unlocked ? '&#10003; ' : '') + escapeHtml(ach.title) + '</span>' +
          '<span class="achievement-desc">' + escapeHtml(ach.desc) + '</span>' +
          '</div>';
      });
      html += '</div>';
      html += '</div>';

      els.progressionModalBody.innerHTML = html;
    }

    function openProgressionModal() {
      renderProgressionModal();
      openModal(els.modalProgression);
    }

    function renderStatsOverview() {
      var today = DateUtils.getTodayISO();
      var stats = store.getStats(today);
      var gami = store.getGamificationStats(today);
      var html = '';

      html += '<button type="button" class="gami-card gami-card-btn" id="btn-open-progression" aria-label="View progression and streak details">';
      html += '<span class="gami-top">';
      html += '<span class="gami-level-group">';
      html += '<span class="gami-level-badge">Level ' + gami.level + ' &middot; ' + escapeHtml(gami.rank) + '</span>';
      html += '<span class="momentum-pill momentum-' + escapeHtml(gami.momentum.id) + '">' + escapeHtml(gami.momentum.label) + '</span>';
      html += '<span class="gami-xp-total">' + gami.totalXP + ' XP</span>';
      html += '</span>';
      html += '<span class="gami-consistency">' +
        '<span><strong>' + gami.activeDays30 + '</strong>/30 active days</span>' +
        (gami.currentStreak > 0 ? ' &middot; <span><strong>' + gami.currentStreak + '</strong>d streak</span>' : '') +
        '</span>';
      html += '</span>';
      html += '<span class="progress-track gami-progress-track" aria-hidden="true">' +
        '<span class="progress-fill" style="width:' + gami.progressPct + '%"></span></span>';
      html += '<span class="gami-sub">' +
        '<span>' + gami.levelXP + ' / ' + gami.nextLevelXP + ' XP to Level ' + (gami.level + 1) + '</span>' +
        '<span class="gami-sub-right">' + gami.masteredTopics + ' / ' + gami.totalTopics + ' mastered &middot; <span class="gami-details-link">Details &rsaquo;</span></span>' +
        '</span>';
      html += '</button>';

      html += '<div class="stats-grid">';
      html += '<div class="stat-card"><div class="stat-value">' + stats.totalTopics + '</div>' +
        '<div class="stat-label">Total Topics Studied</div></div>';
      html += '<div class="stat-card"><div class="stat-value">' + stats.totalQuestions + '</div>' +
        '<div class="stat-label">Total Questions Solved</div></div>';
      html += '<div class="stat-card"><div class="stat-value">' + stats.totalRevisionsCompleted + '</div>' +
        '<div class="stat-label">Revisions Completed</div></div>';
      html += '<div class="stat-card"><div class="stat-value">' + stats.totalRevisionsPending + '</div>' +
        '<div class="stat-label">Pending Revisions</div>' +
        '<div class="stat-sub">Today: ' + stats.dueTodayPending + ' &middot; Overdue: ' + stats.overduePending + '</div></div>';
      html += '</div>';

      html += '<div class="section-header"><h2 class="section-title">Subject-wise Breakdown</h2></div>';
      html += '<div class="subject-stats-list">';
      stats.bySubject.forEach(function (row, index) {
        var pct = row.revisionsTotal > 0
          ? (row.revisionsCompleted / row.revisionsTotal) * 100
          : 0;
        var percentage = pct > 0 && pct < 1 ? '&lt;1%' : (Math.floor(pct) + '%');
        var tier = store.getSubjectMasteryTier(row.revisionsCompleted, row.revisionsTotal, row.topicsCount);
        var summaryId = 'subject-summary-' + index;
        html += subjectCardStart(row.subject, summaryId, tier);
        if (row.topicsCount === 0) {
          html += '<span id="' + summaryId + '" class="subject-overview-summary">No topics logged yet</span>';
        } else {
          html += '<span id="' + summaryId + '" class="subject-overview-summary">' +
            '<span class="subject-stat-metrics">' +
            '<span><strong>' + row.topicsCount + '</strong> Topics</span>' +
            '<span><strong>' + row.questionsCount + '</strong> Questions</span>' +
            '<span>' + row.revisionsCompleted + ' of ' + row.revisionsTotal + ' revisions completed · ' + percentage + '</span></span>' +
            '<span class="subject-stat-metrics">' +
            '<span><strong>' + row.dueTodayPending + '</strong> Due today</span>' +
            '<span><strong>' + row.overduePending + '</strong> Overdue</span>' +
            '<span><strong>' + row.upcomingPending + '</strong> Upcoming</span></span></span>' +
            '<span class="progress-track" aria-hidden="true"><span class="progress-fill" style="width:' + pct + '%"></span></span>';
        }
        html += '</button>';
      });
      html += '</div>';

      els.statsContainer.innerHTML = html;
    }

    function subjectCardStart(subject, summaryId, tier) {
      var tierHtml = tier && tier.id !== 'new'
        ? '<span class="mastery-tier-badge tier-' + tier.id + '">' + escapeHtml(tier.label) + '</span>'
        : '';
      return '<button type="button" class="subject-stat-card subject-stat-button" data-stats-subject="' +
        escapeHtml(subject) + '" aria-label="' + escapeHtml(subject) + ' details" aria-describedby="' + summaryId + '">' +
        '<span class="subject-stat-top"><span class="subject-stat-badges">' + renderSubjectBadge(subject) + tierHtml +
        '</span><span class="section-meta" aria-hidden="true">Details &rsaquo;</span></span>';
    }

    function formatWeekRange(review) {
      var range = DateUtils.formatDisplayDate(review.startDate);
      if (review.startDate !== review.endDate) range += ' – ' + DateUtils.formatDisplayDate(review.endDate);
      return range;
    }

    function renderWeeklyReview() {
      var review = store.getWeeklyReview();
      var html = '<div class="section-header"><h2 class="section-title">Weekly Review</h2>' +
        '<span class="section-meta">' + escapeHtml(formatWeekRange(review)) + '</span></div>';
      html += '<div class="stats-grid weekly-stats">';
      [
        [review.topics, 'Topics studied'],
        [review.questions, 'Questions studied'],
        [review.completed, 'Revisions completed']
      ].forEach(function (metric) {
        html += '<div class="stat-card"><div class="stat-value">' + metric[0] +
          '</div><div class="stat-label">' + metric[1] + '</div></div>';
      });
      html += '</div><h3 class="section-title weekly-subjects-heading">Progress by subject</h3>';
      if (review.bySubject.length === 0) html += '<div class="empty-box">No study or revision activity this week yet.</div>';
      html += '<div class="subject-stats-list">';
      review.bySubject.forEach(function (row, index) {
        var summaryId = 'week-subject-summary-' + index;
        html += subjectCardStart(row.subject, summaryId) +
          '<span class="subject-stat-metrics" id="' + summaryId + '"><span><strong>' + row.topics +
          '</strong> Topics</span><span><strong>' + row.questions +
          '</strong> Questions</span><span><strong>' + row.completed +
          '</strong> Revisions completed</span></span></button>';
      });
      els.statsContainer.innerHTML = html + '</div>';
    }

    function findSubjectRecord(id) {
      return Array.from(els.subjectRecords.querySelectorAll('[data-open-detail]')).find(function (button) {
        return button.dataset.openDetail === id;
      });
    }

    function renderSubjectMetrics(container, metrics) {
      container.innerHTML = metrics.map(function (metric) {
        return '<div class="stat-card"><div class="stat-value">' + metric[0] +
          '</div><div class="stat-label">' + metric[1] + '</div></div>';
      }).join('');
    }

    var SUBJECT_REVIEW_LIMIT = 5;
    var SUBJECT_RECORDS_PAGE_SIZE = 25;

    function renderSubjectStats(detail, today) {
      today = today || DateUtils.getTodayISO();
      detail = detail || store.getSubjectDetails(state.statsSubject, today);
      var stats = detail.stats;
      var week = detail.week;
      var ready = Math.min(detail.reviewItems.length, SUBJECT_REVIEW_LIMIT);
      var focused = document.activeElement;
      var tier = stats
        ? store.getSubjectMasteryTier(stats.revisionsCompleted, stats.revisionsTotal, stats.topicsCount)
        : null;
      els.subjectStatsTitle.innerHTML = escapeHtml(state.statsSubject) +
        (tier && tier.id !== 'new'
          ? ' <span class="mastery-tier-badge tier-' + tier.id + '">' + escapeHtml(tier.label) + '</span>'
          : '');
      renderSubjectMetrics(els.subjectWorkload, [
        [stats ? stats.dueTodayPending : 0, 'Due today'],
        [stats ? stats.overduePending : 0, 'Overdue'],
        [stats ? stats.upcomingPending : 0, 'Upcoming']
      ]);
      els.btnStartSubjectReview.hidden = ready === 0;
      els.btnStartSubjectReview.textContent = 'Review ' + ready + (ready === 1 ? ' topic' : ' topics');
      els.subjectReviewHint.textContent = ready
        ? 'Today’s revisions first, then the oldest overdue. One revision per topic.'
        : 'No revisions due today or overdue for this subject.';
      els.subjectWeekRange.textContent = formatWeekRange(week);
      renderSubjectMetrics(els.subjectWeekMetrics, [
        [week.studyDays, 'Study days'], [week.questions, 'Questions logged'], [week.completed, 'Revisions completed']
      ]);
      renderSubjectRecords(detail.records, today);
      if (focused === els.btnStartSubjectReview && ready === 0) els.subjectStatsTitle.focus();
    }

    function renderSubjectRecords(allRecords, today) {
      today = today || DateUtils.getTodayISO();
      allRecords = allRecords || store.getSubjectDetails(state.statsSubject, today).records;
      var focused = document.activeElement;
      var focusedRecord = els.subjectRecords.contains(focused) ? focused.dataset.openDetail : null;
      var filters = {
        query: els.subjectRecordSearch.value,
        status: els.subjectRecordStatus.value,
        sort: els.subjectRecordSort.value
      };
      var matches = store.filterSubjectRecords(allRecords, filters, today);
      var records = matches.slice(0, state.subjectRecordsLimit);
      var remaining = matches.length - records.length;
      var noun = filters.query.trim() || filters.status !== 'all' ? 'match' : 'record';
      var plural = noun === 'match' ? 'matches' : 'records';
      var shown = remaining ? records.length + ' of ' : '';
      els.subjectRecordsCount.textContent = shown + matches.length + ' ' + (matches.length === 1 ? noun : plural);
      els.btnSubjectRecordsMore.hidden = remaining === 0;
      els.btnSubjectRecordsMore.textContent = 'Show more (' + remaining + ' remaining)';
      els.subjectRecords.innerHTML = records.length ? records.map(function (record) {
        var next = 'No pending revisions';
        var date = filters.status === 'upcoming' ? record.nextUpcoming : record.nextDue;
        if (record.hasDueToday && (filters.status === 'today' ||
          (filters.status === 'all' && filters.sort === 'priority'))) date = today;
        if (date) {
          var due = DateUtils.compareISO(date, today);
          next = due === 0 ? 'Due today' : (due < 0 ? 'Overdue · ' : 'Upcoming · ') + DateUtils.formatDisplayDate(date);
        }
        var entry = record.entry;
        var isMastered = entry.revisions.length > 0 && record.completed === entry.revisions.length;
        return '<button type="button" class="subject-record" data-open-detail="' + escapeHtml(entry.id) + '">' +
          '<span class="subject-record-heading"><span class="subject-record-title">' + escapeHtml(entry.topic) + '</span>' +
          (isMastered ? '<span class="mastered-pill">&#10003; Mastered</span>' : '') +
          '<span class="subject-record-date">Studied <time datetime="' + escapeHtml(entry.studyDate) + '">' +
          escapeHtml(DateUtils.formatDisplayDate(entry.studyDate)) + '</time></span></span>' +
          '<span class="subject-record-meta">' +
          '<span>' + (record.lastRevised ? 'Last revised ' + escapeHtml(DateUtils.formatDisplayDate(record.lastRevised)) : 'Not yet revised') + '</span>' +
          '<span>' + escapeHtml(next) + '</span><span>' + record.completed + ' of ' + entry.revisions.length +
          ' stages completed</span></span></button>';
      }).join('') : '<div class="empty-box">' +
        (allRecords.length ? 'No topic records match your search or status.' : 'No topics logged yet.') + '</div>';
      if (focusedRecord) (findSubjectRecord(focusedRecord) || els.subjectRecordSearch).focus({ preventScroll: true });
      if (focused === els.btnSubjectRecordsMore && remaining === 0) els.subjectRecordSearch.focus({ preventScroll: true });
    }

    // ---------------- Settings View ----------------
    function formatSyncTime(isoStr) {
      if (!isoStr) return 'Never';
      try {
        var d = new Date(isoStr);
        if (isNaN(d.getTime())) return 'Never';
        return d.toLocaleString(undefined, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (e) {
        return 'Never';
      }
    }

    function renderBackupTime(element, iso, fallback) {
      if (iso && Number.isFinite(Date.parse(iso))) {
        var time = document.createElement('time');
        time.dateTime = iso;
        time.textContent = formatSyncTime(iso);
        element.replaceChildren(time);
      } else {
        element.textContent = fallback;
      }
    }

    function renderDriveDevices(status) {
      els.gdriveDevices.hidden = !status.connected;
      if (!status.connected) {
        els.gdriveDeviceList.replaceChildren();
        return;
      }
      var devices = status.devices;
      if (status.backupDetailsStale) {
        els.gdriveDevicesNote.textContent = devices
          ? 'Showing backup details from ' + formatSyncTime(status.backupsCheckedAt) + '. The latest check was unavailable.'
          : 'Backup details could not be refreshed. Try syncing again.';
      } else {
        els.gdriveDevicesNote.textContent = !devices
          ? 'Sync to load devices.'
          : (devices.length ? 'Last checked ' + formatSyncTime(status.backupsCheckedAt) : 'No device backups found.');
      }
      var labels = new Map();
      (devices || []).forEach(function (device) {
        labels.set(device.label, (labels.get(device.label) || 0) + 1);
      });
      var rows = document.createDocumentFragment();
      (devices || []).slice().sort(function (a, b) {
        return Number(b.current) - Number(a.current);
      }).forEach(function (device) {
        var row = document.createElement('li');
        var name = document.createElement('span');
        var label = device.label || 'Device';
        var duplicate = labels.get(device.label) > 1;
        if (!device.current && (!device.label || duplicate)) label += ' · ' + device.id.slice(-6);
        name.textContent = device.current ? label + ' · This device' : label;
        var detail = document.createElement('span');
        detail.className = 'backup-device-detail';
        renderBackupTime(detail, device.lastBackupAt, 'Backup time unavailable');
        if (device.lastBackupAt) detail.prepend('Backed up ');
        row.append(name, detail);
        rows.append(row);
      });
      els.gdriveDeviceList.replaceChildren(rows);
    }

    function renderGDriveStatus() {
      if (!gdriveSync || !els.gdriveStatusBadge) return;
      var st = gdriveSync.getStatus();

      if (els.inputGDriveClientId && document.activeElement !== els.inputGDriveClientId) {
        els.inputGDriveClientId.value = state.clientIdDraft === null ? st.customClientId || '' : state.clientIdDraft;
      }
      var configDetails = document.getElementById('gdrive-client-config');
      if (configDetails && !st.hasClientId) {
        configDetails.open = true;
      }

      var badgeMap = {
        synced: { text: 'Synced', cls: 'sync-status-synced' },
        syncing: { text: 'Syncing...', cls: 'sync-status-syncing' },
        offline: { text: 'Offline', cls: 'sync-status-offline' },
        needs_auth: { text: 'Reconnect Needed', cls: 'sync-status-warn' },
        needs_config: { text: 'Setup Needed', cls: 'sync-status-warn' },
        conflict: { text: 'Backup Conflict', cls: 'sync-status-warn' },
        error: { text: 'Sync Error', cls: 'sync-status-error' },
        pending: { text: 'Sync Pending', cls: 'sync-status-warn' },
        idle: { text: 'Ready', cls: 'sync-status-synced' },
        disconnected: { text: 'Not Connected', cls: 'sync-status-disconnected' }
      };
      var info = badgeMap[st.status] || badgeMap.disconnected;

      els.gdriveStatusBadge.textContent = info.text;
      els.gdriveStatusBadge.className = 'sync-status-badge ' + info.cls;
      els.gdriveAccountEmail.textContent = st.email || '';

      var metaParts = [st.message];
      if (st.connected && st.isDirty) {
        metaParts.push('Pending local changes');
      }
      els.gdriveStatusMeta.textContent = metaParts.join(' • ');
      els.gdriveActivity.hidden = !st.connected;
      renderBackupTime(els.gdriveLastBackup, st.latestBackupAt,
        st.backupsCheckedAt ? (st.hasBackups ? 'Time unavailable' : 'No backup yet') : '—');
      renderBackupTime(els.gdriveLastSync, st.lastSyncedAt, 'Never');
      renderDriveDevices(st);

      els.btnGDriveConnect.textContent = st.connected ? 'Reconnect Google' : 'Connect Google Drive';
      els.btnGDriveConnect.classList.toggle('hidden', st.connected && st.status !== 'needs_auth' && st.status !== 'error');
      els.btnGDriveConnect.disabled = st.isSyncing;
      els.btnGDriveSyncNow.classList.toggle('hidden', !st.connected);
      els.btnGDriveSyncNow.disabled = st.isSyncing;
      els.btnGDriveDisconnect.classList.toggle('hidden', !st.connected);
      els.btnGDriveDisconnect.disabled = st.isSyncing;
      els.btnSaveGDriveClientId.disabled = st.isSyncing;

      renderReplacementChoices(st);
      renderHeaderSyncPill(st);
    }

    function renderReplacementChoices(st) {
      var choices = st.replacementChoices;
      var select = els.gdriveConflictChoice;
      els.gdriveConflict.hidden = !choices.length;
      if (!choices.length) {
        select.replaceChildren();
        return;
      }
      var selectedKey = select.value;
      var signature = JSON.stringify(choices);
      if (select.dataset.choices !== signature || !select.options.length) {
        select.replaceChildren(new Option('Select a backup', ''));
        var driveIndex = 0;
        choices.forEach(function (choice) {
          var source = choice.local ? 'This device' : 'Drive backup ' + (++driveIndex);
          select.add(new Option(source + ' · ' + choice.count + (choice.count === 1 ? ' topic' : ' topics'), choice.key));
        });
        select.dataset.choices = signature;
        if (choices.some(function (choice) { return choice.key === selectedKey; })) select.value = selectedKey;
      }
      var selected = choices.find(function (choice) { return choice.key === select.value; });
      var details = [];
      if (selected) {
        if (selected.date) details.push('Restored ' + formatSyncTime(selected.date));
        if (selected.topics.length) details.push('Includes ' + selected.topics.join(', '));
      }
      els.gdriveConflictPreview.textContent = details.join(' · ');
      els.btnGDriveKeepBackup.disabled = !selected || st.isSyncing;
    }

    function renderHeaderSyncPill(st) {
      if (!els.btnHeaderSync) return;
      if (!st || !st.connected) {
        els.btnHeaderSync.classList.add('hidden');
        if (els.btnDesktopSync) els.btnDesktopSync.classList.add('hidden');
        if (els.syncStatusStrip) els.syncStatusStrip.classList.add('hidden');
        return;
      }
      els.btnHeaderSync.classList.remove('hidden');
      if (els.btnDesktopSync) els.btnDesktopSync.classList.remove('hidden');
      if (els.syncStatusStrip) els.syncStatusStrip.classList.remove('hidden');
      var textMap = {
        synced: 'Synced',
        syncing: 'Syncing...',
        pending: 'Pending',
        offline: 'Offline',
        needs_auth: 'Reconnect',
        conflict: 'Backup Conflict',
        error: 'Sync Error',
        idle: 'Drive'
      };
      var label = textMap[st.status] || 'Drive';
      els.btnHeaderSync.textContent = label;
      els.btnHeaderSync.className = 'pill-btn sync-header-pill sync-pill-' + (st.status || 'idle');
      if (els.btnDesktopSync) {
        els.btnDesktopSync.textContent = label;
        els.btnDesktopSync.className = 'pill-btn sync-header-pill sync-pill-' + (st.status || 'idle');
      }
      if (els.btnStripSync) {
        els.btnStripSync.textContent = label;
        els.btnStripSync.className = 'pill-btn sync-strip-pill sync-pill-' + (st.status || 'idle');
      }
    }

    function renderSettingsSubjects() {
      if (!els.settingsSubjectsList) return;
      var subjects = store.getSubjects();
      els.settingsSubjectsList.innerHTML = subjects
        .map(function (subj, idx) {
          var upDisabled = idx === 0 ? ' disabled' : '';
          var downDisabled = idx === subjects.length - 1 ? ' disabled' : '';
          var upBtn = '<button type="button" class="subject-order-btn" data-move-subject-up="' + idx +
            '" aria-label="Move ' + escapeHtml(subj) + ' up"' + upDisabled + '>&uarr;</button>';
          var downBtn = '<button type="button" class="subject-order-btn" data-move-subject-down="' + idx +
            '" aria-label="Move ' + escapeHtml(subj) + ' down"' + downDisabled + '>&darr;</button>';
          var removeBtn = subjects.length > 1
            ? '<button type="button" class="subject-tag-remove" data-remove-subject="' +
              escapeHtml(subj) + '" aria-label="Remove ' + escapeHtml(subj) + '">&times;</button>'
            : '';
          return (
            '<div class="subject-priority-row">' +
            '<span class="subject-priority-rank">' + (idx + 1) + '.</span>' +
            renderSubjectBadge(subj) +
            '<div class="subject-priority-actions">' +
            upBtn + downBtn + removeBtn +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    function renderNotifTimesInputs(times) {
      if (!els.notifTimesList) return;
      var list = Array.isArray(times) && times.length > 0 ? times : ['09:00'];
      els.notifTimesList.innerHTML = list
        .map(function (t, idx) {
          var removeBtn = list.length > 1
            ? '<button type="button" class="subject-tag-remove reminder-time-remove" data-remove-notif-time="' +
              idx + '" aria-label="Remove reminder time ' + escapeHtml(t) + '">&times;</button>'
            : '';
          return (
            '<div class="reminder-time-item">' +
            '<input type="time" class="input-control input-compact" aria-label="Reminder time ' + (idx + 1) +
            '" data-notif-time-index="' + idx + '" value="' + escapeHtml(t) + '" required />' +
            removeBtn +
            '</div>'
          );
        })
        .join('');
      if (els.btnAddNotifTime) {
        els.btnAddNotifTime.disabled = list.length >= 10;
      }
    }

    function renderNotificationSettings() {
      if (!els.chkNotifEnabled || !els.notifTimesList) return;
      var cfg = state.reminderDraft || store.getNotificationSettings();
      els.btnDiscardReminderDraft.classList.toggle('hidden', !state.reminderDraft);
      els.chkNotifEnabled.checked = cfg.enabled;
      renderNotifTimesInputs(cfg.times);
      if (els.notifPermissionStatus) {
        var perm = notifier ? notifier.getPermission() : 'unsupported';
        var msgMap = {
          granted: 'Notification permission: Granted',
          denied: 'Notification permission: Blocked in browser settings',
          default: 'Notification permission: Not requested yet',
          unsupported: 'Notifications are not supported on this browser'
        };
        els.notifPermissionStatus.textContent = msgMap[perm] || '';
      }
    }

    function renderIntervalsInputs(intervals) {
      if (!els.intervalsInputsGrid) return;
      var list = Array.isArray(intervals) && intervals.length > 0 ? intervals : store.getIntervals();
      els.intervalsInputsGrid.innerHTML = list
        .map(function (iv, idx) {
          var removeBtn = list.length > 1
            ? '<button type="button" class="interval-remove-btn" data-remove-interval="' + idx +
              '" aria-label="Remove ' + escapeHtml(iv.label || ('R' + (idx + 1))) + '">&times;</button>'
            : '';
          return (
            '<div class="interval-field">' +
            '<label for="interval-input-' + idx + '">' + escapeHtml(iv.label || ('R' + (idx + 1))) + '</label>' +
            '<input type="number" min="1" max="3650" inputmode="numeric" id="interval-input-' + idx +
            '" data-interval-index="' + idx + '" value="' + escapeHtml(iv.days) + '" required />' +
            '<span class="interval-unit">d</span>' +
            removeBtn +
            '</div>'
          );
        })
        .join('');
      if (els.btnAddInterval) {
        els.btnAddInterval.disabled = list.length >= 20;
      }
    }

    function renderSettings() {
      renderIntervalsInputs(state.intervalDraft ? state.intervalDraft.values : store.getIntervals());
      els.chkApplyExistingPending.checked = Boolean(state.intervalDraft && state.intervalDraft.applyExisting);
      els.btnDiscardIntervalDraft.classList.toggle('hidden', !state.intervalDraft);
      renderSettingsSubjects();
      renderNotificationSettings();
      renderGDriveStatus();
      try {
        renderBackupTime(els.lastJsonExport, window.localStorage.getItem(LAST_JSON_EXPORT_KEY), 'Never');
      } catch (e) {}
      renderSettingsSummaries();
      showSettingsPage(state.settingsPage);
      els.inputExamDate.min = DateUtils.getTodayISO();
      renderExamDateSetting();
      if (els.btnRestoreRecovery) {
        els.btnRestoreRecovery.classList.toggle('hidden', !store.hasRecoverySnapshot());
      }
      renderAppInfo();
    }

    function renderExamDateSetting() {
      var list = getExamDatesList();
      var todayISO = DateUtils.getTodayISO();
      if (els.settingsExamsList) {
        if (list.length === 0) {
          els.settingsExamsList.innerHTML = '<div class="empty-box empty-box-compact">No exam dates added yet.</div>';
        } else {
          els.settingsExamsList.innerHTML = list.map(function (ex) {
            var diff = DateUtils.diffDaysISO(todayISO, ex.date);
            var badge = diff === 0 ? 'Today!' : (diff > 0 ? 'in ' + diff + (diff === 1 ? ' day' : ' days') : 'Passed');
            return '<div class="exam-item-row">' +
              '<div class="exam-item-info">' +
              '<span class="exam-item-name">' + escapeHtml(ex.name || 'Exam') + '</span>' +
              '<span class="exam-item-meta">' + escapeHtml(DateUtils.formatDisplayDate(ex.date)) + ' &middot; ' + escapeHtml(badge) + '</span>' +
              '</div>' +
              '<button type="button" class="subject-tag-remove" data-remove-exam-id="' + escapeHtml(ex.id) + '" aria-label="Remove ' + escapeHtml(ex.name || 'Exam') + '">&times;</button>' +
              '</div>';
          }).join('');
        }
      }
      if (state.examDateDraft !== null && els.inputExamDate.value !== state.examDateDraft) {
        els.inputExamDate.value = state.examDateDraft;
      }
      syncDateDisplay(els.inputExamDate);
      els.btnClearExamDate.classList.toggle('hidden', list.length === 0);
    }

    function renderSettingsSummaries() {
      var stages = store.getIntervals().length;
      var subjects = store.getSubjects().length;
      var reminders = store.getNotificationSettings();
      var drive = gdriveSync && gdriveSync.getStatus();
      els.settingsStudySummary.textContent = stages + ' revision ' + (stages === 1 ? 'stage' : 'stages') +
        ' · ' + subjects + (subjects === 1 ? ' subject' : ' subjects');
      els.settingsRemindersSummary.textContent = reminders.enabled
        ? reminders.times.length + (reminders.times.length === 1 ? ' reminder time' : ' reminder times')
        : 'Daily reminders off';
      els.settingsBackupSummary.textContent = drive && drive.connected ? 'Google Drive connected' : 'Google Drive not connected';
    }

    function showSettingsPage(page) {
      state.settingsPage = page;
      els.settingsButtons.forEach(function (button) {
        var active = button.dataset.settingsPage === page;
        document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
        if (active) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    }

    function openSettingsPage(page, trigger) {
      if (!els.settingsLayout.hasAttribute('data-open') || state.settingsPage !== page) rememberRoute(trigger);
      showSettingsPage(page);
      els.settingsLayout.setAttribute('data-open', '');
      var heading = document.getElementById('settings-' + page + '-title');
      heading.focus();
      window.scrollTo(0, 0);
    }

    function renderPwaControls() {
      var info = window.SSC_APP_INFO;
      var pwa = window.__SSC_PWA__;
      var hasUpdate = pwa && typeof pwa.isUpdateAvailable === 'function' && pwa.isUpdateAvailable();
      if (info && els.settingsVersionSummary) {
        els.settingsVersionSummary.textContent = 'v' + info.version + ' · Build ' + info.build + (hasUpdate ? ' · Update available' : '');
      }
      if (els.appUpdateStatus && els.btnCheckUpdates) {
        if (hasUpdate) {
          els.appUpdateStatus.textContent = 'New update available! Tap Update Now to load the latest build.';
          els.btnCheckUpdates.textContent = 'Update Now';
          els.btnCheckUpdates.classList.remove('btn-secondary');
          els.btnCheckUpdates.classList.add('btn-primary');
        } else {
          els.appUpdateStatus.textContent = 'Up to date on this device.';
          els.btnCheckUpdates.textContent = 'Check for Updates';
          els.btnCheckUpdates.classList.remove('btn-primary');
          els.btnCheckUpdates.classList.add('btn-secondary');
        }
      }
      if (els.installAppStatus && els.btnInstallApp) {
        var standalone = pwa && typeof pwa.isStandalone === 'function' && pwa.isStandalone();
        var canInstall = pwa && typeof pwa.canInstall === 'function' && pwa.canInstall();
        if (standalone) {
          els.installAppStatus.textContent = 'Installed as an app on this device.';
          els.btnInstallApp.classList.add('hidden');
        } else if (canInstall) {
          els.installAppStatus.textContent = 'Install Revise X on your home screen for quick offline access.';
          els.btnInstallApp.classList.remove('hidden');
        } else if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
          els.installAppStatus.textContent = 'In Safari, tap Share and choose Add to Home Screen to install on your phone.';
          els.btnInstallApp.classList.add('hidden');
        } else {
          els.installAppStatus.textContent = 'Use your browser menu (Install app / Add to Home screen) to install on your phone.';
          els.btnInstallApp.classList.add('hidden');
        }
      }
    }

    function renderAppInfo() {
      var info = window.SSC_APP_INFO;
      if (!info) return;
      if (els.appVersionText) els.appVersionText.textContent = 'v' + (info.version || '1.0.0');
      if (els.appBuildText) els.appBuildText.textContent = '#' + (info.build || 1);
      if (els.appUpdatedText) {
        els.appUpdatedText.textContent = info.updatedAt ? formatSyncTime(info.updatedAt) : '—';
      }
      renderPwaControls();
      if (els.releaseHistory.childElementCount > 0) return;

      var releases = window.SSC_RELEASES || [];
      var groups = new Map();
      releases.forEach(function (release) {
        if (!groups.has(release.version)) groups.set(release.version, []);
        groups.get(release.version).push(release);
      });
      groups.forEach(function (builds, version) {
        var section = document.createElement('details');
        section.className = 'panel-card release-version';
        section.open = version === info.version;
        var heading = document.createElement('summary');
        heading.className = 'release-version-summary';
        heading.textContent = 'Version ' + version + ' (' + builds.length + ' ' + (builds.length === 1 ? 'build' : 'builds') + ')';
        section.appendChild(heading);
        builds.forEach(function (release) {
          var build = document.createElement('details');
          build.className = 'release-build';
          build.open = release.build === info.build && release.version === info.version;
          var summary = document.createElement('summary');
          summary.textContent = 'Build ' + release.build + (build.open ? ' · Installed' : '');
          build.appendChild(summary);
          var list = document.createElement('ul');
          release.changes.forEach(function (change) {
            var item = document.createElement('li');
            item.textContent = change;
            list.appendChild(item);
          });
          build.appendChild(list);
          section.appendChild(build);
        });
        els.releaseHistory.appendChild(section);
      });
    }

    // ---------------- Confirmation Modal ----------------
    function openConfirmModal(title, message, okLabel, onConfirm, primaryAction) {
      els.confirmTitle.textContent = title;
      els.confirmMessage.textContent = message;
      els.btnConfirmOk.textContent = okLabel || 'Confirm';
      els.btnConfirmOk.classList.toggle('btn-primary', Boolean(primaryAction));
      els.btnConfirmOk.classList.toggle('btn-danger', !primaryAction);
      state.confirmAction = onConfirm;
      openModal(els.modalConfirm);
    }

    // ---------------- Event Binding ----------------
    function bindEvents() {
      els.settingsButtons.forEach(function (button) {
        button.addEventListener('click', function () { openSettingsPage(button.dataset.settingsPage, button); });
      });
      els.btnAllSettings.addEventListener('click', function () {
        var route = backStack[backStack.length - 1];
        if (route && route.view === 'settings' && !route.settingsOpen) {
          goBackInApp();
        } else {
          els.settingsLayout.removeAttribute('data-open');
          els.settingsLayout.querySelector('[aria-current="true"]').focus();
          window.scrollTo(0, 0);
        }
      });
      window.addEventListener('popstate', function () {
        if (retiringBackEntry) {
          retiringBackEntry = false;
          syncBackEntry();
        } else if (!(window.history.state && window.history.state.sscBack)) goBackInApp();
      });

      els.examDateForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var date = els.inputExamDate.value;
        var name = els.inputExamName ? els.inputExamName.value.trim() : '';
        if (!DateUtils.parseISO(date) || DateUtils.compareISO(date, DateUtils.getTodayISO()) < 0) {
          showToast('Choose an exam date that is today or later.');
          els.inputExamDate.focus();
          return;
        }
        var currentList = getExamDatesList().slice();
        currentList.push({
          id: 'exam_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
          name: name || 'Exam',
          date: date
        });
        store.updateStudyPreferences({ examDates: currentList }).then(function () {
          setSettingsDraft('examDateDraft', null);
          els.inputExamDate.value = '';
          if (els.inputExamName) els.inputExamName.value = '';
          renderExamDateSetting();
          renderActiveView();
          showToast('Exam date added');
        }).catch(function () { showToast('Unable to save the exam date on this device'); });
      });
      if (els.settingsExamsList) {
        els.settingsExamsList.addEventListener('click', function (event) {
          var removeBtn = event.target.closest('[data-remove-exam-id]');
          if (!removeBtn) return;
          var removeId = removeBtn.getAttribute('data-remove-exam-id');
          var nextList = getExamDatesList().filter(function (ex) { return ex.id !== removeId; });
          store.updateStudyPreferences({ examDates: nextList }).then(function () {
            renderExamDateSetting();
            renderActiveView();
            showToast('Exam removed');
          }).catch(function () { showToast('Unable to remove the exam date on this device'); });
        });
      }
      els.inputExamDate.addEventListener('input', function () {
        setSettingsDraft('examDateDraft', els.inputExamDate.value);
      });
      els.btnClearExamDate.addEventListener('click', function () {
        var draft = state.examDateDraft;
        store.updateStudyPreferences({ examDates: [] }).then(function () {
          if (state.examDateDraft === draft) setSettingsDraft('examDateDraft', null);
          renderExamDateSetting();
          renderActiveView();
          els.inputExamDate.focus();
        }).catch(function () { showToast('Unable to remove the exam dates on this device'); });
      });

      els.statsPeriodButtons.forEach(function (button) {
        button.addEventListener('click', function () {
          state.statsPeriod = button.dataset.statsPeriod;
          syncStatsPeriodButtons();
          renderStats();
        });
      });
      els.statsContainer.addEventListener('click', function (event) {
        if (event.target.closest('#btn-open-progression')) {
          openProgressionModal();
          return;
        }
        var button = event.target.closest('[data-stats-subject]');
        if (!button) return;
        rememberRoute(button);
        state.statsSubject = button.dataset.statsSubject;
        state.subjectRecordsLimit = SUBJECT_RECORDS_PAGE_SIZE;
        els.subjectRecordSearch.value = '';
        els.subjectRecordStatus.value = 'all';
        els.subjectRecordSort.value = 'recent';
        renderStats();
        window.scrollTo(0, 0);
        els.subjectStatsTitle.focus({ preventScroll: true });
      });
      els.btnSubjectStatsBack.addEventListener('click', function () {
        var route = backStack[backStack.length - 1];
        if (route && route.view === 'stats' && route.subject === null) {
          goBackInApp();
        } else {
          var subject = state.statsSubject;
          state.statsSubject = null;
          renderStats();
          var card = findSubjectCard(subject);
          if (card) card.focus();
        }
      });
      function applySubjectRecordControls() {
        state.subjectRecordsLimit = SUBJECT_RECORDS_PAGE_SIZE;
        renderSubjectRecords();
      }
      els.subjectRecordSearch.addEventListener('input', applySubjectRecordControls);
      els.subjectRecordStatus.addEventListener('change', applySubjectRecordControls);
      els.subjectRecordSort.addEventListener('change', applySubjectRecordControls);
      els.btnSubjectRecordsMore.addEventListener('click', function () {
        var previousCount = state.subjectRecordsLimit;
        state.subjectRecordsLimit += SUBJECT_RECORDS_PAGE_SIZE;
        renderSubjectRecords();
        var next = els.subjectRecords.querySelectorAll('[data-open-detail]')[previousCount];
        (next || els.subjectStatsTitle).focus();
      });
      if (els.btnTimelineNudge) {
        els.btnTimelineNudge.addEventListener('click', openProgressionModal);
      }
      if (els.sidebarItems) {
        els.sidebarItems.forEach(function (btn) {
          btn.addEventListener('click', function () {
            var targetView = btn.dataset.sidebarView;
            if (targetView === 'timeline') {
              state.selectedDate = DateUtils.getTodayISO();
            }
            switchView(targetView);
          });
        });
      }
      if (els.btnSidebarCalendar) {
        els.btnSidebarCalendar.addEventListener('click', openCalendarModal);
      }
      if (els.btnSidebarProgression) {
        els.btnSidebarProgression.addEventListener('click', openProgressionModal);
      }
      if (els.btnDesktopHeroAdd) {
        els.btnDesktopHeroAdd.addEventListener('click', function () { openAddEntryModal(); });
      }
      if (els.btnDesktopSync && els.btnHeaderSync) {
        els.btnDesktopSync.addEventListener('click', function () { els.btnHeaderSync.click(); });
      }
      if (els.btnDesktopPrevDay) {
        els.btnDesktopPrevDay.addEventListener('click', function () { shiftSelectedDate(-1); });
      }
      if (els.btnDesktopNextDay) {
        els.btnDesktopNextDay.addEventListener('click', function () { shiftSelectedDate(1); });
      }
      if (els.btnDesktopPickDate) {
        els.btnDesktopPickDate.addEventListener('click', function () { els.btnCenterDate.click(); });
      }
      if (els.desktopKpiGrid) {
        els.desktopKpiGrid.addEventListener('click', function (e) {
          var btn = e.target.closest('[data-kpi-action]');
          if (!btn) return;
          var action = btn.dataset.kpiAction;
          if (action === 'exam') {
            openSettingsPage('study', els.inputExamDate);
          } else if (action === 'overdue' && els.overdueSection) {
            if (!state.overdueExpanded && els.btnToggleOverdue) {
              els.btnToggleOverdue.click();
            }
            els.overdueSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
      if (els.btnMobilePrevDay) {
        els.btnMobilePrevDay.addEventListener('click', function () { shiftSelectedDate(-1); });
      }
      if (els.btnMobileNextDay) {
        els.btnMobileNextDay.addEventListener('click', function () { shiftSelectedDate(1); });
      }
      if (els.btnMobilePickDate) {
        els.btnMobilePickDate.addEventListener('click', function () { els.btnCenterDate.click(); });
      }
      if (els.btnMobileExamPill) {
        els.btnMobileExamPill.addEventListener('click', function () {
          openSettingsPage('study', els.inputExamDate);
        });
      }
      if (els.mobileKpiGrid) {
        els.mobileKpiGrid.addEventListener('click', function (e) {
          if (e.target.closest('[data-mobile-kpi="overdue"]') && els.overdueSection) {
            if (!state.overdueExpanded && els.btnToggleOverdue) {
              els.btnToggleOverdue.click();
            }
            els.overdueSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
      if (els.mobileSessionBanner) {
        els.mobileSessionBanner.addEventListener('click', function (e) {
          if (e.target.closest('#btn-mobile-start-review') && els.btnStartReview) {
            els.btnStartReview.click();
          } else if (e.target.closest('#btn-mobile-banner-add')) {
            openAddEntryModal();
          }
        });
      }
      if (els.desktopSessionBanner) {
        els.desktopSessionBanner.addEventListener('click', function (e) {
          if (e.target.closest('#btn-desktop-start-review') && els.btnStartReview) {
            els.btnStartReview.click();
          } else if (e.target.closest('#btn-desktop-banner-add')) {
            openAddEntryModal();
          }
        });
      }
      els.btnStartReview.addEventListener('click', function () {
        var items = store.getRevisionsDueForDate(state.selectedDate).filter(function (item) { return !item.revision.completed; });
        startFocusReview(items);
      });
      els.btnStartSubjectReview.addEventListener('click', function () {
        var items = store.getSubjectDetails(state.statsSubject).reviewItems;
        startFocusReview(items.slice(0, SUBJECT_REVIEW_LIMIT), state.statsSubject);
      });
      [els.btnReviewSkip, els.btnReviewComplete].forEach(function (button) {
        button.addEventListener('pointerdown', function () {
          state.reviewActionKey = state.reviewDisplayedKey;
        });
        button.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' || event.key === ' ') {
            if (event.repeat) {
              event.preventDefault();
              return;
            }
            state.reviewActionKey = state.reviewDisplayedKey;
          }
        });
        button.addEventListener('pointercancel', function () {
          state.reviewActionKey = null;
        });
      });

      function currentReviewAction() {
        var armedKey = state.reviewActionKey;
        state.reviewActionKey = null;
        if (state.reviewGeneration !== reviewGeneration()) return null;
        return (!armedKey || armedKey === state.reviewDisplayedKey) && state.reviewQueue[0];
      }

      els.btnReviewSkip.addEventListener('click', function () {
        if (!currentReviewAction()) return;
        state.reviewSkipped += 1;
        state.reviewQueue.shift();
        renderFocusReview();
      });
      els.btnReviewComplete.addEventListener('click', function () {
        var item = currentReviewAction();
        if (!item) return;
        var entry = store.getEntryById(item.id);
        var revisionIndex = entry ? entry.revisions.findIndex(function (revision) {
          return revision.label === item.stage && revision.dueDate === item.dueDate && !revision.completed;
        }) : -1;
        if (revisionIndex !== -1) {
          var prevGamiReview = store.getGamificationStats();
          state.reviewCompleted += 1;
          store.toggleRevision(item.id, revisionIndex, true);
          notifyProgressionDelta(prevGamiReview, store.getGamificationStats(), item.stage + ' completed');
          return;
        }
        renderFocusReview();
      });
      els.btnDetailPin.addEventListener('click', function () {
        var id = state.detailEntryId;
        if (!store.getEntryById(id)) return;
        var pins = new Set(store.getStudyPreferences().pins);
        if (pins.has(id)) pins.delete(id);
        else pins.add(id);
        store.updateStudyPreferences({ pins: Array.from(pins) }).then(function () {
          if (state.detailEntryId === id) renderDetailModal(id);
        }).catch(function () { showToast('Unable to save the pin on this device'); });
      });
      els.btnSearchPinned.addEventListener('click', function () {
        state.searchPinned = !state.searchPinned;
        state.searchLimit = 50;
        renderSearch();
      });

      // Bottom Nav
      els.navItems.forEach(function (btn) {
        btn.addEventListener('click', function () {
          switchView(btn.dataset.view);
        });
      });

      // Header Date Actions
      els.btnJumpToday.addEventListener('click', function () {
        setSelectedDate(DateUtils.getTodayISO());
      });
      els.btnOpenCalendar.addEventListener('click', openCalendarModal);
      els.btnGoToDate.addEventListener('click', openGotoDateModal);
      els.btnCenterDate.addEventListener('click', openGotoDateModal);

      // Day arrows
      els.btnPrevDay.addEventListener('click', function () {
        shiftSelectedDate(-1);
      });
      els.btnNextDay.addEventListener('click', function () {
        shiftSelectedDate(1);
      });

      // Touch Swipe on Timeline
      var touchStartX = 0;
      var touchStartY = 0;
      var touchTracking = false;

      els.timelineSwipeArea.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchTracking = true;
      }, { passive: true });

      els.timelineSwipeArea.addEventListener('touchend', function (e) {
        if (!touchTracking || e.changedTouches.length !== 1) return;
        touchTracking = false;
        var dx = e.changedTouches[0].clientX - touchStartX;
        var dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          if (dx < 0) {
            shiftSelectedDate(1); // Swipe left -> next day
          } else {
            shiftSelectedDate(-1); // Swipe right -> previous day
          }
        }
      }, { passive: true });

      // Add Study Entry Triggers
      els.btnFabAdd.addEventListener('click', function () {
        openAddEntryModal(state.selectedDate);
      });
      if (els.btnDesktopAdd) {
        els.btnDesktopAdd.addEventListener('click', function () {
          openAddEntryModal(state.selectedDate);
        });
      }
      els.btnAddForDay.addEventListener('click', function () {
        openAddEntryModal(state.selectedDate);
      });

      if (els.btnResumeDraft) {
        els.btnResumeDraft.addEventListener('click', function () {
          var d = state.pendingDraftDate ? state.entryDrafts[state.pendingDraftDate] : null;
          if (!d) return;
          setEntryModalSubject(d.subject || store.getSubjects()[0] || 'Maths');
          els.entryTopicInput.value = d.topic || '';
          els.entryQuestionsInput.value = d.questions || '';
          els.entryDateInput.value = d.studyDate || state.selectedDate;
          updateEntrySchedulePreview();
          state.pendingDraftDate = null;
          if (els.entryDraftBanner) els.entryDraftBanner.classList.add('hidden');
          els.entryTopicInput.focus();
        });
      }

      if (els.btnDiscardDraft) {
        els.btnDiscardDraft.addEventListener('click', function () {
          if (state.pendingDraftDate) {
            delete state.entryDrafts[state.pendingDraftDate];
            state.pendingDraftDate = null;
            persistSessionDrafts();
          }
          if (els.entryDraftBanner) els.entryDraftBanner.classList.add('hidden');
          els.entryTopicInput.focus();
        });
      }

      // Entry Modal Subject Picker & Draft Preservation
      els.entrySubjectPicker.addEventListener('click', function (e) {
        var btn = e.target.closest('.subject-option');
        if (!btn) return;
        setEntryModalSubject(btn.dataset.subject);
        saveAddEntryDraft();
      });

      els.entryTopicInput.addEventListener('input', saveAddEntryDraft);
      els.entryQuestionsInput.addEventListener('input', saveAddEntryDraft);
      els.entryDateInput.addEventListener('input', function () {
        updateEntrySchedulePreview();
        saveAddEntryDraft();
      });
      els.entryDateInput.addEventListener('change', function () {
        updateEntrySchedulePreview();
        saveAddEntryDraft();
      });

      // Entry Form Submit
      els.entryForm.addEventListener('submit', function (e) {
        e.preventDefault();
        els.entryFormError.classList.add('hidden');

        var entryId = els.entryIdInput.value;
        var payload = {
          subject: state.entryModalSubject,
          topic: els.entryTopicInput.value,
          questions: els.entryQuestionsInput.value,
          studyDate: els.entryDateInput.value
        };

        try {
          if (entryId) {
            store.updateEntry(entryId, payload);
            showToast('Study entry updated');
          } else {
            var prevGamiAdd = store.getGamificationStats();
            store.addEntry(payload);
            delete state.entryDrafts[payload.studyDate];
            persistSessionDrafts();
            state.selectedDate = payload.studyDate;
            notifyProgressionDelta(prevGamiAdd, store.getGamificationStats(), 'Study entry saved');
          }
          closeModal(els.modalEntry);
          renderActiveView();
        } catch (err) {
          els.entryFormError.textContent = err.message || 'Could not save entry.';
          els.entryFormError.classList.remove('hidden');
        }
      });

      // Delegated clicks across main content and detail modal
      document.addEventListener('click', function (e) {
        // Close modal buttons
        var closeBtn = e.target.closest('[data-close-modal]');
        if (closeBtn) {
          var targetId = closeBtn.getAttribute('data-close-modal');
          var targetModal = document.getElementById(targetId);
          if (targetModal) closeModal(targetModal);
          return;
        }

        // Backdrop click closes modal
        if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
          closeModal(e.target);
          return;
        }

        // Toggle Revision Completion (preserving keyboard focus)
        var toggleBtn = e.target.closest('[data-toggle-rev]');
        if (toggleBtn) {
          e.stopPropagation();
          var entryId = toggleBtn.getAttribute('data-toggle-rev');
          var revIndex = parseInt(toggleBtn.getAttribute('data-rev-index'), 10);
          var containerEl = toggleBtn.closest('#detail-modal-body, #overdue-container, #revisions-due-container');
          try {
            var prevGamiToggle = store.getGamificationStats();
            var updatedRev = store.toggleRevision(entryId, revIndex);
            var revMsg = updatedRev.completed ? updatedRev.label + ' marked completed' : updatedRev.label + ' marked pending';
            if (updatedRev.completed) {
              notifyProgressionDelta(prevGamiToggle, store.getGamificationStats(), revMsg);
            } else {
              showToast(revMsg);
            }
            if (containerEl) {
              var selector = '[data-toggle-rev="' + entryId + '"][data-rev-index="' + revIndex + '"]';
              var nextBtn = containerEl.querySelector(selector);
              if (nextBtn) {
                nextBtn.focus();
              } else if (containerEl.id === 'overdue-container') {
                var sectionVisible = els.overdueSection && !els.overdueSection.classList.contains('hidden');
                var firstOverdue = sectionVisible ? containerEl.querySelector('[data-toggle-rev]') : null;
                if (firstOverdue && firstOverdue.offsetParent !== null) {
                  firstOverdue.focus();
                } else {
                  var fallbackFocus = document.getElementById('btn-add-for-day') || els.btnNextDay;
                  if (fallbackFocus) fallbackFocus.focus();
                }
              }
            }
          } catch (err) {
            showToast(err.message);
          }
          return;
        }

        // Jump to Date in Timeline
        var jumpBtn = e.target.closest('[data-jump-date]');
        if (jumpBtn) {
          e.stopPropagation();
          var targetDate = jumpBtn.getAttribute('data-jump-date');
          closeModal(els.modalDetail);
          setSelectedDate(targetDate);
          return;
        }

        // Open Topic Detail
        var detailTrigger = e.target.closest('[data-open-detail]');
        if (detailTrigger) {
          var id = detailTrigger.getAttribute('data-open-detail');
          openDetailModal(id);
          return;
        }

        // Toggle Completed Revisions Group
        if (e.target && e.target.id === 'btn-toggle-completed') {
          state.completedExpanded = !state.completedExpanded;
          renderRevisionsDueSection();
          var toggleCompBtn = document.getElementById('btn-toggle-completed');
          if (toggleCompBtn) toggleCompBtn.focus();
          return;
        }

        // Overdue Load More (preserving keyboard focus)
        if (e.target && e.target.id === 'btn-overdue-load-more') {
          var prevOverdueCount = els.overdueContainer.querySelectorAll('.revision-card').length;
          state.overdueLimit += 30;
          renderOverdueSection(DateUtils.getTodayISO());
          var overdueTitles = els.overdueContainer.querySelectorAll('.revision-title-btn');
          if (overdueTitles[prevOverdueCount]) {
            overdueTitles[prevOverdueCount].focus();
          }
          return;
        }

        // Search Load More (preserving keyboard focus)
        if (e.target && e.target.id === 'btn-search-load-more') {
          var prevCount = els.searchResultsContainer.querySelectorAll('.entry-card').length;
          state.searchLimit += 50;
          renderSearch();
          var titleBtns = els.searchResultsContainer.querySelectorAll('.entry-card-title-btn');
          if (titleBtns[prevCount]) {
            titleBtns[prevCount].focus();
          }
          return;
        }

        // Calendar Date Pick
        var calCell = e.target.closest('[data-cal-date]');
        if (calCell) {
          var iso = calCell.getAttribute('data-cal-date');
          closeModal(els.modalCalendar);
          setSelectedDate(iso);
        }
      });

      // Detail Modal Edit & Delete
      els.btnDetailEdit.addEventListener('click', function () {
        if (!state.detailEntryId) return;
        var id = state.detailEntryId;
        closeModal(els.modalDetail);
        openEditEntryModal(id);
      });

      els.btnDetailDelete.addEventListener('click', function () {
        if (!state.detailEntryId) return;
        var entry = store.getEntryById(state.detailEntryId);
        if (!entry) return;
        openConfirmModal(
          'Delete Study Entry',
          'Delete "' + entry.topic + '" (' + entry.subject + ', ' + DateUtils.formatDDMMYYYY(entry.studyDate) + ')? All its revision records will be permanently removed.',
          'Delete Entry',
          function () {
            store.deleteEntry(entry.id);
            state.detailEntryId = null;
            closeModal(els.modalDetail);
            showToast('Study entry deleted');
          }
        );
      });

      // Calendar Controls
      els.btnCalPrevMonth.addEventListener('click', function () {
        shiftCalendarMonth(-1);
      });
      els.btnCalNextMonth.addEventListener('click', function () {
        shiftCalendarMonth(1);
      });
      els.btnCalToday.addEventListener('click', function () {
        closeModal(els.modalCalendar);
        setSelectedDate(DateUtils.getTodayISO());
      });

      // Go To Date Modal Controls
      els.gotoMonthSelect.addEventListener('change', function () {
        refreshGotoDayOptions();
      });
      els.gotoYearSelect.addEventListener('change', function () {
        refreshGotoDayOptions();
      });
      els.btnGotoToday.addEventListener('click', function () {
        closeModal(els.modalGotoDate);
        setSelectedDate(DateUtils.getTodayISO());
      });
      els.gotoDateForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var y = parseInt(els.gotoYearSelect.value, 10);
        var m = parseInt(els.gotoMonthSelect.value, 10);
        var d = parseInt(els.gotoDaySelect.value, 10);
        var iso = DateUtils.toISO(y, m, d);
        if (DateUtils.parseISO(iso)) {
          closeModal(els.modalGotoDate);
          setSelectedDate(iso);
        }
      });

      // Confirmation Ok
      els.btnConfirmOk.addEventListener('click', function () {
        var fn = state.confirmAction;
        state.confirmAction = null;
        closeModal(els.modalConfirm);
        if (typeof fn === 'function') fn();
      });

      if (els.btnToggleOverdue) {
        els.btnToggleOverdue.addEventListener('click', function () {
          state.overdueExpanded = !state.overdueExpanded;
          renderOverdueSection(DateUtils.getTodayISO());
        });
      }

      // Search Controls
      els.searchQueryInput.addEventListener('input', function () {
        state.searchQuery = els.searchQueryInput.value;
        state.searchLimit = 50;
        renderSearch();
      });
      els.btnClearSearchQuery.addEventListener('click', function () {
        state.searchQuery = '';
        els.searchQueryInput.value = '';
        state.searchLimit = 50;
        renderSearch();
      });
      els.searchSubjectChips.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip');
        if (!chip) return;
        var chosenSubject = chip.dataset.subject;
        state.searchSubject = chosenSubject;
        state.searchLimit = 50;
        renderSearch();
        var nextChip = els.searchSubjectChips.querySelector('[data-subject="' + chosenSubject.replace(/"/g, '\\"') + '"]');
        if (nextChip) nextChip.focus();
      });
      els.searchDateInput.addEventListener('change', function () {
        state.searchDateISO = els.searchDateInput.value;
        state.searchLimit = 50;
        renderSearch();
      });
      els.btnClearSearchDate.addEventListener('click', function () {
        state.searchDateISO = '';
        els.searchDateInput.value = '';
        syncDateDisplay(els.searchDateInput);
        renderSearch();
      });

      // Settings Controls
      function saveIntervalsWithPreview(values) {
        var applyExisting = els.chkApplyExistingPending.checked;
        function save() {
          store.updateIntervals(values, applyExisting);
          setSettingsDraft('intervalDraft', null);
          els.chkApplyExistingPending.checked = false;
          els.btnDiscardIntervalDraft.classList.add('hidden');
          renderIntervalsInputs(store.getIntervals());
          renderSettingsSummaries();
          showToast('Revision schedule saved');
        }
        try {
          if (!applyExisting) {
            save();
            return;
          }
          var preview = store.previewIntervalChanges(values);
          var changes = [];
          if (preview.moved) changes.push(preview.moved + ' moved');
          if (preview.added) changes.push(preview.added + ' added');
          if (preview.removed) changes.push(preview.removed + ' removed');
          openConfirmModal(
            'Update existing pending revisions',
            changes.length ? 'Pending revisions: ' + changes.join(', ') + '. Completed revisions keep their dates.'
              : 'No existing pending revisions will change.',
            'Apply schedule',
            function () {
              var latest = store.previewIntervalChanges(values);
              if (latest.moved !== preview.moved || latest.added !== preview.added ||
                  latest.removed !== preview.removed) {
                saveIntervalsWithPreview(values);
                return;
              }
              save();
            },
            true
          );
        } catch (err) {
          showToast(err.message);
        }
      }

      function readDraftIntervals() {
        var inputs = els.intervalsInputsGrid.querySelectorAll('input[data-interval-index]');
        return Array.prototype.map.call(inputs, function (inp, idx) {
          return { label: 'R' + (idx + 1), days: inp.value };
        });
      }

      function rememberIntervalDraft() {
        setSettingsDraft('intervalDraft', {
          values: readDraftIntervals(),
          applyExisting: els.chkApplyExistingPending.checked
        });
        els.btnDiscardIntervalDraft.classList.remove('hidden');
      }

      els.intervalsForm.addEventListener('input', rememberIntervalDraft);
      els.btnDiscardIntervalDraft.addEventListener('click', function () {
        setSettingsDraft('intervalDraft', null);
        els.chkApplyExistingPending.checked = false;
        renderIntervalsInputs(store.getIntervals());
        els.btnDiscardIntervalDraft.classList.add('hidden');
        els.intervalsInputsGrid.querySelector('input').focus();
      });

      if (els.btnAddInterval) {
        els.btnAddInterval.addEventListener('click', function () {
          var draft = readDraftIntervals();
          if (draft.length >= 20) {
            showToast('Maximum 20 revision intervals allowed');
            return;
          }
          var lastDays = draft.length > 0 ? Number(draft[draft.length - 1].days) : 0;
          var nextDays = lastDays < 30 ? Math.max(lastDays + 1, lastDays * 2) : Math.min(3650, lastDays + 30);
          if (nextDays <= lastDays) nextDays = Math.min(3650, lastDays + 1);
          draft.push({ label: 'R' + (draft.length + 1), days: nextDays });
          renderIntervalsInputs(draft);
          rememberIntervalDraft();
        });
      }

      els.intervalsInputsGrid.addEventListener('click', function (e) {
        var removeBtn = e.target.closest('[data-remove-interval]');
        if (!removeBtn) return;
        var idx = parseInt(removeBtn.dataset.removeInterval, 10);
        var draft = readDraftIntervals();
        if (draft.length <= 1) {
          showToast('At least one revision interval is required');
          return;
        }
        draft.splice(idx, 1);
        draft = draft.map(function (it, i) { return { label: 'R' + (i + 1), days: it.days }; });
        renderIntervalsInputs(draft);
        rememberIntervalDraft();
      });

      els.intervalsForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var inputs = els.intervalsInputsGrid.querySelectorAll('input[data-interval-index]');
        var values = Array.prototype.map.call(inputs, function (inp) {
          return parseInt(inp.value, 10);
        });
        saveIntervalsWithPreview(values);
      });

      els.btnResetIntervals.addEventListener('click', function () {
        renderIntervalsInputs(store.DEFAULT_INTERVALS);
        rememberIntervalDraft();
        els.intervalsInputsGrid.querySelector('input').focus();
        showToast('Default intervals loaded. Save intervals to apply them.');
      });

      if (els.timelineSubjectChips) {
        els.timelineSubjectChips.addEventListener('click', function (e) {
          var chip = e.target.closest('.chip');
          if (!chip) return;
          var chosen = chip.dataset.subject;
          state.timelineSubject = chosen;
          renderTimeline();
          var nextChip = els.timelineSubjectChips.querySelector('[data-subject="' + chosen.replace(/"/g, '\\"') + '"]');
          if (nextChip) nextChip.focus();
        });
      }

      if (els.statsSubjectChips) {
        els.statsSubjectChips.addEventListener('click', function (e) {
          var chip = e.target.closest('.chip');
          if (!chip) return;
          var chosen = chip.dataset.subject;
          state.statsSubject = chosen === '__ALL__' ? null : chosen;
          renderStats();
          var nextChip = els.statsSubjectChips.querySelector('[data-subject="' + chosen.replace(/"/g, '\\"') + '"]');
          if (nextChip) nextChip.focus();
        });
      }

      if (els.settingsSubjectsList) {
        els.settingsSubjectsList.addEventListener('click', function (e) {
          var upBtn = e.target.closest('[data-move-subject-up]');
          if (upBtn) {
            var idx = parseInt(upBtn.dataset.moveSubjectUp, 10);
            if (!isNaN(idx) && idx > 0) {
              store.moveSubject(idx, idx - 1);
              renderSettingsSubjects();
              var nextFocus = els.settingsSubjectsList.querySelector('[data-move-subject-up="' + (idx - 1) + '"]') ||
                els.settingsSubjectsList.querySelector('[data-move-subject-down="' + (idx - 1) + '"]');
              if (nextFocus) nextFocus.focus();
            }
            return;
          }

          var downBtn = e.target.closest('[data-move-subject-down]');
          if (downBtn) {
            var dIdx = parseInt(downBtn.dataset.moveSubjectDown, 10);
            var listLen = store.getSubjects().length;
            if (!isNaN(dIdx) && dIdx < listLen - 1) {
              store.moveSubject(dIdx, dIdx + 1);
              renderSettingsSubjects();
              var nextDown = els.settingsSubjectsList.querySelector('[data-move-subject-down="' + (dIdx + 1) + '"]') ||
                els.settingsSubjectsList.querySelector('[data-move-subject-up="' + (dIdx + 1) + '"]');
              if (nextDown) nextDown.focus();
            }
            return;
          }

          var btn = e.target.closest('[data-remove-subject]');
          if (!btn) return;
          var target = btn.dataset.removeSubject;
          var next = store.getSubjects().filter(function (s) { return s !== target; });
          if (next.length === 0) {
            showToast('Keep at least one subject');
            return;
          }
          store.updateSubjects(next);
          renderSettingsSubjects();
          showToast('Subject removed');
        });
      }

      if (els.btnAddSubject && els.inputNewSubject) {
        var handleAddSubject = function () {
          var val = els.inputNewSubject.value.trim();
          if (!val) {
            showToast('Enter a subject name');
            return;
          }
          var current = store.getSubjects();
          var exists = current.some(function (s) { return s.toLowerCase() === val.toLowerCase(); });
          if (exists) {
            showToast('Subject already exists');
            return;
          }
          if (current.length >= 12) {
            showToast('Maximum 12 subjects allowed');
            return;
          }
          current.push(val);
          store.updateSubjects(current);
          els.inputNewSubject.value = '';
          renderSettingsSubjects();
          showToast('Subject "' + val + '" added');
        };
        els.btnAddSubject.addEventListener('click', handleAddSubject);
        els.inputNewSubject.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleAddSubject();
          }
        });
      }

      if (els.btnResetSubjects) {
        els.btnResetSubjects.addEventListener('click', function () {
          store.resetSubjectsToDefault();
          renderSettingsSubjects();
          showToast('Subjects reset to defaults');
        });
      }

      function readDraftNotifTimes() {
        if (!els.notifTimesList) return ['09:00'];
        var inputs = els.notifTimesList.querySelectorAll('input[data-notif-time-index]');
        return Array.prototype.map.call(inputs, function (inp) {
          return inp.value;
        });
      }

      function rememberReminderDraft() {
        setSettingsDraft('reminderDraft', { enabled: els.chkNotifEnabled.checked, times: readDraftNotifTimes() });
        els.btnDiscardReminderDraft.classList.remove('hidden');
      }

      els.notificationsForm.addEventListener('input', rememberReminderDraft);
      els.btnDiscardReminderDraft.addEventListener('click', function () {
        setSettingsDraft('reminderDraft', null);
        renderNotificationSettings();
        els.chkNotifEnabled.focus();
      });

      if (els.btnAddNotifTime) {
        els.btnAddNotifTime.addEventListener('click', function () {
          var times = readDraftNotifTimes();
          if (times.length >= 10) {
            showToast('Maximum 10 reminder times allowed');
            return;
          }
          var presets = ['09:00', '14:00', '18:00', '21:00', '07:00', '12:00', '16:00', '20:00', '22:00', '08:00'];
          var next = presets.find(function (p) { return times.indexOf(p) === -1; }) || '12:00';
          times.push(next);
          renderNotifTimesInputs(times);
          rememberReminderDraft();
        });
      }

      if (els.notifTimesList) {
        els.notifTimesList.addEventListener('click', function (e) {
          var removeBtn = e.target.closest('[data-remove-notif-time]');
          if (!removeBtn) return;
          var idx = parseInt(removeBtn.dataset.removeNotifTime, 10);
          var times = readDraftNotifTimes();
          if (times.length <= 1) {
            showToast('At least one reminder time is required');
            return;
          }
          times.splice(idx, 1);
          renderNotifTimesInputs(times);
          rememberReminderDraft();
        });
      }

      if (els.notificationsForm) {
        els.notificationsForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var enabled = Boolean(els.chkNotifEnabled.checked);
          var times = readDraftNotifTimes();
          var submittedDraft = state.reminderDraft;

          if (enabled && notifier) {
            if (!notifier.isSupported()) {
              showToast('Notifications are not supported in this browser');
              els.chkNotifEnabled.checked = false;
              rememberReminderDraft();
              return;
            }
            notifier
              .requestPermission()
              .then(function (perm) {
                var allowed = perm === 'granted';
                var saved = store.updateNotificationSettings({ enabled: allowed, times: times });
                if (state.reminderDraft === submittedDraft) setSettingsDraft('reminderDraft', null);
                renderNotificationSettings();
                if (allowed) {
                  showToast('Daily reminders saved (' + saved.times.join(', ') + ')');
                  notifier.checkAndNotify();
                } else {
                  showToast('Notification permission was denied');
                }
              })
              .catch(function (err) {
                showToast((err && err.message) || 'Could not enable notifications');
              });
          } else {
            store.updateNotificationSettings({ enabled: false, times: times });
            setSettingsDraft('reminderDraft', null);
            renderNotificationSettings();
            showToast('Daily reminders disabled');
          }
        });
      }

      if (els.btnTestNotif) {
        els.btnTestNotif.addEventListener('click', function () {
          if (!notifier || !notifier.isSupported()) {
            showToast('Notifications are not supported in this browser');
            return;
          }
          notifier.requestPermission().then(function (perm) {
            renderNotificationSettings();
            if (perm !== 'granted') {
              showToast('Please allow notifications to test');
              return;
            }
            notifier.sendDueReminder(true).then(function (sent) {
              showToast(sent ? 'Test notification sent' : 'Notification could not be shown by this browser', sent ? 'success' : 'error');
            });
          });
        });
      }

      if (gdriveSync) {
        els.inputGDriveClientId.addEventListener('input', function () {
          setSettingsDraft('clientIdDraft', els.inputGDriveClientId.value);
        });
        if (els.btnSaveGDriveClientId) {
          els.btnSaveGDriveClientId.addEventListener('click', function () {
            setSettingsDraft('clientIdDraft', null);
            var val = els.inputGDriveClientId.value.trim();
            gdriveSync.setClientId(val);
            renderGDriveStatus();
            showToast(val ? 'Custom Google OAuth Client ID saved' : 'Custom Google OAuth Client ID cleared');
          });
        }

        if (els.btnGDriveConnect) {
          els.btnGDriveConnect.addEventListener('click', function () {
            if (!gdriveSync.getStatus().hasClientId) {
              var typed = els.inputGDriveClientId ? els.inputGDriveClientId.value.trim() : '';
              if (typed) {
                setSettingsDraft('clientIdDraft', null);
                gdriveSync.setClientId(typed);
              } else {
                showToast('Please enter your Google OAuth Client ID first');
                return;
              }
            }
            gdriveSync
              .connect()
              .then(function (res) {
                if (res && res.status === 'synced') {
                  showToast('Connected & synced with Google Drive');
                } else if (res && res.status === 'pending') {
                  showToast('Connected — newer local edits pending sync');
                } else if (res && res.status === 'conflict') {
                  showToast('Choose a backup to keep');
                } else if (res && res.skipped) {
                  showToast('Sync already in progress');
                } else if (res && res.offline) {
                  showToast('Offline — changes saved locally');
                }
              })
              .catch(function (err) {
                showToast((err && err.message) || 'Google Drive sign-in failed');
              });
          });
        }

        if (els.btnGDriveSyncNow) {
          els.btnGDriveSyncNow.addEventListener('click', function () {
            gdriveSync
              .syncNow(true)
              .then(function (res) {
                if (res && res.status === 'synced') {
                  showToast('Synced with Google Drive');
                } else if (res && res.status === 'pending') {
                  showToast('Uploaded — newer local edits pending sync');
                } else if (res && res.status === 'conflict') {
                  showToast('Choose a backup to keep');
                } else if (res && res.skipped) {
                  showToast('Sync already in progress');
                } else if (res && res.offline) {
                  showToast('Offline — changes saved locally');
                }
              })
              .catch(function (err) {
                showToast((err && err.message) || 'Sync failed');
              });
          });
        }

        els.gdriveConflictChoice.addEventListener('change', function () {
          renderReplacementChoices(gdriveSync.getStatus());
        });
        els.btnGDriveKeepBackup.addEventListener('click', function () {
          var key = els.gdriveConflictChoice.value;
          if (!key) return;
          openConfirmModal(
            'Keep this backup?',
            'This study log will replace the competing backups after sync. A recovery copy of your current study log will be saved on this device.',
            'Keep Backup',
            function () {
              gdriveSync.resolveConflict(key).then(function (res) {
                if (res.status === 'synced') showToast('Backup selected and synced');
                if (res.status === 'pending') showToast('Backup selected — newer local edits pending sync');
                if (res.status === 'conflict') showToast('Backups changed. Review the available choices.');
                if (res.skipped) showToast('Sync already in progress');
              }).catch(function (err) {
                showToast((err && err.message) || 'Could not sync the selected backup');
              });
            }
          );
        });

        if (els.btnGDriveDisconnect) {
          els.btnGDriveDisconnect.addEventListener('click', function () {
            openConfirmModal(
              'Disconnect Google Drive',
              'Your local study records will stay on this device, but automatic cloud backup will stop.',
              'Disconnect',
              function () {
                gdriveSync.disconnect();
                renderGDriveStatus();
                showToast('Disconnected from Google Drive');
              }
            );
          });
        }

        gdriveSync.subscribe(function (st) {
          renderHeaderSyncPill(st);
          if (state.activeView === 'settings') {
            renderGDriveStatus();
            renderSettingsSummaries();
          }
        });

        if (els.btnHeaderSync) {
          els.btnHeaderSync.addEventListener('click', function () {
            switchView('settings');
            openSettingsPage('backup');
          });
        }
        if (els.btnStripSync) {
          els.btnStripSync.addEventListener('click', function () {
            switchView('settings');
            openSettingsPage('backup');
          });
        }
        renderHeaderSyncPill(gdriveSync.getStatus());
      }

      window.addEventListener('ssc:storage-error', function (e) {
        var msg = (e && e.detail && e.detail.message) || 'Unable to save locally. Export a JSON backup to prevent data loss.';
        if (els.storageErrorText) els.storageErrorText.textContent = msg;
        if (els.storageErrorBanner) els.storageErrorBanner.classList.remove('hidden');
        showToast(msg);
      });

      window.addEventListener('ssc:storage-ok', function () {
        if (els.storageErrorBanner) els.storageErrorBanner.classList.add('hidden');
      });

      els.btnExportData.addEventListener('click', function () {
        var json = store.exportData();
        var blob = new Blob([json], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'ssc-revision-backup-' + DateUtils.getTodayISO() + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        var exportedAt = new Date().toISOString();
        try { window.localStorage.setItem(LAST_JSON_EXPORT_KEY, exportedAt); } catch (e) {}
        renderBackupTime(els.lastJsonExport, exportedAt, 'Never');
        showToast('Backup exported');
      });

      if (els.btnImportData) {
        els.btnImportData.addEventListener('click', function () {
          els.inputImportData.click();
        });
      }

      els.inputImportData.addEventListener('change', function () {
        var file = els.inputImportData.files && els.inputImportData.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var content = reader.result;
          els.inputImportData.value = '';
          try {
            var preview = store.validateBackup(content);
            var currentCount = store.getEntries().length;
            var restoresPreferences = Boolean(preview.payload.meta && preview.payload.meta.studyPreferences);
            var msg = 'Replace ' + currentCount + ' current topic(s) with ' +
              preview.summary.activeCount + ' topic(s) from "' + file.name +
              '"? This replaces the study log on devices connected to the same Drive backup after sync.' +
              (restoresPreferences ? ' Pinned topics and the exam date will also be restored on this device.' : '') +
              ' A recovery snapshot will be kept.';
            openConfirmModal(
              'Restore JSON Backup',
              msg,
              'Restore Backup',
              function () {
                store.importDataAsync(content)
                  .then(function () {
                    if (restoresPreferences) setSettingsDraft('examDateDraft', null);
                    renderActiveView();
                    showToast('Backup restored (' + preview.summary.activeCount + ' topics)');
                  })
                  .catch(function (err) {
                    showToast((err && err.message) || 'Import failed');
                  });
              }
            );
          } catch (err) {
            showToast(err.message || 'Invalid JSON backup');
          }
        };
        reader.readAsText(file);
      });

      if (els.btnRestoreRecovery) {
        els.btnRestoreRecovery.addEventListener('click', function () {
          openConfirmModal(
            'Restore Previous Snapshot',
            'Replace the current study log with the snapshot saved before your last import or Clear All? This change will also apply to devices connected to the same Drive backup after sync.',
            'Restore Snapshot',
            function () {
              var previousDate = store.getStudyPreferences().examDate;
              store.restoreRecoverySnapshotAsync().then(function () {
                if (store.getStudyPreferences().examDate !== previousDate) setSettingsDraft('examDateDraft', null);
                renderActiveView();
                showToast('Previous snapshot restored');
              }).catch(function (err) {
                showToast(err.message || 'Could not restore snapshot');
              });
            }
          );
        });
      }

      els.btnClearAllData.addEventListener('click', function () {
        openConfirmModal(
          'Clear All Study Data',
            'Clear the study log and reset revision intervals? You can restore the previous log from your local recovery snapshot. If Drive is connected, the cleared log will sync to the other devices on that backup.',
          'Clear All',
          function () {
            store.clearAllData();
            renderActiveView();
            showToast('All study data cleared');
          }
        );
      });

      // Keyboard shortcuts (Escape closes modals, Tab traps focus inside modal, Left/Right arrows navigate days)
      document.addEventListener('keydown', function (e) {
        if (isAnyModalOpen()) {
          if (e.key === 'Escape') {
            var activeModals = getOpenModals();
            closeModal(activeModals[activeModals.length - 1]);
            return;
          }
          if (e.key === 'Tab') {
            var openModals = getOpenModals();
            var topModal = openModals[openModals.length - 1];
            var focusables = getFocusableElements(topModal);
            if (focusables.length > 0) {
              var first = focusables[0];
              var last = focusables[focusables.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
              }
            }
          }
          return;
        }
        if (state.activeView !== 'timeline') return;
        var tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

        if (e.key === 'ArrowLeft') {
          shiftSelectedDate(-1);
        } else if (e.key === 'ArrowRight') {
          shiftSelectedDate(1);
        }
      });

      store.subscribe(function () {
        if (state.activeView === 'settings') {
          // Preserve unsaved form drafts in Settings; only update status indicators
          if (gdriveSync) {
            renderGDriveStatus();
          }
          renderSettingsSummaries();
          renderExamDateSetting();
          if (els.btnRestoreRecovery) {
            els.btnRestoreRecovery.classList.toggle('hidden', !store.hasRecoverySnapshot());
          }
          return;
        }
        renderActiveView();
      });
    }

    function init() {
      bindEvents();
      if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
      switchView('timeline');
      document.querySelector('.skip-link').addEventListener('click', function (event) {
        event.preventDefault();
        document.getElementById('main-content').focus();
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', sizeEntryEditor);
        window.visualViewport.addEventListener('scroll', sizeEntryEditor);
      }
      updateHeroSkyTheme();
      setInterval(updateHeroSkyTheme, 60000);
      syncAllDateDisplays();
      var dateInputs = document.querySelectorAll('.date-native-input');
      for (var di = 0; di < dateInputs.length; di++) {
        (function (inp) {
          inp.addEventListener('input', function () { syncDateDisplay(inp); });
          inp.addEventListener('change', function () { syncDateDisplay(inp); });
          inp.addEventListener('click', function () {
            try {
              if (typeof inp.showPicker === 'function') inp.showPicker();
            } catch (e) {}
          });
        })(dateInputs[di]);
      }
      renderPwaControls();
      window.addEventListener('ssc:pwa-state', renderPwaControls);
      if (els.btnCheckUpdates) {
        els.btnCheckUpdates.addEventListener('click', function () {
          var pwa = window.__SSC_PWA__;
          if (!pwa) return;
          if (pwa.isUpdateAvailable()) {
            pwa.applyUpdate();
            return;
          }
          els.btnCheckUpdates.disabled = true;
          els.btnCheckUpdates.textContent = 'Checking...';
          pwa.checkForUpdates().then(function (result) {
            renderPwaControls();
            if (result && result.status === 'update-available') {
              showToast('New update available! Tap Update Now.', 'info');
            } else if (result && result.status === 'offline') {
              showToast('You are offline. Connect to check for updates.', 'info');
            } else {
              showToast('You are on the latest build.', 'success');
            }
          }).finally(function () {
            els.btnCheckUpdates.disabled = false;
            renderPwaControls();
          });
        });
      }
      if (els.btnInstallApp) {
        els.btnInstallApp.addEventListener('click', function () {
          var pwa = window.__SSC_PWA__;
          if (!pwa || !pwa.canInstall()) return;
          pwa.promptInstall().then(function (choice) {
            if (choice && choice.outcome === 'accepted') {
              showToast('Installing Revise X...', 'success');
            }
            renderPwaControls();
          });
        });
      }
      refreshCountdownAtMidnight();
      window.addEventListener('focus', function () {
        updateHeroSkyTheme();
        refreshCountdownAtMidnight();
      });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          updateHeroSkyTheme();
          refreshCountdownAtMidnight();
        }
      });
    }

    return {
      init: init,
      setSelectedDate: setSelectedDate,
      switchView: switchView
    };
  }

  global.SSCUIFactory = {
    createUI: createUI
  };
})(window);
