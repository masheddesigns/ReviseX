(function (global) {
  'use strict';

  var DateUtils = global.SSCDateUtils;

  var STORAGE_KEY = 'ssc_smart_revision_tracker_v1';
  var RECOVERY_KEY = 'ssc_smart_revision_recovery_v1';
  var LEGACY_PREFERENCES_KEY = 'ssc_study_preferences_v1';
  var CHANNEL_NAME = 'ssc_revision_tracker_sync';
  var SCHEMA_VERSION = 2;

  var DEFAULT_SUBJECTS = ['Maths', 'Reasoning', 'English', 'GK'];
  var SUBJECTS = DEFAULT_SUBJECTS.slice();

  // 36 distinct high-contrast dark-theme colors (indices 0-3 match default subjects)
  var SUBJECT_COLOR_PALETTE = [
    { text: '#93c5fd', bg: 'rgba(59, 130, 246, 0.20)' },   // 0: Sky Blue (Maths)
    { text: '#fcd34d', bg: 'rgba(245, 158, 11, 0.20)' },   // 1: Amber (Reasoning)
    { text: '#6ee7b7', bg: 'rgba(16, 185, 129, 0.20)' },   // 2: Emerald (English)
    { text: '#e9d5ff', bg: 'rgba(168, 85, 247, 0.22)' },   // 3: Violet (GK)
    { text: '#fda4af', bg: 'rgba(244, 63, 94, 0.20)' },    // 4: Rose
    { text: '#67e8f9', bg: 'rgba(6, 182, 212, 0.20)' },    // 5: Cyan
    { text: '#fdba74', bg: 'rgba(249, 115, 22, 0.20)' },   // 6: Orange
    { text: '#bef264', bg: 'rgba(132, 204, 22, 0.20)' },   // 7: Lime
    { text: '#f9a8d4', bg: 'rgba(236, 72, 153, 0.20)' },   // 8: Pink
    { text: '#a5b4fc', bg: 'rgba(99, 102, 241, 0.22)' },   // 9: Indigo
    { text: '#5eead4', bg: 'rgba(20, 184, 166, 0.20)' },   // 10: Teal
    { text: '#fca5a5', bg: 'rgba(239, 68, 68, 0.20)' },    // 11: Coral Red
    { text: '#fde047', bg: 'rgba(234, 179, 8, 0.20)' },    // 12: Yellow
    { text: '#d8b4fe', bg: 'rgba(147, 51, 234, 0.22)' },   // 13: Purple
    { text: '#86efac', bg: 'rgba(34, 197, 94, 0.20)' },    // 14: Green
    { text: '#7dd3fc', bg: 'rgba(14, 165, 233, 0.20)' },   // 15: Light Sky
    { text: '#f0abfc', bg: 'rgba(217, 70, 239, 0.20)' },   // 16: Fuchsia
    { text: '#fed7aa', bg: 'rgba(251, 146, 60, 0.20)' },   // 17: Peach
    { text: '#a7f3d0', bg: 'rgba(52, 211, 153, 0.20)' },   // 18: Mint
    { text: '#c4b5fd', bg: 'rgba(139, 92, 246, 0.22)' },   // 19: Lavender
    { text: '#bae6fd', bg: 'rgba(56, 189, 248, 0.20)' },   // 20: Ice Blue
    { text: '#fecdd3', bg: 'rgba(251, 113, 133, 0.20)' },  // 21: Blush
    { text: '#d9f99d', bg: 'rgba(163, 230, 53, 0.20)' },   // 22: Chartreuse
    { text: '#99f6e4', bg: 'rgba(45, 212, 191, 0.20)' },   // 23: Aqua
    { text: '#fbcfe8', bg: 'rgba(244, 114, 182, 0.20)' },  // 24: Blossom
    { text: '#c7d2fe', bg: 'rgba(129, 140, 248, 0.22)' },  // 25: Periwinkle
    { text: '#fef08a', bg: 'rgba(250, 204, 21, 0.20)' },   // 26: Lemon
    { text: '#fecaca', bg: 'rgba(248, 113, 113, 0.20)' },  // 27: Salmon
    { text: '#a5f3fc', bg: 'rgba(34, 211, 238, 0.20)' },   // 28: Electric Cyan
    { text: '#bbf7d0', bg: 'rgba(74, 222, 128, 0.20)' },   // 29: Spring Green
    { text: '#e0e7ff', bg: 'rgba(99, 102, 241, 0.24)' },   // 30: Soft Indigo
    { text: '#fde68a', bg: 'rgba(245, 158, 11, 0.22)' },   // 31: Gold
    { text: '#f5d0fe', bg: 'rgba(192, 132, 252, 0.22)' },  // 32: Orchid
    { text: '#93c5fd', bg: 'rgba(37, 99, 235, 0.24)' },    // 33: Royal Blue
    { text: '#6ee7b7', bg: 'rgba(5, 150, 105, 0.24)' },    // 34: Deep Mint
    { text: '#fda4af', bg: 'rgba(225, 29, 72, 0.22)' }     // 35: Crimson Rose
  ];

  var DEFAULT_INTERVALS = [
    { label: 'R1', days: 1 },
    { label: 'R2', days: 3 },
    { label: 'R3', days: 7 },
    { label: 'R4', days: 15 },
    { label: 'R5', days: 30 },
    { label: 'R6', days: 60 },
    { label: 'R7', days: 120 }
  ];

  function cloneIntervals(intervals) {
    return intervals.map(function (item, idx) {
      return {
        label: item.label || ('R' + (idx + 1)),
        days: parseInt(item.days, 10)
      };
    });
  }

  function generateId() {
    return (
      'ent_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 8)
    );
  }

  function generateDeviceId() {
    return (
      'dev_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 8)
    );
  }

  function isActiveEntry(entry) {
    return Boolean(entry && !entry.deletedAt);
  }

  function revisionsByStage(revisions) {
    var byStage = new Map();
    revisions.forEach(function (revision) {
      var current = byStage.get(revision.label);
      if (!current || (revision.completed && !current.completed)) byStage.set(revision.label, revision);
    });
    return byStage;
  }

  function sortRevisionStages(revisions) {
    return revisions.sort(function (first, second) {
      return first.label.localeCompare(second.label, 'en', { numeric: true });
    });
  }

  function sanitizeRevisionPlan(plan) {
    if (!plan || !Array.isArray(plan.stages) || !Number.isFinite(Date.parse(plan.updatedAt))) return null;
    return {
      updatedAt: new Date(plan.updatedAt).toISOString(),
      stages: Array.from(new Set(plan.stages.filter(function (stage) {
        return typeof stage === 'string' && stage.length > 0;
      }))).sort()
    };
  }

  function recoverLegacyRevisionPlan(entry, intervals, settingsUpdatedAt) {
    var revisions = entry.revisions;
    if (!Array.isArray(revisions) || revisions.length === 0 || revisions.some(function (revision) {
      return !revision || typeof revision.label !== 'string';
    })) return null;

    var pending = revisions.filter(function (revision) { return !revision.completed; });
    var stamp = pending.length ? pending[0].scheduleUpdatedAt : entry.updatedAt;
    if (!Number.isFinite(Date.parse(stamp))) return null;
    if (!pending.every(function (revision) { return revision.scheduleUpdatedAt === stamp; })) return null;

    var revisionsByLabel = revisionsByStage(revisions);
    var matchesSettings = intervals.every(function (interval) {
      var revision = revisionsByLabel.get(interval.label);
      return revision && (revision.completed || revision.intervalDays === interval.days);
    }) && pending.every(function (revision) {
      return intervals.some(function (interval) { return interval.label === revision.label; });
    });

    // The legacy scheduler stamped every pending stage together when it applied a schedule.
    // A later settings edit can change the settings stamp without changing those revisions.
    if (stamp === settingsUpdatedAt && stamp === entry.updatedAt && matchesSettings) {
      return sanitizeRevisionPlan({ updatedAt: stamp, stages: intervals.map(function (interval) {
        return interval.label;
      }) });
    }
    if (pending.length && Date.parse(stamp) > Date.parse(entry.createdAt)) {
      return sanitizeRevisionPlan({ updatedAt: stamp, stages: Array.from(revisionsByLabel.keys()) });
    }
    return null;
  }

  function buildRevisions(studyDate, intervals, existingRevisions, timestampISO) {
    var ts = timestampISO || null;
    return intervals.map(function (interval, idx) {
      var prev = existingRevisions && existingRevisions[idx] ? existingRevisions[idx] : null;
      return {
        label: interval.label || ('R' + (idx + 1)),
        intervalDays: interval.days,
        dueDate: DateUtils.addDaysISO(studyDate, interval.days),
        completed: prev ? Boolean(prev.completed) : false,
        completedAt: prev && prev.completed ? prev.completedAt || null : null,
        completedDate: prev && prev.completed ? prev.completedDate || null : null,
        updatedAt: (prev && prev.updatedAt) || (prev && prev.completedAt) || ts,
        scheduleUpdatedAt: (prev && prev.scheduleUpdatedAt) || ts,
        completedUpdatedAt: (prev && prev.completedUpdatedAt) || (prev && prev.completedAt) || null
      };
    });
  }

  function createDefaultSubjectColors() {
    var map = Object.create(null);
    DEFAULT_SUBJECTS.forEach(function (subj, idx) {
      map[subj] = idx;
    });
    return map;
  }

  function sanitizeSubjectColors(rawColors) {
    var map = createDefaultSubjectColors();
    if (!rawColors || typeof rawColors !== 'object') return map;
    Object.keys(rawColors).forEach(function (key) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
      var val = parseInt(rawColors[key], 10);
      if (!isNaN(val) && val >= 0 && val < SUBJECT_COLOR_PALETTE.length) {
        map[key] = val;
      }
    });
    return map;
  }

  function sanitizeNotificationSettings(rawNotif) {
    var n = rawNotif && typeof rawNotif === 'object' ? rawNotif : {};
    var rawTimes = Array.isArray(n.times)
      ? n.times
      : (typeof n.time === 'string' ? [n.time] : ['09:00']);
    var seen = Object.create(null);
    var times = [];
    rawTimes.forEach(function (t) {
      if (typeof t === 'string' && /^\d{2}:\d{2}$/.test(t) && !seen[t]) {
        seen[t] = true;
        times.push(t);
      }
    });
    if (times.length === 0) times = ['09:00'];
    times.sort();
    times = times.slice(0, 10);

    var slots = Array.isArray(n.lastNotifiedSlots)
      ? n.lastNotifiedSlots.filter(function (s) { return typeof s === 'string' && /^\d{2}:\d{2}$/.test(s); })
      : [];

    return {
      enabled: Boolean(n.enabled),
      times: times,
      time: times[0],
      lastNotifiedDate: typeof n.lastNotifiedDate === 'string' ? n.lastNotifiedDate : null,
      lastNotifiedSlots: slots
    };
  }

  function createDefaultState(deviceId) {
    return {
      version: SCHEMA_VERSION,
      settings: {
        intervals: cloneIntervals(DEFAULT_INTERVALS),
        subjects: DEFAULT_SUBJECTS.slice(),
        subjectColors: createDefaultSubjectColors(),
        notifications: {
          enabled: false,
          times: ['09:00'],
          time: '09:00',
          lastNotifiedDate: null,
          lastNotifiedSlots: []
        },
        updatedAt: null
      },
      meta: {
        deviceId: deviceId || generateDeviceId(),
        lastSyncedAt: null,
        lastModifiedAt: null,
        localRevision: 0,
        resetAt: null,
        resetEpoch: 0,
        resetId: null,
        studyPreferences: null,
        isDirty: false
      },
      entries: []
    };
  }

  function sanitizeExamDates(rawDates, legacyExamDate) {
    var list = [];
    var seen = Object.create(null);
    if (Array.isArray(rawDates)) {
      rawDates.forEach(function (item, idx) {
        if (!item || typeof item !== 'object') return;
        var date = DateUtils.parseISO(item.date) ? item.date.trim() : '';
        if (!date) return;
        var name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 48) : 'Exam';
        var key = date + '|' + name.toLowerCase();
        if (seen[key]) return;
        seen[key] = true;
        list.push({
          id: typeof item.id === 'string' && item.id ? item.id : ('exam_' + date + '_' + idx),
          name: name,
          date: date
        });
      });
    }
    if (list.length === 0 && DateUtils.parseISO(legacyExamDate)) {
      var cleanDate = legacyExamDate.trim();
      list.push({ id: 'exam_' + cleanDate, name: 'Exam', date: cleanDate });
    }
    list.sort(function (a, b) {
      return DateUtils.compareISO(a.date, b.date) || a.name.localeCompare(b.name);
    });
    return list;
  }

  function pickPrimaryExamDate(examDates, todayISO) {
    if (!Array.isArray(examDates) || examDates.length === 0) return '';
    var today = todayISO || DateUtils.getTodayISO();
    for (var i = 0; i < examDates.length; i += 1) {
      if (DateUtils.compareISO(examDates[i].date, today) >= 0) return examDates[i].date;
    }
    return examDates[examDates.length - 1].date;
  }

  function sanitizeStudyPreferences(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var legacyDate = DateUtils.parseISO(raw.examDate) ? raw.examDate.trim() : '';
    var examDates = sanitizeExamDates(raw.examDates, legacyDate);
    var primaryDate = pickPrimaryExamDate(examDates) || legacyDate;
    return {
      pins: Array.isArray(raw.pins) ? Array.from(new Set(raw.pins.filter(function (id) {
        return typeof id === 'string' && id;
      }))) : [],
      examDate: primaryDate,
      examDates: examDates,
      updatedAt: Number.isFinite(Date.parse(raw.updatedAt)) ? new Date(raw.updatedAt).toISOString() : null
    };
  }

  function isStudyDate(date) {
    var parsed = DateUtils.parseISO(date);
    return Boolean(parsed && parsed.year <= 9999);
  }

  function revisionLabel(revision, index) {
    return revision && typeof revision.label === 'string' && revision.label
      ? revision.label : ('R' + (index + 1));
  }

  function newerStudyPreferences(current, incoming) {
    if (!incoming) return current;
    if (!current || (incoming.updatedAt || '') > (current.updatedAt || '')) return incoming;
    return current;
  }

  function sanitizeSubjectsList(list) {
    if (!Array.isArray(list) || list.length === 0) return DEFAULT_SUBJECTS.slice();
    var seen = Object.create(null);
    var clean = [];
    list.forEach(function (s) {
      if (typeof s !== 'string') return;
      var trimmed = s.trim();
      if (!trimmed) return;
      var key = trimmed.toLowerCase();
      if (!seen[key]) {
        seen[key] = true;
        clean.push(trimmed);
      }
    });
    return clean.length > 0 ? clean.slice(0, 12) : DEFAULT_SUBJECTS.slice();
  }

  function sanitizeEntry(entry, intervals, settingsUpdatedAt) {
    if (!entry || typeof entry !== 'object') return null;

    // Minimal tombstone support (deleted entries have no topic/subject required)
    if (typeof entry.deletedAt === 'string' && entry.deletedAt) {
      if (typeof entry.id !== 'string' || !entry.id) return null;
      return {
        id: entry.id,
        subject: '',
        topic: '',
        questions: 0,
        studyDate: '',
        createdAt: entry.createdAt || entry.deletedAt,
        updatedAt: entry.updatedAt || entry.deletedAt,
        deletedAt: entry.deletedAt,
        epoch: typeof entry.epoch === 'number' && !isNaN(entry.epoch) ? entry.epoch : 0,
        revisions: []
      };
    }

    if (
      typeof entry.subject !== 'string' ||
      entry.subject.trim().length === 0 ||
      typeof entry.topic !== 'string' ||
      entry.topic.trim().length === 0 ||
      !isStudyDate(entry.studyDate)
    ) {
      return null;
    }

    var q = parseInt(entry.questions, 10);
    var questions = isNaN(q) || q < 0 ? 0 : q;
    var studyDate = entry.studyDate.trim();
    var createdAt = entry.createdAt || new Date().toISOString();
    var updatedAt = entry.updatedAt || createdAt;
    var revisions = [];
    if (Array.isArray(entry.revisions) && entry.revisions.length > 0) {
      revisions = entry.revisions.map(function (rev, idx) {
        var fallbackInterval = intervals[idx] ? intervals[idx].days : 1;
        var days = parseInt(rev && rev.intervalDays, 10);
        if (isNaN(days) || days < 1) days = fallbackInterval;
        var dueDate = rev && DateUtils.parseISO(rev.dueDate)
          ? rev.dueDate.trim()
          : DateUtils.addDaysISO(studyDate, days);
        var completed = Boolean(rev && rev.completed);
        return {
          label: revisionLabel(rev, idx),
          intervalDays: days,
          dueDate: dueDate,
          completed: completed,
          completedAt: completed ? (rev.completedAt || null) : null,
          completedDate: completed ? (rev.completedDate || null) : null,
          updatedAt: (rev && rev.updatedAt) || (completed ? rev.completedAt : null) || updatedAt || null,
          scheduleUpdatedAt: (rev && rev.scheduleUpdatedAt) || updatedAt || null,
          completedUpdatedAt: (rev && rev.completedUpdatedAt) || (completed ? rev.completedAt : null) || null
        };
      });
    } else {
      revisions = buildRevisions(studyDate, intervals, null, updatedAt || null);
    }

    var revisionPlan = sanitizeRevisionPlan(entry.revisionPlan) ||
      recoverLegacyRevisionPlan(entry, intervals, settingsUpdatedAt);
    return {
      id: typeof entry.id === 'string' && entry.id ? entry.id : generateId(),
      subject: entry.subject.trim(),
      topic: entry.topic.trim(),
      questions: questions,
      studyDate: studyDate,
      createdAt: createdAt,
      updatedAt: updatedAt,
      deletedAt: null,
      epoch: typeof entry.epoch === 'number' && !isNaN(entry.epoch) ? entry.epoch : 0,
      revisions: sortRevisionStages(Array.from(revisionsByStage(revisions).values())),
      revisionPlan: revisionPlan
    };
  }

  function sanitizeState(raw) {
    var base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;

    if (raw.meta && typeof raw.meta === 'object') {
      if (typeof raw.meta.deviceId === 'string' && raw.meta.deviceId) {
        base.meta.deviceId = raw.meta.deviceId;
      }
      if (typeof raw.meta.lastSyncedAt === 'string' && raw.meta.lastSyncedAt) {
        base.meta.lastSyncedAt = raw.meta.lastSyncedAt;
      }
      if (typeof raw.meta.lastModifiedAt === 'string' && raw.meta.lastModifiedAt) {
        base.meta.lastModifiedAt = raw.meta.lastModifiedAt;
      }
      if (typeof raw.meta.resetAt === 'string' && raw.meta.resetAt) {
        base.meta.resetAt = raw.meta.resetAt;
      }
      if (typeof raw.meta.resetEpoch === 'number' && !isNaN(raw.meta.resetEpoch)) {
        base.meta.resetEpoch = raw.meta.resetEpoch;
      }
      if (typeof raw.meta.resetId === 'string' && raw.meta.resetId) {
        base.meta.resetId = raw.meta.resetId;
      }
      base.meta.studyPreferences = sanitizeStudyPreferences(raw.meta.studyPreferences);
      if (typeof raw.meta.localRevision === 'number' && !isNaN(raw.meta.localRevision)) {
        base.meta.localRevision = raw.meta.localRevision;
      }
      base.meta.isDirty = Boolean(raw.meta.isDirty);
    }

    if (
      raw.settings &&
      Array.isArray(raw.settings.intervals) &&
      raw.settings.intervals.length >= 1 &&
      raw.settings.intervals.length <= 20
    ) {
      var validIntervals = raw.settings.intervals.every(function (it, idx, arr) {
        if (!it || !Number.isInteger(Number(it.days)) || Number(it.days) < 1) return false;
        if (idx > 0 && Number(it.days) <= Number(arr[idx - 1].days)) return false;
        return true;
      });
      if (validIntervals) {
        base.settings.intervals = raw.settings.intervals.map(function (it, idx) {
          return {
            label: 'R' + (idx + 1),
            days: parseInt(it.days, 10)
          };
        });
      }
    }
    if (raw.settings && Array.isArray(raw.settings.subjects)) {
      base.settings.subjects = sanitizeSubjectsList(raw.settings.subjects);
    }
    if (raw.settings && raw.settings.subjectColors) {
      base.settings.subjectColors = sanitizeSubjectColors(raw.settings.subjectColors);
    }
    if (raw.settings && raw.settings.notifications && typeof raw.settings.notifications === 'object') {
      base.settings.notifications = sanitizeNotificationSettings(raw.settings.notifications);
    }
    if (raw.settings && typeof raw.settings.updatedAt === 'string' && raw.settings.updatedAt) {
      base.settings.updatedAt = raw.settings.updatedAt;
    }

    if (Array.isArray(raw.entries)) {
      base.entries = raw.entries
        .map(function (entry) { return sanitizeEntry(entry, base.settings.intervals, base.settings.updatedAt); })
        .filter(Boolean);
    }

    return base;
  }

  function validateBackup(jsonString) {
    var parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      throw new Error('Backup file is not valid JSON.');
    }
    var payload = parsed && parsed.data ? parsed.data : parsed;
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.entries)) {
      throw new Error('Invalid backup format: missing entries list.');
    }

    var activeCount = 0;
    var deletedCount = 0;
    var subjectSet = Object.create(null);
    var seenIds = Object.create(null);

    for (var i = 0; i < payload.entries.length; i++) {
      var entry = payload.entries[i];
      if (!entry || typeof entry !== 'object') {
        throw new Error('Invalid backup: entry #' + (i + 1) + ' is malformed.');
      }
      if (typeof entry.id === 'string' && entry.id) {
        if (seenIds[entry.id]) {
          throw new Error('Invalid backup: duplicate entry ID "' + entry.id + '".');
        }
        seenIds[entry.id] = true;
      }
      if (entry.deletedAt) {
        if (typeof entry.id !== 'string' || !entry.id) {
          throw new Error('Invalid backup: deleted entry #' + (i + 1) + ' is missing id.');
        }
        deletedCount += 1;
        continue;
      }
      if (typeof entry.subject !== 'string' || !entry.subject.trim()) {
        throw new Error('Invalid backup: entry #' + (i + 1) + ' is missing a subject.');
      }
      if (typeof entry.topic !== 'string' || !entry.topic.trim()) {
        throw new Error('Invalid backup: entry #' + (i + 1) + ' is missing a topic name.');
      }
      var q = parseInt(entry.questions, 10);
      if (isNaN(q) || q < 0) {
        throw new Error('Invalid backup: entry "' + entry.topic + '" has invalid question count.');
      }
      if (!isStudyDate(entry.studyDate)) {
        throw new Error('Invalid backup: entry "' + entry.topic + '" has invalid study date.');
      }
      if (entry.revisions !== undefined) {
        if (!Array.isArray(entry.revisions) || entry.revisions.length === 0) {
          throw new Error('Invalid backup: entry "' + entry.topic + '" has malformed revisions.');
        }
        var seenStages = new Set();
        for (var r = 0; r < entry.revisions.length; r++) {
          var rev = entry.revisions[r];
          if (!rev || typeof rev !== 'object') {
            throw new Error('Invalid backup: entry "' + entry.topic + '" has an empty revision slot.');
          }
          var days = parseInt(rev.intervalDays, 10);
          if (isNaN(days) || days < 1) {
            throw new Error('Invalid backup: entry "' + entry.topic + '" has invalid revision interval.');
          }
          if (!DateUtils.parseISO(rev.dueDate)) {
            throw new Error('Invalid backup: entry "' + entry.topic + '" has invalid revision due date.');
          }
          var stage = revisionLabel(rev, r);
          if (seenStages.has(stage)) {
            throw new Error('Invalid backup: entry "' + entry.topic + '" has duplicate revision stage "' + stage + '".');
          }
          seenStages.add(stage);
        }
      }
      activeCount += 1;
      subjectSet[entry.subject.trim()] = true;
    }

    return {
      valid: true,
      payload: payload,
      summary: {
        activeCount: activeCount,
        deletedCount: deletedCount,
        subjects: Object.keys(subjectSet),
        exportedAt: (parsed && parsed.exportedAt) || null
      }
    };
  }

  function createStore(storageAdapter) {
    var durableStorage = Boolean(storageAdapter);
    var storage = storageAdapter || getDefaultStorage();
    var legacyStudyPreferences = loadLegacyStudyPreferences();
    var state = loadState();
    var listeners = [];
    var storageError = null;
    var channel = null;
    var tabId = 'tab_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    var recoveryCache = null;

    if (!storageAdapter && typeof global.BroadcastChannel === 'function') {
      try {
        channel = new global.BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = function (event) {
          handleCrossTabMessage(event && event.data);
        };
      } catch (e) {
        channel = null;
      }
    }

    if (!storageAdapter && typeof global.addEventListener === 'function') {
      global.addEventListener('storage', function (event) {
        if (event && event.key === RECOVERY_KEY) {
          recoveryCache = event.newValue;
        }
        if (event && event.key === STORAGE_KEY && event.newValue) {
          try {
            var incoming = sanitizeState(JSON.parse(event.newValue));
            var sameGeneration = incoming.meta.resetEpoch === state.meta.resetEpoch &&
              !hasCompetingReplacement(state, incoming);
            var preferences = sameGeneration
              ? newerStudyPreferences(state.meta.studyPreferences, incoming.meta.studyPreferences)
              : incoming.meta.studyPreferences;
            if (
              incoming.meta.resetEpoch > state.meta.resetEpoch ||
              (sameGeneration && (
                (incoming.meta.localRevision || 0) > (state.meta.localRevision || 0) ||
                (incoming.meta.lastModifiedAt || '') > (state.meta.lastModifiedAt || '')
              ))
            ) {
              state = incoming;
              state.meta.studyPreferences = preferences;
              notifyListeners();
            } else if (sameGeneration && preferences !== state.meta.studyPreferences) {
              state.meta.studyPreferences = preferences;
              notifyListeners();
            }
          } catch (e) {
            // Ignore malformed storage event
          }
        }
      });
    }

    function getDefaultStorage() {
      try {
        if (global.localStorage) {
          var probe = '__ssc_probe__';
          global.localStorage.setItem(probe, '1');
          global.localStorage.removeItem(probe);
          durableStorage = true;
          return global.localStorage;
        }
      } catch (e) {
        // Fallback to in-memory store if localStorage is blocked
      }
      var memory = {};
      return {
        getItem: function (k) {
          return Object.prototype.hasOwnProperty.call(memory, k) ? memory[k] : null;
        },
        setItem: function (k, v) {
          memory[k] = String(v);
        }
      };
    }

    function notifyListeners() {
      listeners.forEach(function (fn) {
        try {
          fn(state);
        } catch (err) {
          // Ignore listener error
        }
      });
    }

    function reportStorageError(err) {
      storageError = (err && err.message) || 'Failed to save changes locally.';
      if (typeof global.dispatchEvent === 'function' && typeof global.CustomEvent === 'function') {
        global.dispatchEvent(new global.CustomEvent('ssc:storage-error', { detail: { message: storageError, error: err } }));
      }
    }

    function clearStorageError() {
      if (storageError) {
        storageError = null;
        if (typeof global.dispatchEvent === 'function' && typeof global.CustomEvent === 'function') {
          global.dispatchEvent(new global.CustomEvent('ssc:storage-ok'));
        }
      }
    }

    function loadState() {
      try {
        var rawStr = storage.getItem(STORAGE_KEY);
        if (!rawStr) return createDefaultState();
        var parsed = JSON.parse(rawStr);
        return sanitizeState(parsed);
      } catch (e) {
        return createDefaultState();
      }
    }

    function loadLegacyStudyPreferences() {
      try {
        return sanitizeStudyPreferences(JSON.parse(storage.getItem(LEGACY_PREFERENCES_KEY)));
      } catch (e) {
        return null;
      }
    }

    function copyStudyPreferences(snapshot) {
      return sanitizeStudyPreferences(snapshot.meta.studyPreferences || legacyStudyPreferences) ||
        { pins: [], examDate: '', examDates: [], updatedAt: null };
    }

    function getStudyPreferences() {
      return copyStudyPreferences(state);
    }

    function stampStudyPreferences(preferences, previous) {
      var last = Date.parse(previous.updatedAt) || 0;
      preferences.updatedAt = new Date(Math.max(Date.now(), last + 1)).toISOString();
      return preferences;
    }

    function updateStudyPreferences(updates) {
      var snapshot = buildIDBMetaSnapshot();
      var expected = Object.assign({}, snapshot.meta);
      snapshot.meta = expected;
      function prepare(saved) {
        var current = sanitizeStudyPreferences(saved) || getStudyPreferences();
        var merged = Object.assign({}, current, updates);
        if (Object.prototype.hasOwnProperty.call(updates, 'examDate') &&
          !Object.prototype.hasOwnProperty.call(updates, 'examDates')) {
          merged.examDates = updates.examDate
            ? [{ id: 'exam_' + updates.examDate, name: 'Exam', date: updates.examDate }]
            : [];
        }
        return stampStudyPreferences(sanitizeStudyPreferences(merged), current);
      }
      function readMirror() {
        var raw = storage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : Object.assign({}, state);
      }
      function writeMirror(prefs, mirror) {
        var meta = mirror.meta || {};
        if ((meta.resetEpoch || 0) > expected.resetEpoch || hasCompetingReplacement(state, { meta: meta })) {
          throw new Error('The study log was replaced in another tab. Reload before retrying your change.');
        }
        mirror.meta = Object.assign({}, meta, { studyPreferences: newerStudyPreferences(meta.studyPreferences, prefs) });
        storage.setItem(STORAGE_KEY, JSON.stringify(mirror));
      }
      function publish(prefs) {
        if (state.meta.resetEpoch === expected.resetEpoch && state.meta.resetId === expected.resetId) {
          state.meta.studyPreferences = newerStudyPreferences(state.meta.studyPreferences, prefs);
          broadcastCommit('preferences-put');
          notifyListeners();
        }
      }
      if (!storageAdapter && global.SSCIndexedDB) {
        return global.SSCIndexedDB.setStudyPreferences('app_meta', snapshot, prepare)
          .then(function (prefs) {
            try { writeMirror(prefs, readMirror()); } catch (e) {}
            publish(prefs);
          });
      }
      try {
        if (!durableStorage) throw new Error('Unable to save preferences on this device.');
        var mirror = readMirror();
        var prefs = prepare(mirror.meta && mirror.meta.studyPreferences);
        writeMirror(prefs, mirror);
        publish(prefs);
        return Promise.resolve();
      } catch (err) {
        return Promise.reject(err);
      }
    }

    function handleCrossTabMessage(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.senderTabId && msg.senderTabId === tabId) return;
      if (msg.meta && (msg.meta.resetEpoch || 0) < state.meta.resetEpoch) return;
      if (msg.meta && msg.meta.resetEpoch > state.meta.resetEpoch) {
        msg = { type: 'full-sync' };
      }
      if (msg.meta && !hasCompetingReplacement(state, { meta: msg.meta })) {
        var preferences = sanitizeStudyPreferences(msg.meta.studyPreferences);
        state.meta.studyPreferences = newerStudyPreferences(state.meta.studyPreferences, preferences);
      }

      if (msg.type === 'preferences-put') {
        notifyListeners();
      } else if (msg.type === 'entry-put' && msg.entry) {
        var incomingEntry = sanitizeEntry(msg.entry, state.settings.intervals);
        if (!incomingEntry) return;
        var found = false;
        for (var i = 0; i < state.entries.length; i++) {
          if (state.entries[i].id === incomingEntry.id) {
            var localTs = state.entries[i].updatedAt || '';
            var incTs = incomingEntry.updatedAt || '';
            if (incTs >= localTs) {
              state.entries[i] = incomingEntry;
            }
            found = true;
            break;
          }
        }
        if (!found) {
          state.entries.push(incomingEntry);
        }
        if (msg.meta) {
          state.meta.localRevision = Math.max(state.meta.localRevision || 0, msg.meta.localRevision || 0);
          state.meta.lastModifiedAt = msg.meta.lastModifiedAt || state.meta.lastModifiedAt;
          state.meta.isDirty = Boolean(msg.meta.isDirty);
        }
        try {
          storage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {}
        notifyListeners();
      } else if (msg.type === 'meta-put' && msg.meta) {
        state.meta.lastSyncedAt = msg.meta.lastSyncedAt || state.meta.lastSyncedAt;
        state.meta.isDirty = Boolean(msg.meta.isDirty);
        try {
          storage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {}
        notifyListeners();
      } else if (msg.type === 'full-sync') {
        hydrateFromIDB().then(function (changed) {
          if (!changed) {
            var stored = loadState();
            if (stored.meta.resetEpoch >= state.meta.resetEpoch) {
              state = stored;
              notifyListeners();
            }
          }
        });
      }
    }

    function broadcastCommit(type, entry) {
      if (!channel) return;
      try {
        channel.postMessage({
          type: type,
          senderTabId: tabId,
          entry: entry || null,
          meta: state.meta
        });
      } catch (e) {
        // Ignore broadcast errors
      }
    }

    function buildIDBMetaSnapshot() {
      return {
        version: state.version,
        settings: state.settings,
        meta: state.meta
      };
    }

    function persist(options) {
      var opts = typeof options === 'boolean'
        ? { skipMarkDirty: options }
        : (options || {});

      if (!state.meta) {
        state.meta = {
          deviceId: generateDeviceId(),
          lastSyncedAt: null,
          lastModifiedAt: null,
          localRevision: 0,
          resetAt: null,
          isDirty: false
        };
      }

      if (!opts.skipMarkDirty) {
        state.meta.isDirty = true;
        state.meta.localRevision = (state.meta.localRevision || 0) + 1;
        state.meta.lastModifiedAt = new Date().toISOString();
      }

      var idbPromise = null;
      if (!storageAdapter && global.SSCIndexedDB) {
        if (opts.metadataOnly && typeof global.SSCIndexedDB.setMeta === 'function') {
          idbPromise = global.SSCIndexedDB.setMeta('app_meta', buildIDBMetaSnapshot());
        } else if (opts.changedEntry && typeof global.SSCIndexedDB.commitEntryAndMeta === 'function') {
          idbPromise = global.SSCIndexedDB.commitEntryAndMeta(
            opts.changedEntry,
            'app_meta',
            buildIDBMetaSnapshot()
          );
        } else if (typeof global.SSCIndexedDB.commitAllState === 'function') {
          idbPromise = global.SSCIndexedDB.commitAllState(
            state.entries,
            'app_meta',
            buildIDBMetaSnapshot()
          );
        }
        if (idbPromise) {
          idbPromise
            .then(function () {
              clearStorageError();
            })
            .catch(function (err) {
              reportStorageError(err);
            });
        }
      }

      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
        if (!idbPromise) clearStorageError();
      } catch (e) {
        if (!idbPromise) {
          reportStorageError(e);
        }
      }

      if (!opts.skipBroadcast) {
        var bType = opts.metadataOnly ? 'meta-put' : (opts.changedEntry ? 'entry-put' : 'full-sync');
        broadcastCommit(bType, opts.changedEntry);
      }

      notifyListeners();
      return idbPromise || Promise.resolve(true);
    }

    function hydrateFromIDB() {
      if (storageAdapter || !global.SSCIndexedDB) {
        return Promise.resolve(false);
      }
      return Promise.all([
        global.SSCIndexedDB.getAllEntries(),
        global.SSCIndexedDB.getMeta('app_meta'),
        global.SSCIndexedDB.getMeta(STORAGE_KEY),
        global.SSCIndexedDB.getMeta(RECOVERY_KEY)
      ])
        .then(function (results) {
          var idbEntries = results[0];
          var idbMeta = results[1];
          var legacyKvState = results[2];
          if (results[3] && typeof results[3] === 'string') {
            recoveryCache = results[3];
          }

          var idbState = null;
          if (idbMeta && typeof idbMeta === 'object') {
            idbState = sanitizeState({
              version: idbMeta.version || SCHEMA_VERSION,
              settings: idbMeta.settings,
              meta: idbMeta.meta,
              entries: idbEntries
            });
          } else if (legacyKvState) {
            // Reconcile both legacy v1 IndexedDB and localStorage before committing v2 migration!
            var legacySanitized = sanitizeState(legacyKvState);
            var mergeRes = mergeWithRemote(legacySanitized);
            if (mergeRes.changedLocal) {
              persist({ skipMarkDirty: true, skipBroadcast: true });
            } else {
              global.SSCIndexedDB.commitAllState(
                state.entries,
                'app_meta',
                buildIDBMetaSnapshot()
              ).catch(function (err) {
                reportStorageError(err);
              });
            }
            return mergeRes.changedLocal;
          }

          if (!idbState) {
            // Seed IDB from localStorage
            return global.SSCIndexedDB.commitAllState(
              state.entries,
              'app_meta',
              buildIDBMetaSnapshot()
            ).then(function () { return false; });
          }

          var idbRev = (idbState.meta && idbState.meta.localRevision) || 0;
          var localRev = (state.meta && state.meta.localRevision) || 0;
          var idbMod = (idbState.meta && idbState.meta.lastModifiedAt) || '';
          var localMod = (state.meta && state.meta.lastModifiedAt) || '';

          var idbIsNewer =
            idbState.meta.resetEpoch > state.meta.resetEpoch ||
            (idbState.meta.resetEpoch === state.meta.resetEpoch && (
              hasCompetingReplacement(state, idbState) ||
              idbRev > localRev ||
              (idbRev === localRev && idbMod > localMod) ||
              (idbState.entries.length > 0 && state.entries.length === 0 && !state.meta.resetAt)
            ));

          if (idbIsNewer) {
            if (idbState.meta.resetEpoch === state.meta.resetEpoch && !hasCompetingReplacement(state, idbState)) {
              idbState.meta.studyPreferences = newerStudyPreferences(state.meta.studyPreferences, idbState.meta.studyPreferences);
            }
            state = idbState;
            try {
              storage.setItem(STORAGE_KEY, JSON.stringify(state));
            } catch (e) {}
            notifyListeners();
            return true;
          }
          if (idbState.meta.resetEpoch === state.meta.resetEpoch) {
            var preferences = newerStudyPreferences(state.meta.studyPreferences, idbState.meta.studyPreferences);
            if (preferences !== state.meta.studyPreferences) {
              state.meta.studyPreferences = preferences;
              notifyListeners();
              return true;
            }
          }
          return false;
        })
        .catch(function (err) {
          reportStorageError(err);
          return false;
        });
    }

    function subscribe(fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (l) {
          return l !== fn;
        });
      };
    }

    function getState() {
      return state;
    }

    function getIntervals() {
      return cloneIntervals(state.settings.intervals);
    }

    function getSubjects() {
      return state.settings && Array.isArray(state.settings.subjects) && state.settings.subjects.length > 0
        ? state.settings.subjects.slice()
        : DEFAULT_SUBJECTS.slice();
    }

    function pickUnusedSubjectColorIndex(colorMap) {
      var used = Object.create(null);
      Object.keys(colorMap).forEach(function (k) {
        used[colorMap[k]] = true;
      });
      var available = [];
      for (var i = 0; i < SUBJECT_COLOR_PALETTE.length; i++) {
        if (!used[i]) available.push(i);
      }
      if (available.length > 0) {
        return available[Math.floor(Math.random() * available.length)];
      }
      return Math.floor(Math.random() * SUBJECT_COLOR_PALETTE.length);
    }

    function getSubjectColor(subject) {
      if (!state.settings.subjectColors) {
        state.settings.subjectColors = createDefaultSubjectColors();
      }
      var idx = state.settings.subjectColors[subject];
      if (typeof idx === 'number' && idx >= 0 && idx < SUBJECT_COLOR_PALETTE.length) {
        return SUBJECT_COLOR_PALETTE[idx];
      }
      // Deterministic fallback for legacy custom subjects not yet in map
      var hash = 0;
      var s = String(subject || '');
      for (var i = 0; i < s.length; i++) {
        hash = ((hash << 5) - hash) + s.charCodeAt(i);
        hash |= 0;
      }
      return SUBJECT_COLOR_PALETTE[Math.abs(hash) % SUBJECT_COLOR_PALETTE.length];
    }

    function updateSubjects(list) {
      var clean = sanitizeSubjectsList(list);
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('At least one subject is required.');
      }
      if (!state.settings.subjectColors) {
        state.settings.subjectColors = createDefaultSubjectColors();
      }
      clean.forEach(function (subj) {
        if (state.settings.subjectColors[subj] === undefined) {
          state.settings.subjectColors[subj] = pickUnusedSubjectColorIndex(state.settings.subjectColors);
        }
      });
      state.settings.subjects = clean;
      state.settings.updatedAt = new Date().toISOString();
      persist();
      return getSubjects();
    }

    function resetSubjectsToDefault() {
      state.settings.subjects = DEFAULT_SUBJECTS.slice();
      if (!state.settings.subjectColors) {
        state.settings.subjectColors = createDefaultSubjectColors();
      }
      state.settings.updatedAt = new Date().toISOString();
      persist();
      return getSubjects();
    }

    function moveSubject(fromIndex, toIndex) {
      var list = getSubjects();
      if (
        fromIndex < 0 || fromIndex >= list.length ||
        toIndex < 0 || toIndex >= list.length ||
        fromIndex === toIndex
      ) {
        return list;
      }
      var item = list.splice(fromIndex, 1)[0];
      list.splice(toIndex, 0, item);
      return updateSubjects(list);
    }

    function getNotificationSettings() {
      return sanitizeNotificationSettings(state.settings && state.settings.notifications);
    }

    function updateNotificationSettings(updates, skipMarkDirty) {
      var current = getNotificationSettings();
      var nextRaw = {
        enabled: updates.enabled !== undefined ? Boolean(updates.enabled) : current.enabled,
        times: Array.isArray(updates.times)
          ? updates.times
          : (typeof updates.time === 'string' ? [updates.time] : current.times),
        lastNotifiedDate: updates.lastNotifiedDate !== undefined ? updates.lastNotifiedDate : current.lastNotifiedDate,
        lastNotifiedSlots: Array.isArray(updates.lastNotifiedSlots) ? updates.lastNotifiedSlots : current.lastNotifiedSlots
      };
      state.settings.notifications = sanitizeNotificationSettings(nextRaw);
      if (!skipMarkDirty) {
        state.settings.updatedAt = new Date().toISOString();
      }
      persist({ skipMarkDirty: Boolean(skipMarkDirty) });
      return getNotificationSettings();
    }

    function getEntries() {
      return state.entries.filter(isActiveEntry);
    }

    function getEntryById(id) {
      for (var i = 0; i < state.entries.length; i++) {
        if (state.entries[i].id === id && isActiveEntry(state.entries[i])) {
          return state.entries[i];
        }
      }
      return null;
    }

    function validateEntryInput(data) {
      var subject = data && typeof data.subject === 'string' ? data.subject.trim() : '';
      if (!subject) {
        throw new Error('Please choose a valid subject.');
      }
      var topic = typeof data.topic === 'string' ? data.topic.trim() : '';
      if (!topic) {
        throw new Error('Please enter a topic name.');
      }
      var questions = parseInt(data.questions, 10);
      if (isNaN(questions) || questions < 0) {
        throw new Error('Please enter a valid number of questions (0 or more).');
      }
    if (!isStudyDate(data.studyDate)) {
        throw new Error('Please select a valid original study date.');
      }
      return {
        subject: subject,
        topic: topic,
        questions: questions,
        studyDate: data.studyDate.trim()
      };
    }

    function addEntry(data) {
      var clean = validateEntryInput(data);
      var now = new Date().toISOString();
      var entry = {
        id: generateId(),
        subject: clean.subject,
        topic: clean.topic,
        questions: clean.questions,
        studyDate: clean.studyDate,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        epoch: (state.meta && state.meta.resetEpoch) || 0,
        revisions: buildRevisions(clean.studyDate, state.settings.intervals, null, now)
      };
      state.entries.push(entry);
      persist({ changedEntry: entry });
      return entry;
    }

    function updateEntry(id, updates) {
      var entry = getEntryById(id);
      if (!entry) throw new Error('Study entry not found.');

      var clean = validateEntryInput({
        subject: updates.subject !== undefined ? updates.subject : entry.subject,
        topic: updates.topic !== undefined ? updates.topic : entry.topic,
        questions: updates.questions !== undefined ? updates.questions : entry.questions,
        studyDate: updates.studyDate !== undefined ? updates.studyDate : entry.studyDate
      });

      var now = new Date().toISOString();
      var studyDateChanged = clean.studyDate !== entry.studyDate;
      entry.subject = clean.subject;
      entry.topic = clean.topic;
      entry.questions = clean.questions;
      entry.studyDate = clean.studyDate;
      entry.updatedAt = now;

      if (studyDateChanged) {
        entry.revisions = entry.revisions.map(function (rev, idx) {
          var days = rev.intervalDays || (state.settings.intervals[idx] ? state.settings.intervals[idx].days : 1);
          return {
            label: rev.label || ('R' + (idx + 1)),
            intervalDays: days,
            dueDate: DateUtils.addDaysISO(clean.studyDate, days),
            completed: Boolean(rev.completed),
            completedAt: rev.completed ? rev.completedAt : null,
            completedDate: rev.completed ? rev.completedDate : null,
            updatedAt: now,
            scheduleUpdatedAt: now,
            completedUpdatedAt: rev.completedUpdatedAt || (rev.completed ? rev.completedAt : null) || null
          };
        });
      }

      persist({ changedEntry: entry });
      return entry;
    }

    function deleteEntry(id) {
      var now = new Date().toISOString();
      for (var i = 0; i < state.entries.length; i++) {
        if (state.entries[i].id === id && isActiveEntry(state.entries[i])) {
          // Strip study content from tombstone while preserving causal epoch
          state.entries[i] = {
            id: state.entries[i].id,
            subject: '',
            topic: '',
            questions: 0,
            studyDate: '',
            createdAt: state.entries[i].createdAt,
            updatedAt: now,
            deletedAt: now,
            epoch: Math.max(state.entries[i].epoch || 0, (state.meta && state.meta.resetEpoch) || 0),
            revisions: []
          };
          persist({ changedEntry: state.entries[i] });
          return true;
        }
      }
      return false;
    }

    function toggleRevision(entryId, revisionIndex, forceCompleted) {
      var entry = getEntryById(entryId);
      if (!entry || !entry.revisions[revisionIndex]) {
        throw new Error('Revision not found.');
      }
      var rev = entry.revisions[revisionIndex];
      var nextCompleted =
        typeof forceCompleted === 'boolean' ? forceCompleted : !rev.completed;
      var plan = entry.revisionPlan;
      var now = new Date(Math.max(Date.now(), (Date.parse(entry.updatedAt) || 0) + 1)).toISOString();

      rev.completed = nextCompleted;
      rev.updatedAt = now;
      rev.completedUpdatedAt = now;
      if (nextCompleted) {
        rev.completedAt = now;
        rev.completedDate = DateUtils.getTodayISO();
      } else {
        rev.completedAt = null;
        rev.completedDate = null;
        if (plan && plan.stages.indexOf(rev.label) === -1) {
          plan.stages.push(rev.label);
          plan.stages.sort();
          plan.updatedAt = now;
        }
      }
      entry.updatedAt = now;
      persist({ changedEntry: entry });
      return rev;
    }

    function validateIntervals(dayValues) {
      if (!Array.isArray(dayValues) || dayValues.length < 1 || dayValues.length > 20) {
        throw new Error('Between 1 and 20 revision intervals are required.');
      }
      var newIntervals = dayValues.map(function (val, idx) {
        var num = parseInt(val, 10);
        if (isNaN(num) || num < 1 || num > 3650) {
          throw new Error('Interval R' + (idx + 1) + ' must be between 1 and 3650 days.');
        }
        return {
          label: 'R' + (idx + 1),
          days: num
        };
      });

      for (var i = 1; i < newIntervals.length; i++) {
        if (newIntervals[i].days <= newIntervals[i - 1].days) {
          throw new Error(
            'Intervals must strictly increase (' +
            newIntervals[i - 1].label + ': ' + newIntervals[i - 1].days + 'd vs ' +
            newIntervals[i].label + ': ' + newIntervals[i].days + 'd).'
          );
        }
      }

      return newIntervals;
    }

    function planEntrySchedule(entry, intervals, now) {
      var existing = revisionsByStage(entry.revisions);
      var stages = intervals.map(function (interval) { return interval.label; }).sort();
      var changes = { moved: 0, added: 0, removed: 0 };
      var revisions = intervals.map(function (interval) {
        var old = existing.get(interval.label);
        if (old && old.completed) return old;
        var dueDate = DateUtils.addDaysISO(entry.studyDate, interval.days);
        if (!old) changes.added += 1;
        else if (old.dueDate !== dueDate) changes.moved += 1;
        return {
          label: interval.label,
          intervalDays: interval.days,
          dueDate: dueDate,
          completed: false,
          completedAt: null,
          completedDate: null,
          updatedAt: now,
          scheduleUpdatedAt: now,
          completedUpdatedAt: old ? old.completedUpdatedAt : null
        };
      });
      existing.forEach(function (revision, stage) {
        if (stages.indexOf(stage) !== -1) return;
        if (revision.completed) revisions.push(revision);
        else changes.removed += 1;
      });
      return { revisions: sortRevisionStages(revisions), stages: stages, changes: changes };
    }

    function previewIntervalChanges(dayValues) {
      var intervals = validateIntervals(dayValues);
      var totals = { moved: 0, added: 0, removed: 0 };
      getEntries().forEach(function (entry) {
        var changes = planEntrySchedule(entry, intervals, null).changes;
        totals.moved += changes.moved;
        totals.added += changes.added;
        totals.removed += changes.removed;
      });
      return totals;
    }

    function updateIntervals(dayValues, applyToExistingPending) {
      var newIntervals = validateIntervals(dayValues);
      var now = new Date(Math.max(Date.now(), (Date.parse(state.settings.updatedAt) || 0) + 1)).toISOString();
      state.settings.intervals = newIntervals;
      state.settings.updatedAt = now;

      if (applyToExistingPending) {
        getEntries().forEach(function (entry) {
          var plan = entry.revisionPlan;
          var entryTime = new Date(Math.max(Date.parse(now), (Date.parse(entry.updatedAt) || 0) + 1,
            (Date.parse(plan && plan.updatedAt) || 0) + 1)).toISOString();
          var schedule = planEntrySchedule(entry, newIntervals, entryTime);
          entry.revisionPlan = { updatedAt: entryTime, stages: schedule.stages };
          entry.revisions = schedule.revisions;
          entry.updatedAt = entryTime;
        });
      }

      persist();
      return getIntervals();
    }

    function resetIntervalsToDefault(applyToExistingPending) {
      var defaults = DEFAULT_INTERVALS.map(function (it) {
        return it.days;
      });
      return updateIntervals(defaults, applyToExistingPending);
    }

    function getStudyLogForDate(dateISO) {
      var matching = state.entries.filter(function (e) {
        return isActiveEntry(e) && e.studyDate === dateISO;
      });
      var orderedSubjects = getSubjects();
      matching.forEach(function (e) {
        if (orderedSubjects.indexOf(e.subject) === -1) {
          orderedSubjects.push(e.subject);
        }
      });
      var groups = [];
      orderedSubjects.forEach(function (subj) {
        var items = matching.filter(function (e) {
          return e.subject === subj;
        });
        if (items.length > 0) {
          groups.push({ subject: subj, entries: items });
        }
      });
      return {
        totalEntries: matching.length,
        totalQuestions: matching.reduce(function (sum, e) {
          return sum + (e.questions || 0);
        }, 0),
        groups: groups
      };
    }

    function getRevisionsDueForDate(dateISO) {
      var list = [];
      var orderedSubjects = getSubjects();
      state.entries.forEach(function (entry) {
        if (!isActiveEntry(entry)) return;
        entry.revisions.forEach(function (rev, idx) {
          if (rev.dueDate === dateISO) {
            list.push({
              entry: entry,
              revision: rev,
              revisionIndex: idx
            });
          }
        });
      });

      list.sort(function (a, b) {
        if (a.revision.completed !== b.revision.completed) {
          return a.revision.completed ? 1 : -1;
        }
        var sA = orderedSubjects.indexOf(a.entry.subject);
        var sB = orderedSubjects.indexOf(b.entry.subject);
        if (sA === -1) sA = 999;
        if (sB === -1) sB = 999;
        var sDiff = sA - sB;
        if (sDiff !== 0) return sDiff;
        if (a.revisionIndex !== b.revisionIndex) {
          return a.revisionIndex - b.revisionIndex;
        }
        return a.entry.topic.localeCompare(b.entry.topic);
      });

      return list;
    }

    function getOverdueRevisions(referenceTodayISO) {
      var today = referenceTodayISO || DateUtils.getTodayISO();
      var orderedSubjects = getSubjects();
      var list = [];
      state.entries.forEach(function (entry) {
        if (!isActiveEntry(entry)) return;
        entry.revisions.forEach(function (rev, idx) {
          if (!rev.completed && DateUtils.compareISO(rev.dueDate, today) < 0) {
            list.push({
              entry: entry,
              revision: rev,
              revisionIndex: idx
            });
          }
        });
      });
      list.sort(function (a, b) {
        var sA = orderedSubjects.indexOf(a.entry.subject);
        var sB = orderedSubjects.indexOf(b.entry.subject);
        if (sA === -1) sA = 999;
        if (sB === -1) sB = 999;
        var sDiff = sA - sB;
        if (sDiff !== 0) return sDiff;
        if (a.revision.dueDate !== b.revision.dueDate) {
          return DateUtils.compareISO(a.revision.dueDate, b.revision.dueDate);
        }
        if (a.revisionIndex !== b.revisionIndex) {
          return a.revisionIndex - b.revisionIndex;
        }
        return a.entry.topic.localeCompare(b.entry.topic);
      });
      return list;
    }

    function getDateActivityMap() {
      var map = Object.create(null);
      function ensure(dateISO) {
        if (!map[dateISO]) {
          map[dateISO] = {
            studyCount: 0,
            dueTotal: 0,
            duePending: 0,
            dueCompleted: 0
          };
        }
        return map[dateISO];
      }

      state.entries.forEach(function (entry) {
        if (!isActiveEntry(entry)) return;
        ensure(entry.studyDate).studyCount += 1;
        entry.revisions.forEach(function (rev) {
          var cell = ensure(rev.dueDate);
          cell.dueTotal += 1;
          if (rev.completed) {
            cell.dueCompleted += 1;
          } else {
            cell.duePending += 1;
          }
        });
      });

      return map;
    }

    function searchEntries(filters) {
      var query = filters && typeof filters.query === 'string'
        ? filters.query.trim().toLowerCase()
        : '';
      var subject = filters && filters.subject ? filters.subject : '__ALL__';
      var dateFilter = filters && filters.dateISO ? filters.dateISO : '';

      var parsedQueryDate = query ? DateUtils.parseFlexibleDateInput(query) : null;

      var results = state.entries.filter(function (entry) {
        if (!isActiveEntry(entry)) return false;
        if (subject !== '__ALL__' && entry.subject !== subject) {
          return false;
        }

        if (dateFilter) {
          var matchesSelectedDate =
            entry.studyDate === dateFilter ||
            entry.revisions.some(function (r) {
              return r.dueDate === dateFilter;
            });
          if (!matchesSelectedDate) return false;
        }

        if (!query) return true;

        if (parsedQueryDate) {
          if (entry.studyDate === parsedQueryDate) return true;
          if (
            entry.revisions.some(function (r) {
              return r.dueDate === parsedQueryDate;
            })
          ) {
            return true;
          }
        }

        var topicMatch = entry.topic.toLowerCase().indexOf(query) !== -1;
        var subjectMatch = entry.subject.toLowerCase().indexOf(query) !== -1;
        var studyDDMM = DateUtils.formatDDMMYYYY(entry.studyDate).toLowerCase();
        var studyDisplay = DateUtils.formatDisplayDate(entry.studyDate).toLowerCase();
        var dateTextMatch =
          studyDDMM.indexOf(query) !== -1 ||
          studyDisplay.indexOf(query) !== -1 ||
          entry.studyDate.indexOf(query) !== -1 ||
          entry.revisions.some(function (r) {
            return (
              DateUtils.formatDDMMYYYY(r.dueDate).toLowerCase().indexOf(query) !== -1 ||
              DateUtils.formatDisplayDate(r.dueDate).toLowerCase().indexOf(query) !== -1
            );
          });

        return topicMatch || subjectMatch || dateTextMatch;
      });

      results.sort(compareStudyEntries);

      return results;
    }

    function getTopicSuggestions(subject) {
      var seen = Object.create(null);
      var list = [];
      state.entries.forEach(function (entry) {
        if (!isActiveEntry(entry)) return;
        if (subject && entry.subject !== subject) return;
        var key = entry.topic.trim().toLowerCase();
        if (!seen[key]) {
          seen[key] = true;
          list.push(entry.topic.trim());
        }
      });
      list.sort(function (a, b) {
        return a.localeCompare(b);
      });
      return list;
    }

    function getStats(referenceTodayISO, entries) {
      var today = referenceTodayISO || DateUtils.getTodayISO();
      var activeEntries = entries || getEntries();
      var totalTopics = activeEntries.length;
      var totalQuestions = 0;
      var totalRevisionsCompleted = 0;
      var totalRevisionsPending = 0;
      var overduePending = 0;
      var dueTodayPending = 0;
      var upcomingPending = 0;

      var orderedSubjects = getSubjects();
      var subjectMap = Object.create(null);
      function ensureBucket(subj) {
        if (!subjectMap[subj]) {
          subjectMap[subj] = {
            subject: subj,
            topicsCount: 0,
            questionsCount: 0,
            revisionsTotal: 0,
            revisionsCompleted: 0,
            revisionsPending: 0,
            overduePending: 0,
            dueTodayPending: 0,
            upcomingPending: 0
          };
        }
        return subjectMap[subj];
      }
      orderedSubjects.forEach(ensureBucket);

      activeEntries.forEach(function (entry) {
        if (orderedSubjects.indexOf(entry.subject) === -1) {
          orderedSubjects.push(entry.subject);
        }
        var bucket = ensureBucket(entry.subject);
        bucket.topicsCount += 1;
        bucket.questionsCount += entry.questions || 0;
        totalQuestions += entry.questions || 0;

        entry.revisions.forEach(function (rev) {
          bucket.revisionsTotal += 1;
          if (rev.completed) {
            bucket.revisionsCompleted += 1;
            totalRevisionsCompleted += 1;
          } else {
            bucket.revisionsPending += 1;
            totalRevisionsPending += 1;
            var due = DateUtils.compareISO(rev.dueDate, today);
            if (due < 0) {
              overduePending += 1;
              bucket.overduePending += 1;
            } else if (due === 0) {
              dueTodayPending += 1;
              bucket.dueTodayPending += 1;
            } else {
              upcomingPending += 1;
              bucket.upcomingPending += 1;
            }
          }
        });
      });

      return {
        totalTopics: totalTopics,
        totalQuestions: totalQuestions,
        totalRevisionsCompleted: totalRevisionsCompleted,
        totalRevisionsPending: totalRevisionsPending,
        overduePending: overduePending,
        dueTodayPending: dueTodayPending,
        upcomingPending: upcomingPending,
        bySubject: orderedSubjects.map(function (s) {
          return subjectMap[s];
        })
      };
    }

    function revisionCompletionDate(revision) {
      if (!revision.completed) return null;
      if (DateUtils.parseISO(revision.completedDate)) return revision.completedDate.trim();
      // Older backups have only an instant. Keep its calendar date stable across devices.
      var recorded = new Date(revision.completedAt || '');
      return Number.isFinite(recorded.getTime())
        ? DateUtils.toISO(recorded.getUTCFullYear(), recorded.getUTCMonth() + 1, recorded.getUTCDate())
        : null;
    }

    function getWeeklyReview(referenceDate, entries) {
      var today = DateUtils.parseISO(referenceDate) ? referenceDate : DateUtils.getTodayISO();
      var calendarDate = DateUtils.parseISO(today);
      var weekday = new Date(Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day)).getUTCDay();
      var monday = DateUtils.addDaysISO(today, -((weekday + 6) % 7));
      var review = { startDate: monday, endDate: today, topics: 0, questions: 0, completed: 0, bySubject: [] };
      var subjects = new Map();
      var studyDays = new Set();
      (entries || getEntries()).forEach(function (entry) {
        var studied = DateUtils.compareISO(entry.studyDate, monday) >= 0 && DateUtils.compareISO(entry.studyDate, today) <= 0;
        var completed = entry.revisions.filter(function (revision) {
          var date = revisionCompletionDate(revision);
          return date && DateUtils.compareISO(date, monday) >= 0 && DateUtils.compareISO(date, today) <= 0;
        }).length;
        if (!studied && !completed) return;

        if (!subjects.has(entry.subject)) {
          subjects.set(entry.subject, { subject: entry.subject, topics: 0, questions: 0, completed: 0 });
        }
        var subject = subjects.get(entry.subject);
        if (studied) {
          studyDays.add(entry.studyDate);
          subject.topics += 1;
          subject.questions += entry.questions;
          review.topics += 1;
          review.questions += entry.questions;
        }
        subject.completed += completed;
        review.completed += completed;
      });
      review.bySubject = Array.from(subjects.values()).sort(function (first, second) {
        return first.subject.localeCompare(second.subject);
      });
      review.studyDays = studyDays.size;
      return review;
    }

    function getSubjectMasteryTier(revisionsCompleted, revisionsTotal, topicsCount) {
      if (!topicsCount || !revisionsTotal) return { id: 'new', label: 'New' };
      var pct = (revisionsCompleted / revisionsTotal) * 100;
      if (pct >= 80 && revisionsCompleted >= 10) return { id: 'mastered', label: 'Mastered' };
      if (pct >= 50 && revisionsCompleted >= 5) return { id: 'strong', label: 'Strong' };
      if (revisionsCompleted >= 1 || topicsCount >= 1) return { id: 'building', label: 'Building' };
      return { id: 'starting', label: 'Starting' };
    }

    function getRankForLevel(level) {
      if (level >= 13) return { title: 'Master', nextTitle: null, levelsToNext: 0 };
      if (level >= 10) return { title: 'Exam-Ready', nextTitle: 'Master', levelsToNext: 13 - level };
      if (level >= 7) return { title: 'Sharp', nextTitle: 'Exam-Ready', levelsToNext: 10 - level };
      if (level >= 5) return { title: 'Consistent', nextTitle: 'Sharp', levelsToNext: 7 - level };
      if (level >= 3) return { title: 'Momentum', nextTitle: 'Consistent', levelsToNext: 5 - level };
      return { title: 'Foundation', nextTitle: 'Momentum', levelsToNext: 3 - level };
    }

    function getGamificationStats(referenceDate) {
      var today = referenceDate || DateUtils.getTodayISO();
      var start30 = DateUtils.addDaysISO(today, -29);
      var start7 = DateUtils.addDaysISO(today, -6);
      var entries = getEntries();
      var topicsXP = entries.length * 20;
      var totalQuestions = 0;
      var completedRevisions = 0;
      var revisionsXP = 0;
      var masteryXP = 0;
      var masteredTopics = 0;
      var dueTodayPendingCount = 0;
      var dueTodayXP = 0;
      var activeDateCounts = new Map();
      var subjectProgress = Object.create(null);

      function bumpActivity(iso) {
        if (!iso) return;
        activeDateCounts.set(iso, (activeDateCounts.get(iso) || 0) + 1);
      }

      entries.forEach(function (entry) {
        totalQuestions += entry.questions || 0;
        if (entry.studyDate) bumpActivity(entry.studyDate);

        if (!subjectProgress[entry.subject]) {
          subjectProgress[entry.subject] = { topics: 0, total: 0, completed: 0 };
        }
        var sp = subjectProgress[entry.subject];
        sp.topics += 1;

        var revs = Array.isArray(entry.revisions) ? entry.revisions : [];
        var completedInEntry = 0;
        sp.total += revs.length;
        revs.forEach(function (rev, idx) {
          var stageXP = 10 + Math.min(idx, 6) * 2;
          if (!rev.completed) {
            if (rev.dueDate && DateUtils.compareISO(rev.dueDate, today) === 0) {
              dueTodayPendingCount += 1;
              dueTodayXP += stageXP;
            }
            return;
          }
          completedInEntry += 1;
          completedRevisions += 1;
          sp.completed += 1;
          revisionsXP += stageXP;
          bumpActivity(revisionCompletionDate(rev));
        });
        if (revs.length > 0 && completedInEntry === revs.length) {
          masteredTopics += 1;
          masteryXP += 50;
        }
      });

      var questionsXP = Math.floor(totalQuestions / 5);
      var totalXP = topicsXP + questionsXP + revisionsXP + masteryXP;

      var level = 1;
      var remainingXP = totalXP;
      var nextLevelXP = 150;
      while (remainingXP >= nextLevelXP) {
        remainingXP -= nextLevelXP;
        level += 1;
        nextLevelXP = 150 + (level - 1) * 75;
      }

      var rankInfo = getRankForLevel(level);
      var activeDays30 = 0;
      var activeDays7 = 0;
      var sortedDates = [];
      activeDateCounts.forEach(function (_count, iso) {
        sortedDates.push(iso);
        if (DateUtils.compareISO(iso, start30) >= 0 && DateUtils.compareISO(iso, today) <= 0) {
          activeDays30 += 1;
        }
        if (DateUtils.compareISO(iso, start7) >= 0 && DateUtils.compareISO(iso, today) <= 0) {
          activeDays7 += 1;
        }
      });
      sortedDates.sort(DateUtils.compareISO);

      var bestStreak = 0;
      var run = 0;
      var prevDate = null;
      sortedDates.forEach(function (iso) {
        if (prevDate && DateUtils.diffDaysISO(prevDate, iso) === 1) {
          run += 1;
        } else {
          run = 1;
        }
        if (run > bestStreak) bestStreak = run;
        prevDate = iso;
      });

      var activeToday = activeDateCounts.has(today);
      var currentStreak = 0;
      var cursor = activeToday ? today : DateUtils.addDaysISO(today, -1);
      while (activeDateCounts.has(cursor)) {
        currentStreak += 1;
        cursor = DateUtils.addDaysISO(cursor, -1);
      }

      var activity30 = [];
      for (var d = 0; d < 30; d += 1) {
        var iso = DateUtils.addDaysISO(start30, d);
        activity30.push({ iso: iso, count: activeDateCounts.get(iso) || 0 });
      }

      var momentum;
      if (activeDays7 >= 5 || (dueTodayPendingCount === 0 && activeToday)) {
        momentum = { id: 'locked', label: 'Locked In', hint: 'Strong weekly rhythm — keep your steady pace.' };
      } else if (activeDays7 >= 3) {
        momentum = { id: 'steady', label: 'Steady', hint: 'Good consistency this week. Stay on schedule.' };
      } else if (activeDays7 >= 1) {
        momentum = { id: 'warming', label: 'Warming Up', hint: 'Building momentum — one review session adds up.' };
      } else {
        momentum = { id: 'fresh', label: 'Fresh Start', hint: 'One topic or revision gets momentum going today.' };
      }

      var hasMasteredSubject = Object.keys(subjectProgress).some(function (subj) {
        var sp = subjectProgress[subj];
        return getSubjectMasteryTier(sp.completed, sp.total, sp.topics).id === 'mastered';
      });

      var achievements = [
        { id: 'first_topic', title: 'First Step', desc: 'Log 1 study topic', unlocked: entries.length >= 1 },
        { id: 'streak_3', title: '3-Day Streak', desc: 'Stay active 3 days in a row', unlocked: bestStreak >= 3 },
        { id: 'streak_7', title: '7-Day Streak', desc: 'Stay active 7 days in a row', unlocked: bestStreak >= 7 },
        { id: 'rev_25', title: '25 Revisions', desc: 'Complete 25 spaced revisions', unlocked: completedRevisions >= 25 },
        { id: 'rev_100', title: '100 Revisions', desc: 'Complete 100 spaced revisions', unlocked: completedRevisions >= 100 },
        { id: 'q_500', title: '500 Questions', desc: 'Solve 500 questions', unlocked: totalQuestions >= 500 },
        { id: 'first_mastery', title: 'First Mastery', desc: 'Complete all stages of 1 topic', unlocked: masteredTopics >= 1 },
        { id: 'subject_mastered', title: 'Subject Mastered', desc: 'Reach Mastered tier in a subject', unlocked: hasMasteredSubject }
      ];

      return {
        totalXP: totalXP,
        level: level,
        rank: rankInfo.title,
        nextRank: rankInfo.nextTitle,
        levelsToNextRank: rankInfo.levelsToNext,
        levelXP: remainingXP,
        nextLevelXP: nextLevelXP,
        progressPct: nextLevelXP > 0 ? Math.min(100, Math.round((remainingXP / nextLevelXP) * 100)) : 0,
        masteredTopics: masteredTopics,
        totalTopics: entries.length,
        totalQuestions: totalQuestions,
        completedRevisions: completedRevisions,
        xpBreakdown: {
          topicsXP: topicsXP,
          questionsXP: questionsXP,
          revisionsXP: revisionsXP,
          masteryXP: masteryXP
        },
        dueTodayPendingCount: dueTodayPendingCount,
        dueTodayXP: dueTodayXP,
        activeDays30: activeDays30,
        activeDays7: activeDays7,
        activeToday: activeToday,
        currentStreak: currentStreak,
        bestStreak: bestStreak,
        activity30: activity30,
        momentum: momentum,
        achievements: achievements
      };
    }

    function getSubjectDetails(subject, referenceDate) {
      var today = referenceDate || DateUtils.getTodayISO();
      var entries = getEntries().filter(function (entry) { return entry.subject === subject; });
      var reviewItems = [];
      var records = entries.map(function (entry) {
        var completed = 0;
        var lastRevised = null;
        var nextDue = null;
        var dueToday = null;
        var nextUpcoming = null;
        entry.revisions.forEach(function (revision) {
          if (revision.completed) {
            completed += 1;
            var date = revisionCompletionDate(revision);
            if (date && (!lastRevised || DateUtils.compareISO(date, lastRevised) > 0)) lastRevised = date;
            return;
          }
          if (!nextDue || DateUtils.compareISO(revision.dueDate, nextDue.dueDate) < 0) nextDue = revision;
          var due = DateUtils.compareISO(revision.dueDate, today);
          if (!dueToday && due === 0) dueToday = revision;
          if (due > 0 && (!nextUpcoming || DateUtils.compareISO(revision.dueDate, nextUpcoming) < 0)) {
            nextUpcoming = revision.dueDate;
          }
        });
        var review = dueToday || nextDue;
        if (review && DateUtils.compareISO(review.dueDate, today) <= 0) reviewItems.push({ entry: entry, revision: review });
        return {
          entry: entry, completed: completed, lastRevised: lastRevised, nextDue: nextDue && nextDue.dueDate,
          hasDueToday: Boolean(dueToday), nextUpcoming: nextUpcoming
        };
      });
      reviewItems.sort(function (a, b) {
        return Number(DateUtils.compareISO(b.revision.dueDate, today) === 0) -
          Number(DateUtils.compareISO(a.revision.dueDate, today) === 0) ||
          DateUtils.compareISO(a.revision.dueDate, b.revision.dueDate) ||
          a.entry.topic.localeCompare(b.entry.topic) || compareEntryIds(a.entry, b.entry);
      });
      var topics = new Set();
      reviewItems = reviewItems.filter(function (item) {
        var topic = item.entry.topic.toLowerCase();
        if (topics.has(topic)) return false;
        topics.add(topic);
        return true;
      });
      records.sort(function (a, b) { return compareStudyEntries(a.entry, b.entry); });
      var stats = getStats(today, entries).bySubject.find(function (row) { return row.subject === subject; });
      return { stats: stats, week: getWeeklyReview(today, entries), records: records, reviewItems: reviewItems };
    }

    function filterSubjectRecords(records, filters, today) {
      var query = filters.query.trim().toLowerCase();
      var status = filters.status;
      var matches = records.filter(function (record) {
        if (query && record.entry.topic.toLowerCase().indexOf(query) === -1) return false;
        if (status === 'today') return record.hasDueToday;
        if (status === 'overdue') return record.nextDue && DateUtils.compareISO(record.nextDue, today) < 0;
        if (status === 'upcoming') return Boolean(record.nextUpcoming);
        if (status === 'completed') return !record.nextDue;
        return true;
      });

      if (filters.sort === 'topic') {
        matches.sort(function (a, b) {
          return a.entry.topic.localeCompare(b.entry.topic, undefined, { sensitivity: 'base' }) ||
            compareStudyEntries(a.entry, b.entry);
        });
      } else if (filters.sort === 'priority') {
        matches.sort(function (a, b) {
          if (status === 'all' && a.hasDueToday !== b.hasDueToday) return a.hasDueToday ? -1 : 1;
          if (status === 'today' || (status === 'all' && a.hasDueToday)) return compareStudyEntries(a.entry, b.entry);
          var aDate = status === 'upcoming' ? a.nextUpcoming : a.nextDue;
          var bDate = status === 'upcoming' ? b.nextUpcoming : b.nextDue;
          if (aDate && bDate) {
            return DateUtils.compareISO(aDate, bDate) || compareStudyEntries(a.entry, b.entry);
          }
          return Number(Boolean(bDate)) - Number(Boolean(aDate)) || compareStudyEntries(a.entry, b.entry);
        });
      }
      return matches;
    }

    function compareEntryIds(a, b) {
      return a.id === b.id ? 0 : (a.id < b.id ? -1 : 1);
    }

    function compareStudyEntries(a, b) {
      return DateUtils.compareISO(b.studyDate, a.studyDate) ||
        String(b.createdAt).localeCompare(String(a.createdAt)) || compareEntryIds(a, b);
    }

    function exportData(snapshot) {
      snapshot = snapshot || state;
      return serializeBackup(snapshot, copyStudyPreferences(snapshot));
    }

    function exportSyncData() {
      return serializeBackup(state, undefined);
    }

    function matchesSyncBackup(raw) {
      var payload = raw && (raw.data || raw);
      if (!payload || !Array.isArray(payload.entries)) return false;

      function comparable(snapshot) {
        var normalized = sanitizeState(snapshot);
        var settings = normalized.settings;
        settings.subjectColors = Object.keys(settings.subjectColors).sort().map(function (subject) {
          return [subject, settings.subjectColors[subject]];
        });
        return JSON.stringify([
          normalized.meta.resetEpoch, normalized.meta.resetId, normalized.meta.resetAt, settings,
          normalized.entries.sort(function (a, b) { return a.id.localeCompare(b.id); })
        ]);
      }

      return comparable(state) === comparable(payload);
    }

    function compactRevisionForBackup(rev, entryTimestamp) {
      var out = {
        label: rev.label,
        intervalDays: rev.intervalDays,
        dueDate: rev.dueDate
      };
      var completed = Boolean(rev.completed);
      if (completed) {
        out.completed = true;
        if (rev.completedAt) out.completedAt = rev.completedAt;
        if (rev.completedDate) out.completedDate = rev.completedDate;
      }
      var defaultUpdatedAt = (completed ? rev.completedAt : null) || entryTimestamp || '';
      if (rev.updatedAt && rev.updatedAt !== defaultUpdatedAt) {
        out.updatedAt = rev.updatedAt;
      }
      if (rev.scheduleUpdatedAt && rev.scheduleUpdatedAt !== entryTimestamp) {
        out.scheduleUpdatedAt = rev.scheduleUpdatedAt;
      }
      var defaultCompletedUpdatedAt = (completed ? rev.completedAt : null) || '';
      if (rev.completedUpdatedAt && rev.completedUpdatedAt !== defaultCompletedUpdatedAt) {
        out.completedUpdatedAt = rev.completedUpdatedAt;
      }
      return out;
    }

    function compactEntryForBackup(entry) {
      var entryTimestamp = entry.updatedAt || entry.createdAt || '';
      var out = {
        id: entry.id,
        subject: entry.subject,
        topic: entry.topic,
        questions: entry.questions,
        studyDate: entry.studyDate,
        createdAt: entry.createdAt
      };
      if (entry.updatedAt && entry.updatedAt !== entry.createdAt) {
        out.updatedAt = entry.updatedAt;
      }
      if (entry.deletedAt) {
        out.deletedAt = entry.deletedAt;
      }
      if (entry.epoch) {
        out.epoch = entry.epoch;
      }
      out.revisions = Array.isArray(entry.revisions)
        ? entry.revisions.map(function (rev) { return compactRevisionForBackup(rev, entryTimestamp); })
        : [];
      if (entry.revisionPlan) {
        out.revisionPlan = entry.revisionPlan;
      }
      return out;
    }

    function serializeBackup(snapshot, preferences) {
      var meta = Object.assign({}, snapshot.meta, { studyPreferences: preferences });
      var compactSnapshot = Object.assign({}, snapshot, {
        meta: meta,
        entries: Array.isArray(snapshot.entries)
          ? snapshot.entries.map(compactEntryForBackup)
          : []
      });
      return JSON.stringify({
        app: 'SSC Smart Revision Tracker',
        exportedAt: new Date().toISOString(),
        data: compactSnapshot
      });
    }

    function saveRecoverySnapshot() {
      var snap = exportData();
      recoveryCache = snap;
      var saved = false;
      try {
        storage.setItem(RECOVERY_KEY, snap);
        saved = true;
      } catch (e) {}
      if (!storageAdapter && global.SSCIndexedDB && typeof global.SSCIndexedDB.setMeta === 'function') {
        return global.SSCIndexedDB.setMeta(RECOVERY_KEY, snap)
          .then(function () { return true; })
          .catch(function (err) {
            if (!saved) reportStorageError(err);
            return saved;
          });
      }
      return Promise.resolve(saved);
    }

    function hasRecoverySnapshot() {
      if (recoveryCache) return true;
      try {
        return Boolean(storage.getItem(RECOVERY_KEY));
      } catch (e) {
        return false;
      }
    }

    function createReplacementState(payload, current) {
      current = current || state;
      var replacement = sanitizeState(payload);
      var epoch = current.entries.concat(replacement.entries).reduce(function (max, entry) {
        return Math.max(max, entry.epoch || 0);
      }, Math.max(current.meta.resetEpoch || 0, replacement.meta.resetEpoch || 0)) + 1;
      var now = new Date().toISOString();
      replacement.meta.deviceId = current.meta.deviceId;
      replacement.meta.lastSyncedAt = current.meta.lastSyncedAt;
      replacement.meta.localRevision = Math.max(current.meta.localRevision || 0, state.meta.localRevision || 0);
      replacement.meta.resetEpoch = epoch;
      replacement.meta.resetAt = now;
      replacement.meta.resetId = generateDeviceId();
      var previousPreferences = copyStudyPreferences(current);
      replacement.meta.studyPreferences = replacement.meta.studyPreferences
        ? stampStudyPreferences(replacement.meta.studyPreferences, previousPreferences)
        : previousPreferences;
      replacement.settings.updatedAt = now;
      replacement.entries.forEach(function (entry) {
        entry.epoch = epoch;
        entry.updatedAt = now;
        if (entry.revisionPlan) entry.revisionPlan.updatedAt = now;
        entry.revisions.forEach(function (revision) {
          revision.updatedAt = now;
          revision.scheduleUpdatedAt = now;
          revision.completedUpdatedAt = now;
        });
      });
      return replacement;
    }

    function getRecoveryBackup() {
      var raw = recoveryCache;
      if (!raw) {
        try {
          raw = storage.getItem(RECOVERY_KEY);
        } catch (e) {}
      }
      if (!raw) {
        throw new Error('No recovery snapshot available.');
      }
      return raw;
    }

    function restoreRecoverySnapshot() {
      var raw = getRecoveryBackup();
      var validated = validateBackup(raw);
      state = createReplacementState(validated.payload);
      persist();
      return state;
    }

    function restoreRecoverySnapshotAsync() {
      return Promise.resolve().then(function () {
        var raw = getRecoveryBackup();
        var validated = validateBackup(raw);
        return commitReplacement(function () { return validated.payload; }, raw);
      });
    }

    function importData(jsonString, replaceSyncedLog) {
      var validated = validateBackup(jsonString);
      saveRecoverySnapshot();

      if (replaceSyncedLog) {
        state = createReplacementState(validated.payload);
        persist();
        return state;
      }
      var currentDeviceId = state.meta && state.meta.deviceId ? state.meta.deviceId : generateDeviceId();
      var currentLastSynced = state.meta ? state.meta.lastSyncedAt : null;
      var currentRevision = (state.meta && state.meta.localRevision) || 0;
      var currentResetEpoch = (state.meta && state.meta.resetEpoch) || 0;
      var currentResetId = state.meta.resetId;
      var previousPreferences = getStudyPreferences();
      state = sanitizeState(validated.payload);
      state.meta.studyPreferences = state.meta.studyPreferences
        ? stampStudyPreferences(state.meta.studyPreferences, previousPreferences)
        : previousPreferences;
      state.meta.deviceId = currentDeviceId;
      state.meta.lastSyncedAt = currentLastSynced;
      state.meta.localRevision = currentRevision;
      if (currentResetEpoch > state.meta.resetEpoch) state.meta.resetId = currentResetId;
      state.meta.resetEpoch = Math.max(currentResetEpoch, state.meta.resetEpoch || 0);
      state.entries.forEach(function (e) {
        if ((e.epoch || 0) < state.meta.resetEpoch) {
          e.epoch = state.meta.resetEpoch;
        }
      });
      persist();
      return state;
    }

    function importDataAsync(jsonString) {
      var validated = validateBackup(jsonString);
      return commitReplacement(function () { return validated.payload; });
    }

    function commitReplacement(selectPayload, retainedRecovery) {
      function prepare(current) {
        var nextState = createReplacementState(selectPayload(current), current);
        nextState.meta.localRevision += 1;
        nextState.meta.lastModifiedAt = nextState.meta.resetAt;
        nextState.meta.isDirty = true;
        return { state: nextState, recovery: retainedRecovery || exportData(current) };
      }

      var useIndexedDB = !storageAdapter && global.SSCIndexedDB;
      var commit = useIndexedDB
        ? global.SSCIndexedDB.replaceState('app_meta', RECOVERY_KEY, function (meta, entries) {
          return prepare(meta ? sanitizeState({
            version: meta.version, settings: meta.settings, meta: meta.meta, entries: entries
          }) : state);
        })
        : Promise.resolve().then(function () {
          if (!durableStorage) throw new Error('Cannot replace your study log without a durable recovery copy.');
          var stored = loadState();
          var current = stored.meta.resetEpoch > state.meta.resetEpoch ||
            (stored.meta.resetEpoch === state.meta.resetEpoch && stored.meta.localRevision > state.meta.localRevision)
            ? stored : state;
          var result = prepare(current);
          storage.setItem(RECOVERY_KEY, result.recovery);
          storage.setItem(STORAGE_KEY, JSON.stringify(result.state));
          return result;
        });

      return commit.then(function (result) {
        state = result.state;
        recoveryCache = result.recovery;
        if (useIndexedDB) {
          try {
            storage.setItem(RECOVERY_KEY, result.recovery);
            storage.setItem(STORAGE_KEY, JSON.stringify(state));
          } catch (e) {}
        }
        clearStorageError();
        broadcastCommit('full-sync', null);
        notifyListeners();
        return state;
      });
    }

    function clearAllData() {
      var deviceId = state.meta && state.meta.deviceId ? state.meta.deviceId : generateDeviceId();
      var lastSyncedAt = state.meta ? state.meta.lastSyncedAt : null;
      var currentRevision = (state.meta && state.meta.localRevision) || 0;
      var preferences = getStudyPreferences();
      var maxEntryEpoch = state.entries.reduce(function (m, e) {
        return Math.max(m, (e && e.epoch) || 0);
      }, 0);
      var nextResetEpoch = Math.max((state.meta && state.meta.resetEpoch) || 0, maxEntryEpoch) + 1;
      var now = new Date().toISOString();

      saveRecoverySnapshot();
      state = createDefaultState(deviceId);
      state.entries = [];
      state.settings.updatedAt = now;
      state.meta.lastSyncedAt = lastSyncedAt;
      state.meta.resetAt = now;
      state.meta.resetEpoch = nextResetEpoch;
      state.meta.resetId = generateDeviceId();
      state.meta.studyPreferences = preferences;
      state.meta.localRevision = currentRevision;
      persist();
    }

    function mergeEntryPair(localEntry, remoteEntry) {
      var localDeleted = Boolean(localEntry.deletedAt);
      var remoteDeleted = Boolean(remoteEntry.deletedAt);
      var localTs = localEntry.updatedAt || localEntry.createdAt || '';
      var remoteTs = remoteEntry.updatedAt || remoteEntry.createdAt || '';

      if (localDeleted || remoteDeleted) {
        if (remoteDeleted && !localDeleted) {
          if (remoteTs >= localTs) {
            return { entry: remoteEntry, changedLocal: true, needsPush: false };
          }
          return { entry: localEntry, changedLocal: false, needsPush: true };
        }
        if (localDeleted && !remoteDeleted) {
          if (localTs >= remoteTs) {
            return { entry: localEntry, changedLocal: false, needsPush: true };
          }
          return { entry: remoteEntry, changedLocal: true, needsPush: false };
        }
        return remoteTs > localTs
          ? { entry: remoteEntry, changedLocal: true, needsPush: false }
          : { entry: localEntry, changedLocal: false, needsPush: localTs > remoteTs };
      }

      // Merge the applied schedule separately from each stage's completion.
      var useRemoteBase = remoteTs > localTs;
      var base = useRemoteBase ? JSON.parse(JSON.stringify(remoteEntry)) : JSON.parse(JSON.stringify(localEntry));
      var changedLocal = useRemoteBase;
      var needsPush = localTs > remoteTs;
      var localPlan = localEntry.revisionPlan;
      var remotePlan = remoteEntry.revisionPlan;
      var localPlanKey = localPlan ? localPlan.updatedAt + JSON.stringify(localPlan.stages) : '';
      var remotePlanKey = remotePlan ? remotePlan.updatedAt + JSON.stringify(remotePlan.stages) : '';
      base.revisionPlan = remotePlanKey > localPlanKey ? remotePlan : localPlan;
      if (remotePlanKey > localPlanKey) changedLocal = true;
      if (localPlanKey > remotePlanKey) needsPush = true;
      var activeStages = base.revisionPlan ? new Set(base.revisionPlan.stages) : null;
      var localStages = revisionsByStage(localEntry.revisions);
      var remoteStages = revisionsByStage(remoteEntry.revisions);
      var stages = new Set(Array.from(localStages.keys()).concat(Array.from(remoteStages.keys())));
      var mergedRevs = [];
      stages.forEach(function (stage) {
        var lRev = localStages.get(stage);
        var rRev = remoteStages.get(stage);
        var retired = activeStages && !activeStages.has(stage);
        if (retired && !(lRev && lRev.completed) && !(rRev && rRev.completed)) {
          if (lRev) changedLocal = true;
          if (rRev) needsPush = true;
          return;
        }
        if (!lRev) {
          mergedRevs.push(rRev);
          changedLocal = true;
          return;
        }
        if (!rRev) {
          mergedRevs.push(lRev);
          needsPush = true;
          return;
        }
        var lSchedTs = lRev.scheduleUpdatedAt || lRev.updatedAt || localTs;
        var rSchedTs = rRev.scheduleUpdatedAt || rRev.updatedAt || remoteTs;
        var lCompTs = lRev.completedUpdatedAt || lRev.completedAt || (lRev.scheduleUpdatedAt ? '' : (lRev.updatedAt || localTs));
        var rCompTs = rRev.completedUpdatedAt || rRev.completedAt || (rRev.scheduleUpdatedAt ? '' : (rRev.updatedAt || remoteTs));

        var schedWinner = rSchedTs > lSchedTs ? rRev : lRev;
        var compWinner = rCompTs > lCompTs
          ? rRev
          : (lCompTs > rCompTs ? lRev : (rRev.completed && !lRev.completed ? rRev : lRev));

        if (retired && !compWinner.completed) {
          changedLocal = true;
          needsPush = true;
          return;
        }

        if (schedWinner === rRev && (rRev.dueDate !== lRev.dueDate || rRev.intervalDays !== lRev.intervalDays)) {
          changedLocal = true;
        } else if (schedWinner === lRev && (rRev.dueDate !== lRev.dueDate || rRev.intervalDays !== lRev.intervalDays)) {
          needsPush = true;
        }

        if (compWinner === rRev && rRev.completed !== lRev.completed) {
          changedLocal = true;
        } else if (compWinner === lRev && rRev.completed !== lRev.completed) {
          needsPush = true;
        }

        mergedRevs.push({
          label: schedWinner.label,
          intervalDays: schedWinner.intervalDays,
          dueDate: schedWinner.dueDate,
          completed: Boolean(compWinner.completed),
          completedAt: compWinner.completed ? compWinner.completedAt || null : null,
          completedDate: compWinner.completed ? compWinner.completedDate || null : null,
          updatedAt: rCompTs > lCompTs ? rCompTs : (lSchedTs > rSchedTs ? lSchedTs : (rSchedTs > lSchedTs ? rSchedTs : lCompTs)),
          scheduleUpdatedAt: rSchedTs > lSchedTs ? rSchedTs : lSchedTs,
          completedUpdatedAt: rCompTs > lCompTs ? rCompTs : lCompTs
        });
      });
      base.revisions = sortRevisionStages(mergedRevs);
      if (changedLocal && needsPush) {
        var now = new Date().toISOString();
        if (now > base.updatedAt) base.updatedAt = now;
      }
      return { entry: base, changedLocal: changedLocal, needsPush: needsPush };
    }

    function readRemote(raw) {
      return sanitizeState(raw && raw.data ? raw.data : raw);
    }

    function hasCompetingReplacement(local, remote) {
      return local.meta.resetEpoch > 0 &&
        local.meta.resetEpoch === remote.meta.resetEpoch &&
        local.meta.resetId !== remote.meta.resetId &&
        // An older client can carry the same reset timestamp without its ID.
        (Boolean(local.meta.resetId && remote.meta.resetId) || local.meta.resetAt !== remote.meta.resetAt);
    }

    function collectReplacementGroups(backups, current) {
      var local = sanitizeState(current);
      var snapshots = [local].concat(backups.map(readRemote));
      var epoch = snapshots.reduce(function (max, snapshot) { return Math.max(max, snapshot.meta.resetEpoch); }, 0);
      if (epoch === 0) return [];
      snapshots = snapshots.filter(function (snapshot) { return snapshot.meta.resetEpoch === epoch; });
      var explicitIds = new Map();
      snapshots.forEach(function (snapshot) {
        var meta = snapshot.meta;
        if (!meta.resetId) return;
        if (!explicitIds.has(meta.resetAt)) explicitIds.set(meta.resetAt, new Set());
        explicitIds.get(meta.resetAt).add(meta.resetId);
      });
      var groups = new Map();
      snapshots.forEach(function (snapshot) {
        var meta = snapshot.meta;
        var ids = explicitIds.get(meta.resetAt);
        var key = meta.resetId || (ids && ids.size === 1 ? ids.values().next().value : '');
        if (!key) key = explicitIds.size ? 'legacy:' + (meta.resetAt || '') : 'legacy';
        var match = groups.get(key);
        if (match) {
          match.backups.push(snapshot);
        } else {
          groups.set(key, {
            key: key,
            snapshot: snapshot,
            backups: [snapshot],
            local: snapshot === local
          });
        }
      });
      return Array.from(groups.values());
    }

    function getReplacementChoices(backups) {
      var groups = collectReplacementGroups(backups, state);
      if (groups.length < 2) return [];
      return groups.map(function (group) {
        var entries = mergeReplacementGroup(group).entries.filter(isActiveEntry);
        return {
          key: group.key,
          local: group.local,
          date: group.snapshot.meta.resetAt,
          count: entries.length,
          topics: entries.slice(0, 3).map(function (entry) { return entry.topic; })
        };
      });
    }

    function mergeReplacementGroup(group, current) {
      var merged = sanitizeState(current || group.snapshot);
      group.backups.slice(1).forEach(function (backup) {
        reconcileStates(merged, backup);
      });
      return merged;
    }

    function resolveReplacement(backups, key) {
      var expectedEpoch = state.meta.resetEpoch;
      var expectedId = state.meta.resetId;
      return commitReplacement(function (current) {
        if (current.meta.resetEpoch !== expectedEpoch || current.meta.resetId !== expectedId) {
          throw new Error('The study log changed in another tab. Sync again to review the current backups.');
        }
        var selected = collectReplacementGroups(backups, current).find(function (group) { return group.key === key; });
        if (!selected) throw new Error('That backup has changed. Sync again to review the available backups.');

        var payload = mergeReplacementGroup(selected, selected.local ? current : null);
        payload.settings.notifications = current.settings.notifications;
        payload.meta.studyPreferences = null;
        return payload;
      });
    }

    function reconcileStates(local, remote) {
      var needsPush = Boolean(local.meta.isDirty);
      var changedLocal = false;

      var localResetEpoch = local.meta.resetEpoch || 0;
      var remoteResetEpoch = remote.meta.resetEpoch || 0;
      var effectiveResetEpoch = Math.max(localResetEpoch, remoteResetEpoch);

      var localResetAt = local.meta.resetAt || '';
      var remoteResetAt = remote.meta.resetAt || '';
      var effectiveResetAt = localResetAt > remoteResetAt ? localResetAt : remoteResetAt;

      if (remoteResetEpoch > localResetEpoch) {
        local.meta.resetEpoch = remoteResetEpoch;
        local.meta.resetAt = remote.meta.resetAt;
        local.meta.resetId = remote.meta.resetId;
        changedLocal = true;
      } else if (localResetEpoch > remoteResetEpoch) {
        needsPush = true;
      } else if (localResetEpoch === 0) {
        if (remoteResetAt > localResetAt) {
          local.meta.resetAt = remoteResetAt;
          changedLocal = true;
        } else if (localResetAt > remoteResetAt) {
          needsPush = true;
        }
      } else if (!local.meta.resetId && remote.meta.resetId) {
        local.meta.resetId = remote.meta.resetId;
        changedLocal = true;
      }

      function isWipedByReset(entry) {
        var ep = entry.epoch || 0;
        if (effectiveResetEpoch > 0) {
          return ep < effectiveResetEpoch;
        }
        var ts = entry.updatedAt || entry.createdAt || '';
        return Boolean(effectiveResetAt && ts <= effectiveResetAt);
      }

      var localMap = Object.create(null);
      local.entries.forEach(function (localEntry) {
        if (isWipedByReset(localEntry)) {
          changedLocal = true;
          return;
        }
        localMap[localEntry.id] = localEntry;
      });

      var remoteMap = Object.create(null);
      remote.entries.forEach(function (remoteEntry) {
        if (isWipedByReset(remoteEntry)) {
          needsPush = true;
          return;
        }
        remoteMap[remoteEntry.id] = remoteEntry;
      });

      var mergedMap = Object.create(null);
      Object.keys(localMap).forEach(function (id) {
        if (!remoteMap[id]) {
          mergedMap[id] = localMap[id];
          needsPush = true;
        } else {
          var res = mergeEntryPair(localMap[id], remoteMap[id]);
          mergedMap[id] = res.entry;
          if (res.changedLocal) changedLocal = true;
          if (res.needsPush) needsPush = true;
        }
      });

      Object.keys(remoteMap).forEach(function (id) {
        if (!localMap[id]) {
          mergedMap[id] = remoteMap[id];
          changedLocal = true;
        }
      });

      var mergedEntries = Object.keys(mergedMap).map(function (id) {
        return mergedMap[id];
      });

      // Replacements win over settings from earlier generations, even with clock skew.
      var localSettingsTs = local.settings.updatedAt || '';
      var remoteSettingsTs = (remote.settings && remote.settings.updatedAt) || '';
      var settingsOrder = remoteResetEpoch === localResetEpoch
        ? remoteSettingsTs.localeCompare(localSettingsTs)
        : remoteResetEpoch - localResetEpoch;
      if (settingsOrder > 0) {
        local.settings = {
          intervals: cloneIntervals(remote.settings.intervals),
          subjects: sanitizeSubjectsList(remote.settings.subjects),
          subjectColors: sanitizeSubjectColors(remote.settings.subjectColors),
          notifications: local.settings.notifications || sanitizeNotificationSettings(null),
          updatedAt: remote.settings.updatedAt
        };
        changedLocal = true;
      } else if (settingsOrder < 0) {
        needsPush = true;
      }

      local.entries = mergedEntries;

      return {
        merged: true,
        changedLocal: changedLocal,
        needsPush: needsPush
      };
    }

    function mergeWithRemote(remoteRaw) {
      var remote = readRemote(remoteRaw);
      if (hasCompetingReplacement(state, remote)) {
        return { merged: false, conflict: true, changedLocal: false, needsPush: false };
      }
      var result = reconcileStates(state, remote);
      if (result.changedLocal) persist({ skipMarkDirty: true });
      return result;
    }

    function getSyncMeta() {
      return {
        deviceId: state.meta ? state.meta.deviceId : null,
        lastSyncedAt: state.meta ? state.meta.lastSyncedAt : null,
        lastModifiedAt: state.meta ? state.meta.lastModifiedAt : null,
        localRevision: state.meta ? (state.meta.localRevision || 0) : 0,
        resetAt: state.meta ? state.meta.resetAt : null,
        isDirty: state.meta ? Boolean(state.meta.isDirty) : false,
        storageError: storageError
      };
    }

    function markSynced(syncedAtISO, expectedRevision) {
      if (!state.meta) {
        state.meta = {
          deviceId: generateDeviceId(),
          lastSyncedAt: null,
          lastModifiedAt: null,
          localRevision: 0,
          resetAt: null,
          isDirty: false
        };
      }
      state.meta.lastSyncedAt = syncedAtISO || new Date().toISOString();
      var currentRev = state.meta.localRevision || 0;
      if (typeof expectedRevision === 'number' && expectedRevision !== currentRev) {
        // Newer local edits happened while upload was in-flight; keep isDirty true!
        state.meta.isDirty = true;
        persist({ skipMarkDirty: true, metadataOnly: true });
        return false;
      }
      state.meta.isDirty = false;
      persist({ skipMarkDirty: true, metadataOnly: true });
      return true;
    }

    return {
      SUBJECTS: SUBJECTS,
      DEFAULT_INTERVALS: DEFAULT_INTERVALS,
      SUBJECT_COLOR_PALETTE: SUBJECT_COLOR_PALETTE,
      subscribe: subscribe,
      hydrateFromIDB: hydrateFromIDB,
      getState: getState,
      getIntervals: getIntervals,
      getStudyPreferences: getStudyPreferences,
      updateStudyPreferences: updateStudyPreferences,
      getSubjects: getSubjects,
      getSubjectColor: getSubjectColor,
      updateSubjects: updateSubjects,
      moveSubject: moveSubject,
      resetSubjectsToDefault: resetSubjectsToDefault,
      getNotificationSettings: getNotificationSettings,
      updateNotificationSettings: updateNotificationSettings,
      getEntries: getEntries,
      getEntryById: getEntryById,
      addEntry: addEntry,
      updateEntry: updateEntry,
      deleteEntry: deleteEntry,
      toggleRevision: toggleRevision,
      updateIntervals: updateIntervals,
      previewIntervalChanges: previewIntervalChanges,
      resetIntervalsToDefault: resetIntervalsToDefault,
      getStudyLogForDate: getStudyLogForDate,
      getRevisionsDueForDate: getRevisionsDueForDate,
      getOverdueRevisions: getOverdueRevisions,
      getDateActivityMap: getDateActivityMap,
      searchEntries: searchEntries,
      getTopicSuggestions: getTopicSuggestions,
      getStats: getStats,
      getWeeklyReview: getWeeklyReview,
      getGamificationStats: getGamificationStats,
      getSubjectMasteryTier: getSubjectMasteryTier,
      getSubjectDetails: getSubjectDetails,
      filterSubjectRecords: filterSubjectRecords,
      getRevisionCompletionDate: revisionCompletionDate,
      validateBackup: validateBackup,
      exportData: exportData,
      exportSyncData: exportSyncData,
      matchesSyncBackup: matchesSyncBackup,
      importData: importData,
      importDataAsync: importDataAsync,
      hasRecoverySnapshot: hasRecoverySnapshot,
      restoreRecoverySnapshot: restoreRecoverySnapshot,
      restoreRecoverySnapshotAsync: restoreRecoverySnapshotAsync,
      clearAllData: clearAllData,
      mergeWithRemote: mergeWithRemote,
      getReplacementChoices: getReplacementChoices,
      resolveReplacement: resolveReplacement,
      getSyncMeta: getSyncMeta,
      markSynced: markSynced
    };
  }

  global.SSCStoreFactory = {
    SUBJECTS: SUBJECTS,
    DEFAULT_INTERVALS: DEFAULT_INTERVALS,
    validateBackup: validateBackup,
    createStore: createStore
  };
})(window);
