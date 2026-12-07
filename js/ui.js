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

    var state = {
      activeView: 'timeline',
      selectedDate: DateUtils.getTodayISO(),
      calendarYear: 2026,
      calendarMonth: 12,
      detailEntryId: null,
      entryModalSubject: 'Maths',
      searchQuery: '',
      searchSubject: '__ALL__',
      searchDateISO: '',
      searchLimit: 50,
      overdueLimit: 30,
      overdueExpanded: false,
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
      studyLogCount: document.getElementById('study-log-count'),
      studyLogContainer: document.getElementById('study-log-container'),
      btnAddForDay: document.getElementById('btn-add-for-day'),
      revisionsDueCount: document.getElementById('revisions-due-count'),
      revisionsDueMeta: document.getElementById('revisions-due-meta'),
      revisionsDueContainer: document.getElementById('revisions-due-container'),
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

      // Stats
      statsContainer: document.getElementById('stats-container'),

      // Settings
      intervalsForm: document.getElementById('intervals-form'),
      intervalsInputsGrid: document.getElementById('intervals-inputs-grid'),
      btnAddInterval: document.getElementById('btn-add-interval'),
      chkApplyExistingPending: document.getElementById('chk-apply-existing-pending'),
      btnResetIntervals: document.getElementById('btn-reset-intervals'),
      settingsSubjectsList: document.getElementById('settings-subjects-list'),
      inputNewSubject: document.getElementById('input-new-subject'),
      btnAddSubject: document.getElementById('btn-add-subject'),
      btnResetSubjects: document.getElementById('btn-reset-subjects'),
      notificationsForm: document.getElementById('notifications-form'),
      chkNotifEnabled: document.getElementById('chk-notif-enabled'),
      notifTimesList: document.getElementById('notif-times-list'),
      btnAddNotifTime: document.getElementById('btn-add-notif-time'),
      btnTestNotif: document.getElementById('btn-test-notif'),
      notifPermissionStatus: document.getElementById('notif-permission-status'),
      gdriveStatusBadge: document.getElementById('gdrive-status-badge'),
      gdriveAccountEmail: document.getElementById('gdrive-account-email'),
      gdriveStatusMeta: document.getElementById('gdrive-status-meta'),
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

    function showToast(message) {
      els.toast.textContent = message;
      els.toast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        els.toast.classList.add('hidden');
      }, 2600);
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

    function openModal(modalEl) {
      if (!isAnyModalOpen()) {
        state.lastFocusedElement = document.activeElement;
      }
      modalEl.classList.remove('hidden');
      syncUpdateSnackbarVisibility();
      setTimeout(function () {
        var focusables = getFocusableElements(modalEl);
        if (focusables.length > 0) {
          focusables[0].focus();
        }
      }, 10);
    }

    function closeModal(modalEl) {
      modalEl.classList.add('hidden');
      syncUpdateSnackbarVisibility();
      if (!isAnyModalOpen() && state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
        var toFocus = state.lastFocusedElement;
        state.lastFocusedElement = null;
        toFocus.focus();
      }
    }

    function closeAllModals() {
      [
        els.modalEntry,
        els.modalDetail,
        els.modalCalendar,
        els.modalGotoDate,
        els.modalConfirm
      ].forEach(function (m) {
        m.classList.add('hidden');
      });
      syncUpdateSnackbarVisibility();
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
        var toFocus = state.lastFocusedElement;
        state.lastFocusedElement = null;
        toFocus.focus();
      }
    }

    function getOpenModals() {
      return [
        els.modalEntry,
        els.modalDetail,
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
    function switchView(viewName) {
      state.activeView = viewName;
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
      els.btnFabAdd.classList.toggle('hidden', viewName === 'settings');
      if (els.btnDesktopAdd) {
        els.btnDesktopAdd.classList.toggle('hidden', viewName === 'settings');
      }

      renderActiveView();
      if (typeof window.scrollTo === 'function') {
        window.scrollTo(0, 0);
      }
    }

    function renderActiveView() {
      if (state.activeView === 'timeline') renderTimeline();
      else if (state.activeView === 'search') renderSearch();
      else if (state.activeView === 'stats') renderStats();
      else if (state.activeView === 'settings') renderSettings();

      if (!els.modalDetail.classList.contains('hidden') && state.detailEntryId) {
        renderDetailModal(state.detailEntryId);
      }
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

    function renderTimeline() {
      var todayISO = DateUtils.getTodayISO();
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
      els.studyLogCount.textContent =
        log.totalEntries === 1
          ? '1 topic · ' + log.totalQuestions + ' Qs'
          : log.totalEntries + ' topics · ' + log.totalQuestions + ' Qs';

      if (log.totalEntries === 0) {
        els.studyLogContainer.innerHTML =
          '<div class="empty-box empty-box-compact">' +
          '<span>No topics logged on ' + escapeHtml(DateUtils.formatDDMMYYYY(state.selectedDate)) + '.</span>' +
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
      log.groups.forEach(function (group) {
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
      var pendingCount = items.filter(function (it) { return !it.revision.completed; }).length;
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

      var html = '<div class="revision-list">';
      items.forEach(function (item) {
        var entry = item.entry;
        var rev = item.revision;
        var completed = rev.completed;
        var cardClass = completed ? 'revision-card is-completed' : 'revision-card';

        html += '<article class="' + cardClass + '">';
        html += '<div class="revision-card-top">';
        html += '<div class="revision-card-info" data-open-detail="' + escapeHtml(entry.id) + '">';
        html += '<div class="revision-badges">';
        html += '<span class="rev-stage-badge">' + escapeHtml(rev.label) + '</span>';
        html += renderSubjectBadge(entry.subject);
        html += '</div>';
        html += '<button type="button" class="revision-title-btn" data-open-detail="' + escapeHtml(entry.id) + '">' +
          escapeHtml(rev.label + ' - ' + entry.topic) + '</button>';
        html += '<div class="revision-subtext">Original Study Date: ' +
          escapeHtml(DateUtils.formatDDMMYYYY(entry.studyDate)) + ' &middot; ' +
          entry.questions + ' Questions</div>';
        html += '</div>';
        html += '</div>';

        html += '<div class="revision-card-actions">';
        if (completed) {
          var doneDateStr = rev.completedDate ? DateUtils.formatDDMMYYYY(rev.completedDate) : 'Done';
          html += '<span class="rev-completion-note">Completed on ' + escapeHtml(doneDateStr) + '</span>';
          html += '<div class="rev-actions-right">';
          html += '<span class="rev-done-badge">&#10003; Completed</span>';
          html += '<button type="button" class="btn-complete completed" data-toggle-rev="' +
            escapeHtml(entry.id) + '" data-rev-index="' + item.revisionIndex + '">Undo</button>';
          html += '</div>';
        } else {
          html += '<span class="rev-completion-note">Interval: +' + rev.intervalDays + (rev.intervalDays === 1 ? ' day' : ' days') + '</span>';
          html += '<button type="button" class="btn-complete" data-toggle-rev="' +
            escapeHtml(entry.id) + '" data-rev-index="' + item.revisionIndex + '">&#10003; Mark Completed</button>';
        }
        html += '</div>';
        html += '</article>';
      });
      html += '</div>';
      els.revisionsDueContainer.innerHTML = html;
    }

    // ---------------- Add / Edit Modal ----------------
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

    function updateEntrySchedulePreview() {
      var dateISO = els.entryDateInput.value;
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

      var completedCount = entry.revisions.filter(function (r) { return r.completed; }).length;

      var html = '';
      html += '<div class="detail-summary-grid">';
      html += '<div class="detail-metric"><div class="detail-metric-label">Questions Studied</div><div class="detail-metric-val">' +
        entry.questions + ' Questions</div></div>';
      html += '<div class="detail-metric"><div class="detail-metric-label">Original Study Date</div><div class="detail-metric-val">' +
        escapeHtml(DateUtils.formatDDMMYYYY(entry.studyDate)) +
        ' <button type="button" class="text-btn" data-jump-date="' + escapeHtml(entry.studyDate) + '">View Day</button></div></div>';
      html += '</div>';

      html += '<div class="section-header"><div class="section-title-group"><h3 class="section-title">Revision Progress</h3>' +
        '<span class="section-count">' + completedCount + ' / ' + entry.revisions.length + '</span></div></div>';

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
        if (rev.completed && rev.completedDate) {
          html += ' &middot; Completed: ' + escapeHtml(DateUtils.formatDDMMYYYY(rev.completedDate));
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

        var act = activityMap[iso];
        var dots = '';
        if (act) {
          if (act.studyCount > 0) dots += '<i class="dot dot-study"></i>';
          if (act.duePending > 0) dots += '<i class="dot dot-pending"></i>';
          else if (act.dueCompleted > 0) dots += '<i class="dot dot-done"></i>';
        }

        html += '<button type="button" class="' + cls.join(' ') + '" data-cal-date="' + iso + '">';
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

      els.searchResultsCount.textContent =
        results.length === 1 ? '1 topic found' : results.length + ' topics found';

      if (results.length === 0) {
        els.searchResultsContainer.innerHTML =
          '<div class="empty-box">No matching study entries found. Try another topic, subject, or date (DD-MM-YYYY).</div>';
        return;
      }

      var visible = results.slice(0, state.searchLimit);
      var html = '';
      visible.forEach(function (entry) {
        html += '<article class="entry-card">';
        html += '<div class="entry-card-top">';
        html += '<div>';
        html += renderSubjectBadge(entry.subject);
        html += '<button type="button" class="entry-card-title-btn" data-open-detail="' + escapeHtml(entry.id) + '">' +
          escapeHtml(entry.topic) + '</button>';
        html += '<div class="entry-card-sub">' + entry.questions + ' Questions &middot; Studied: ' +
          escapeHtml(DateUtils.formatDDMMYYYY(entry.studyDate)) + '</div>';
        html += '</div>';
        html += '<button type="button" class="text-btn" data-jump-date="' + escapeHtml(entry.studyDate) + '">Timeline &rarr;</button>';
        html += '</div>';

        html += '<div class="rev-mini-strip">';
        entry.revisions.forEach(function (rev) {
          html += '<span class="rev-mini-pill ' + (rev.completed ? 'done' : '') + '">' +
            escapeHtml(rev.label) + ' ' + (rev.completed ? '&#10003;' : 'Pending') + '</span>';
        });
        html += '</div>';
        html += '</article>';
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
    function renderStats() {
      var stats = store.getStats(DateUtils.getTodayISO());
      var html = '';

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
      stats.bySubject.forEach(function (row) {
        var pct = row.revisionsTotal > 0
          ? Math.round((row.revisionsCompleted / row.revisionsTotal) * 100)
          : 0;
        html += '<div class="subject-stat-card">';
        html += '<div class="subject-stat-top">';
        html += '<span class="subject-badge subject-' + escapeHtml(row.subject) + '">' + escapeHtml(row.subject) + '</span>';
        html += '<span class="section-meta">' + row.revisionsCompleted + '/' + row.revisionsTotal + ' revisions (' + pct + '%)</span>';
        html += '</div>';
        html += '<div class="subject-stat-metrics">';
        html += '<span><strong>' + row.topicsCount + '</strong> Topics</span>';
        html += '<span><strong>' + row.questionsCount + '</strong> Questions</span>';
        html += '<span><strong>' + row.revisionsPending + '</strong> Pending</span>';
        html += '</div>';
        html += '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>';
        html += '</div>';
      });
      html += '</div>';

      els.statsContainer.innerHTML = html;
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
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (e) {
        return 'Never';
      }
    }

    function renderGDriveStatus() {
      if (!gdriveSync || !els.gdriveStatusBadge) return;
      var st = gdriveSync.getStatus();

      if (els.inputGDriveClientId && document.activeElement !== els.inputGDriveClientId) {
        els.inputGDriveClientId.value = st.clientId || '';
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
        error: { text: 'Sync Error', cls: 'sync-status-error' },
        idle: { text: 'Ready', cls: 'sync-status-synced' },
        disconnected: { text: 'Not Connected', cls: 'sync-status-disconnected' }
      };
      var info = badgeMap[st.status] || badgeMap.disconnected;

      els.gdriveStatusBadge.textContent = info.text;
      els.gdriveStatusBadge.className = 'sync-status-badge ' + info.cls;
      els.gdriveAccountEmail.textContent = st.email || '';

      var metaParts = [st.message];
      if (st.connected && st.lastSyncedAt) {
        metaParts.push('Last synced: ' + formatSyncTime(st.lastSyncedAt));
      }
      if (st.connected && st.isDirty) {
        metaParts.push('Pending local changes');
      }
      els.gdriveStatusMeta.textContent = metaParts.join(' • ');

      els.btnGDriveConnect.textContent = st.connected ? 'Reconnect Google' : 'Connect Google Drive';
      els.btnGDriveConnect.classList.toggle('hidden', st.connected && st.status !== 'needs_auth' && st.status !== 'error');
      els.btnGDriveSyncNow.classList.toggle('hidden', !st.connected);
      els.btnGDriveSyncNow.disabled = st.isSyncing;
      els.btnGDriveDisconnect.classList.toggle('hidden', !st.connected);

      renderHeaderSyncPill(st);
    }

    function renderHeaderSyncPill(st) {
      if (!els.btnHeaderSync) return;
      if (!st || !st.connected) {
        els.btnHeaderSync.classList.add('hidden');
        if (els.syncStatusStrip) els.syncStatusStrip.classList.add('hidden');
        return;
      }
      els.btnHeaderSync.classList.remove('hidden');
      if (els.syncStatusStrip) els.syncStatusStrip.classList.remove('hidden');
      var textMap = {
        synced: 'Synced',
        syncing: 'Syncing...',
        pending: 'Pending',
        offline: 'Offline',
        needs_auth: 'Reconnect',
        error: 'Sync Error',
        idle: 'Drive'
      };
      var label = textMap[st.status] || 'Drive';
      els.btnHeaderSync.textContent = label;
      els.btnHeaderSync.className = 'pill-btn sync-header-pill sync-pill-' + (st.status || 'idle');
      if (els.btnStripSync) {
        els.btnStripSync.textContent = label;
        els.btnStripSync.className = 'pill-btn sync-strip-pill sync-pill-' + (st.status || 'idle');
      }
    }

    function renderSettingsSubjects() {
      if (!els.settingsSubjectsList) return;
      var subjects = store.getSubjects();
      els.settingsSubjectsList.innerHTML = subjects
        .map(function (subj) {
          var removeBtn = subjects.length > 1
            ? '<button type="button" class="subject-tag-remove" data-remove-subject="' +
              escapeHtml(subj) + '" aria-label="Remove ' + escapeHtml(subj) + '">&times;</button>'
            : '';
          return (
            '<span class="subject-tag-pill">' +
            renderSubjectBadge(subj) +
            removeBtn +
            '</span>'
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
      var cfg = store.getNotificationSettings();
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
            '" data-interval-index="' + idx + '" value="' + iv.days + '" required />' +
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
      renderIntervalsInputs(store.getIntervals());
      renderSettingsSubjects();
      renderNotificationSettings();
      renderGDriveStatus();
      if (els.btnRestoreRecovery) {
        els.btnRestoreRecovery.classList.toggle('hidden', !store.hasRecoverySnapshot());
      }
      renderAppInfo();
    }

    function renderAppInfo() {
      var info = window.SSC_APP_INFO;
      if (!info) return;
      if (els.appVersionText) els.appVersionText.textContent = 'v' + (info.version || '1.0.0');
      if (els.appBuildText) els.appBuildText.textContent = '#' + (info.build || 1);
      if (els.appUpdatedText) {
        els.appUpdatedText.textContent = info.updatedAt ? formatSyncTime(info.updatedAt) : '—';
      }
    }

    // ---------------- Confirmation Modal ----------------
    function openConfirmModal(title, message, okLabel, onConfirm) {
      els.confirmTitle.textContent = title;
      els.confirmMessage.textContent = message;
      els.btnConfirmOk.textContent = okLabel || 'Confirm';
      state.confirmAction = onConfirm;
      openModal(els.modalConfirm);
    }

    // ---------------- Event Binding ----------------
    function bindEvents() {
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
            store.addEntry(payload);
            delete state.entryDrafts[payload.studyDate];
            persistSessionDrafts();
            state.selectedDate = payload.studyDate;
            showToast('Study entry saved & 7 revisions scheduled');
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
            var updatedRev = store.toggleRevision(entryId, revIndex);
            showToast(updatedRev.completed ? updatedRev.label + ' marked completed' : updatedRev.label + ' marked pending');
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
        renderSearch();
      });

      // Settings Controls
      function readDraftIntervals() {
        var inputs = els.intervalsInputsGrid.querySelectorAll('input[data-interval-index]');
        return Array.prototype.map.call(inputs, function (inp, idx) {
          var v = parseInt(inp.value, 10);
          return { label: 'R' + (idx + 1), days: isNaN(v) ? (idx + 1) : v };
        });
      }

      if (els.btnAddInterval) {
        els.btnAddInterval.addEventListener('click', function () {
          var draft = readDraftIntervals();
          if (draft.length >= 20) {
            showToast('Maximum 20 revision intervals allowed');
            return;
          }
          var lastDays = draft.length > 0 ? draft[draft.length - 1].days : 0;
          var nextDays = lastDays < 30 ? Math.max(lastDays + 1, lastDays * 2) : Math.min(3650, lastDays + 30);
          if (nextDays <= lastDays) nextDays = Math.min(3650, lastDays + 1);
          draft.push({ label: 'R' + (draft.length + 1), days: nextDays });
          renderIntervalsInputs(draft);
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
      });

      els.intervalsForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var inputs = els.intervalsInputsGrid.querySelectorAll('input[data-interval-index]');
        var values = Array.prototype.map.call(inputs, function (inp) {
          return parseInt(inp.value, 10);
        });
        var applyExisting = els.chkApplyExistingPending.checked;
        try {
          store.updateIntervals(values, applyExisting);
          showToast('Revision intervals saved (' + values.length + ' stages)');
          renderSettings();
        } catch (err) {
          showToast(err.message);
        }
      });

      els.btnResetIntervals.addEventListener('click', function () {
        var applyExisting = els.chkApplyExistingPending.checked;
        store.resetIntervalsToDefault(applyExisting);
        renderSettings();
        showToast('Intervals reset to default (1, 3, 7, 15, 30, 60, 120)');
      });

      if (els.settingsSubjectsList) {
        els.settingsSubjectsList.addEventListener('click', function (e) {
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
          return inp.value || '09:00';
        });
      }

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
        });
      }

      if (els.notificationsForm) {
        els.notificationsForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var enabled = Boolean(els.chkNotifEnabled.checked);
          var times = readDraftNotifTimes();

          if (enabled && notifier) {
            if (!notifier.isSupported()) {
              showToast('Notifications are not supported in this browser');
              els.chkNotifEnabled.checked = false;
              return;
            }
            notifier
              .requestPermission()
              .then(function (perm) {
                var allowed = perm === 'granted';
                var saved = store.updateNotificationSettings({ enabled: allowed, times: times });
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
            notifier.sendDueReminder(true);
          });
        });
      }

      if (gdriveSync) {
        if (els.btnSaveGDriveClientId) {
          els.btnSaveGDriveClientId.addEventListener('click', function () {
            gdriveSync.setClientId(els.inputGDriveClientId.value);
            renderGDriveStatus();
            showToast('Google OAuth Client ID saved');
          });
        }

        if (els.btnGDriveConnect) {
          els.btnGDriveConnect.addEventListener('click', function () {
            if (!gdriveSync.getStatus().hasClientId) {
              var typed = els.inputGDriveClientId ? els.inputGDriveClientId.value.trim() : '';
              if (typed) {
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
          }
        });

        if (els.btnHeaderSync) {
          els.btnHeaderSync.addEventListener('click', function () {
            switchView('settings');
          });
        }
        if (els.btnStripSync) {
          els.btnStripSync.addEventListener('click', function () {
            switchView('settings');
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
            var msg = 'Replace ' + currentCount + ' current topic(s) with ' +
              preview.summary.activeCount + ' topic(s) from "' + file.name +
              '"? A recovery snapshot of your current data will be kept.';
            openConfirmModal(
              'Restore JSON Backup',
              msg,
              'Restore Backup',
              function () {
                var commitFn = typeof store.importDataAsync === 'function'
                  ? store.importDataAsync(content)
                  : Promise.resolve(store.importData(content));
                commitFn
                  .then(function () {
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
            'Revert to the recovery snapshot saved before your last import or Clear All?',
            'Restore Snapshot',
            function () {
              try {
                store.restoreRecoverySnapshot();
                renderActiveView();
                showToast('Previous snapshot restored');
              } catch (err) {
                showToast(err.message || 'Could not restore snapshot');
              }
            }
          );
        });
      }

      els.btnClearAllData.addEventListener('click', function () {
        openConfirmModal(
          'Clear All Study Data',
          'This will permanently erase all study entries and reset intervals to defaults. A local recovery snapshot will be kept.',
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
            closeAllModals();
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
      switchView('timeline');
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
