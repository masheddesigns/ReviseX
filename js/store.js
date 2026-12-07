(function (global) {
  'use strict';

  var DateUtils = global.SSCDateUtils;

  var STORAGE_KEY = 'ssc_smart_revision_tracker_v1';
  var RECOVERY_KEY = 'ssc_smart_revision_recovery_v1';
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
        isDirty: false
      },
      entries: []
    };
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

  function sanitizeEntry(entry, intervals) {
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
      !DateUtils.parseISO(entry.studyDate)
    ) {
      return null;
    }

    var q = parseInt(entry.questions, 10);
    var questions = isNaN(q) || q < 0 ? 0 : q;
    var revisions = [];
    if (Array.isArray(entry.revisions) && entry.revisions.length > 0) {
      revisions = entry.revisions.map(function (rev, idx) {
        var fallbackInterval = intervals[idx] ? intervals[idx].days : 1;
        var days = parseInt(rev && rev.intervalDays, 10);
        if (isNaN(days) || days < 1) days = fallbackInterval;
        var dueDate = rev && DateUtils.parseISO(rev.dueDate)
          ? rev.dueDate
          : DateUtils.addDaysISO(entry.studyDate, days);
        var completed = Boolean(rev && rev.completed);
        return {
          label: (rev && rev.label) || ('R' + (idx + 1)),
          intervalDays: days,
          dueDate: dueDate,
          completed: completed,
          completedAt: completed ? (rev.completedAt || null) : null,
          completedDate: completed ? (rev.completedDate || null) : null,
          updatedAt: (rev && rev.updatedAt) || (completed ? rev.completedAt : null) || entry.updatedAt || null,
          scheduleUpdatedAt: (rev && rev.scheduleUpdatedAt) || entry.updatedAt || null,
          completedUpdatedAt: (rev && rev.completedUpdatedAt) || (completed ? rev.completedAt : null) || null
        };
      });
    } else {
      revisions = buildRevisions(entry.studyDate, intervals, null, entry.updatedAt || null);
    }

    return {
      id: typeof entry.id === 'string' && entry.id ? entry.id : generateId(),
      subject: entry.subject.trim(),
      topic: entry.topic.trim(),
      questions: questions,
      studyDate: entry.studyDate,
      createdAt: entry.createdAt || new Date().toISOString(),
      updatedAt: entry.updatedAt || entry.createdAt || new Date().toISOString(),
      deletedAt: null,
      epoch: typeof entry.epoch === 'number' && !isNaN(entry.epoch) ? entry.epoch : 0,
      revisions: revisions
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
        .map(function (entry) { return sanitizeEntry(entry, base.settings.intervals); })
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
      if (!DateUtils.parseISO(entry.studyDate)) {
        throw new Error('Invalid backup: entry "' + entry.topic + '" has invalid study date.');
      }
      if (entry.revisions !== undefined) {
        if (!Array.isArray(entry.revisions) || entry.revisions.length === 0) {
          throw new Error('Invalid backup: entry "' + entry.topic + '" has malformed revisions.');
        }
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
    var storage = storageAdapter || getDefaultStorage();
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
        if (event && event.key === STORAGE_KEY && event.newValue) {
          try {
            var incoming = sanitizeState(JSON.parse(event.newValue));
            if (
              (incoming.meta.localRevision || 0) > (state.meta.localRevision || 0) ||
              (incoming.meta.lastModifiedAt || '') > (state.meta.lastModifiedAt || '')
            ) {
              state = incoming;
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

    function handleCrossTabMessage(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.senderTabId && msg.senderTabId === tabId) return;

      if (msg.type === 'entry-put' && msg.entry) {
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
            state = loadState();
            notifyListeners();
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
            idbRev > localRev ||
            (idbRev === localRev && idbMod > localMod) ||
            (idbState.entries.length > 0 && state.entries.length === 0 && !state.meta.resetAt);

          if (idbIsNewer) {
            state = idbState;
            try {
              storage.setItem(STORAGE_KEY, JSON.stringify(state));
            } catch (e) {}
            notifyListeners();
            return true;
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
      if (!DateUtils.parseISO(data.studyDate)) {
        throw new Error('Please select a valid original study date.');
      }
      return {
        subject: subject,
        topic: topic,
        questions: questions,
        studyDate: data.studyDate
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
      var now = new Date().toISOString();
      var rev = entry.revisions[revisionIndex];
      var nextCompleted =
        typeof forceCompleted === 'boolean' ? forceCompleted : !rev.completed;

      rev.completed = nextCompleted;
      rev.updatedAt = now;
      rev.completedUpdatedAt = now;
      if (nextCompleted) {
        rev.completedAt = now;
        rev.completedDate = DateUtils.getTodayISO();
      } else {
        rev.completedAt = null;
        rev.completedDate = null;
      }
      entry.updatedAt = now;
      persist({ changedEntry: entry });
      return rev;
    }

    function updateIntervals(dayValues, applyToExistingPending) {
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

      var now = new Date().toISOString();
      state.settings.intervals = newIntervals;
      state.settings.updatedAt = now;

      if (applyToExistingPending) {
        state.entries.forEach(function (entry) {
          if (!isActiveEntry(entry)) return;
          var nextRevs = [];
          newIntervals.forEach(function (targetInterval, idx) {
            var existingRev = entry.revisions[idx];
            if (existingRev && existingRev.completed) {
              nextRevs.push(existingRev);
            } else {
              nextRevs.push({
                label: targetInterval.label,
                intervalDays: targetInterval.days,
                dueDate: DateUtils.addDaysISO(entry.studyDate, targetInterval.days),
                completed: false,
                completedAt: null,
                completedDate: null,
                updatedAt: now,
                scheduleUpdatedAt: now,
                completedUpdatedAt: (existingRev && existingRev.completedUpdatedAt) || null
              });
            }
          });
          // Preserve any already-completed revisions beyond the new length
          for (var j = newIntervals.length; j < entry.revisions.length; j++) {
            if (entry.revisions[j] && entry.revisions[j].completed) {
              nextRevs.push(entry.revisions[j]);
            }
          }
          entry.revisions = nextRevs;
          entry.updatedAt = now;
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
        if (a.revisionIndex !== b.revisionIndex) {
          return a.revisionIndex - b.revisionIndex;
        }
        var sA = orderedSubjects.indexOf(a.entry.subject);
        var sB = orderedSubjects.indexOf(b.entry.subject);
        if (sA === -1) sA = 999;
        if (sB === -1) sB = 999;
        var sDiff = sA - sB;
        if (sDiff !== 0) return sDiff;
        return a.entry.topic.localeCompare(b.entry.topic);
      });

      return list;
    }

    function getOverdueRevisions(referenceTodayISO) {
      var today = referenceTodayISO || DateUtils.getTodayISO();
      var list = [];
      state.entries.forEach(function (entry) {
        if (!isActiveEntry(entry)) return;
        entry.revisions.forEach(function (rev, idx) {
          if (!rev.completed && rev.dueDate < today) {
            list.push({
              entry: entry,
              revision: rev,
              revisionIndex: idx
            });
          }
        });
      });
      list.sort(function (a, b) {
        if (a.revision.dueDate !== b.revision.dueDate) {
          return a.revision.dueDate < b.revision.dueDate ? -1 : 1;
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

      results.sort(function (a, b) {
        if (a.studyDate !== b.studyDate) {
          return a.studyDate > b.studyDate ? -1 : 1;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });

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

    function getStats(referenceTodayISO) {
      var today = referenceTodayISO || DateUtils.getTodayISO();
      var activeEntries = getEntries();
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
            revisionsPending: 0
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
            if (rev.dueDate < today) {
              overduePending += 1;
            } else if (rev.dueDate === today) {
              dueTodayPending += 1;
            } else {
              upcomingPending += 1;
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

    function exportData() {
      return JSON.stringify(
        {
          app: 'SSC Smart Revision Tracker',
          exportedAt: new Date().toISOString(),
          data: state
        },
        null,
        2
      );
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

    function restoreRecoverySnapshot() {
      var raw = recoveryCache;
      if (!raw) {
        try {
          raw = storage.getItem(RECOVERY_KEY);
        } catch (e) {}
      }
      if (!raw) {
        throw new Error('No recovery snapshot available.');
      }
      var validated = validateBackup(raw);
      var currentDeviceId = state.meta && state.meta.deviceId ? state.meta.deviceId : generateDeviceId();
      var currentLastSynced = state.meta ? state.meta.lastSyncedAt : null;
      var currentRevision = (state.meta && state.meta.localRevision) || 0;
      var currentResetEpoch = (state.meta && state.meta.resetEpoch) || 0;
      var now = new Date().toISOString();

      state = sanitizeState(validated.payload);
      var maxEntryEpoch = state.entries.reduce(function (m, e) {
        return Math.max(m, e.epoch || 0);
      }, 0);
      var causalRestoreEpoch = Math.max(currentResetEpoch, maxEntryEpoch) + 1;

      state.meta.deviceId = currentDeviceId;
      state.meta.lastSyncedAt = currentLastSynced;
      state.meta.localRevision = currentRevision;
      state.meta.resetEpoch = currentResetEpoch;
      state.meta.resetAt = null;
      state.settings.updatedAt = now;

      // Stamp restored entries with a causal epoch > currentResetEpoch (immune to wall-clock skew)
      state.entries.forEach(function (entry) {
        entry.epoch = causalRestoreEpoch;
        entry.updatedAt = now;
        if (Array.isArray(entry.revisions)) {
          entry.revisions.forEach(function (rev) {
            rev.updatedAt = now;
            rev.scheduleUpdatedAt = now;
            rev.completedUpdatedAt = now;
          });
        }
      });

      persist();
      return state;
    }

    function importData(jsonString) {
      var validated = validateBackup(jsonString);
      saveRecoverySnapshot();

      var currentDeviceId = state.meta && state.meta.deviceId ? state.meta.deviceId : generateDeviceId();
      var currentLastSynced = state.meta ? state.meta.lastSyncedAt : null;
      var currentRevision = (state.meta && state.meta.localRevision) || 0;
      var currentResetEpoch = (state.meta && state.meta.resetEpoch) || 0;
      state = sanitizeState(validated.payload);
      state.meta.deviceId = currentDeviceId;
      state.meta.lastSyncedAt = currentLastSynced;
      state.meta.localRevision = currentRevision;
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
      return saveRecoverySnapshot().then(function (savedRecovery) {
        if (!savedRecovery) {
          throw new Error('Cannot import: failed to save a durable recovery copy of your current data.');
        }

        var currentDeviceId = state.meta && state.meta.deviceId ? state.meta.deviceId : generateDeviceId();
        var currentLastSynced = state.meta ? state.meta.lastSyncedAt : null;
        var currentRevision = (state.meta && state.meta.localRevision) || 0;
        var currentResetEpoch = (state.meta && state.meta.resetEpoch) || 0;
        var now = new Date().toISOString();

        var nextState = sanitizeState(validated.payload);
        nextState.meta.deviceId = currentDeviceId;
        nextState.meta.lastSyncedAt = currentLastSynced;
        nextState.meta.localRevision = currentRevision + 1;
        nextState.meta.lastModifiedAt = now;
        nextState.meta.isDirty = true;
        nextState.meta.resetEpoch = Math.max(currentResetEpoch, nextState.meta.resetEpoch || 0);
        nextState.entries.forEach(function (e) {
          if ((e.epoch || 0) < nextState.meta.resetEpoch) {
            e.epoch = nextState.meta.resetEpoch;
          }
        });

        var commitPromise;
        if (!storageAdapter && global.SSCIndexedDB && typeof global.SSCIndexedDB.commitAllState === 'function') {
          commitPromise = global.SSCIndexedDB.commitAllState(
            nextState.entries,
            'app_meta',
            { version: nextState.version, settings: nextState.settings, meta: nextState.meta }
          );
        } else {
          commitPromise = Promise.resolve(true);
        }

        // Publish to memory, localStorage, and UI only AFTER durable commit succeeds
        return commitPromise.then(function () {
          state = nextState;
          try {
            storage.setItem(STORAGE_KEY, JSON.stringify(state));
          } catch (e) {}
          clearStorageError();
          broadcastCommit('full-sync', null);
          notifyListeners();
          return state;
        });
      });
    }

    function clearAllData() {
      var deviceId = state.meta && state.meta.deviceId ? state.meta.deviceId : generateDeviceId();
      var lastSyncedAt = state.meta ? state.meta.lastSyncedAt : null;
      var currentRevision = (state.meta && state.meta.localRevision) || 0;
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

      // Both active: base fields from newer entry, but merge each revision independently!
      var useRemoteBase = remoteTs > localTs;
      var base = useRemoteBase ? JSON.parse(JSON.stringify(remoteEntry)) : JSON.parse(JSON.stringify(localEntry));
      var changedLocal = useRemoteBase;
      var needsPush = localTs > remoteTs;

      var maxRevs = Math.max(localEntry.revisions.length, remoteEntry.revisions.length);
      var mergedRevs = [];
      for (var i = 0; i < maxRevs; i++) {
        var lRev = localEntry.revisions[i];
        var rRev = remoteEntry.revisions[i];
        if (!lRev) {
          mergedRevs.push(rRev);
          changedLocal = true;
          continue;
        }
        if (!rRev) {
          mergedRevs.push(lRev);
          needsPush = true;
          continue;
        }
        var lSchedTs = lRev.scheduleUpdatedAt || lRev.updatedAt || localTs;
        var rSchedTs = rRev.scheduleUpdatedAt || rRev.updatedAt || remoteTs;
        var lCompTs = lRev.completedUpdatedAt || lRev.completedAt || (lRev.scheduleUpdatedAt ? '' : (lRev.updatedAt || localTs));
        var rCompTs = rRev.completedUpdatedAt || rRev.completedAt || (rRev.scheduleUpdatedAt ? '' : (rRev.updatedAt || remoteTs));

        var schedWinner = rSchedTs > lSchedTs ? rRev : lRev;
        var compWinner = rCompTs > lCompTs
          ? rRev
          : (lCompTs > rCompTs ? lRev : (rRev.completed && !lRev.completed ? rRev : lRev));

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
      }
      base.revisions = mergedRevs;
      if (changedLocal && needsPush) {
        base.updatedAt = new Date().toISOString();
      }
      return { entry: base, changedLocal: changedLocal, needsPush: needsPush };
    }

    function mergeWithRemote(remoteRaw) {
      var payload = remoteRaw && remoteRaw.data ? remoteRaw.data : remoteRaw;
      var remote = sanitizeState(payload);

      var needsPush = Boolean(state.meta && state.meta.isDirty);
      var changedLocal = false;

      var localResetEpoch = (state.meta && state.meta.resetEpoch) || 0;
      var remoteResetEpoch = (remote.meta && remote.meta.resetEpoch) || 0;
      var effectiveResetEpoch = Math.max(localResetEpoch, remoteResetEpoch);

      var localResetAt = (state.meta && state.meta.resetAt) || '';
      var remoteResetAt = (remote.meta && remote.meta.resetAt) || '';
      var effectiveResetAt = localResetAt > remoteResetAt ? localResetAt : remoteResetAt;

      if (remoteResetEpoch > localResetEpoch) {
        state.meta.resetEpoch = remoteResetEpoch;
        state.meta.resetAt = remoteResetAt || state.meta.resetAt;
        changedLocal = true;
      } else if (localResetEpoch > remoteResetEpoch) {
        needsPush = true;
      }

      if (remoteResetAt > localResetAt) {
        state.meta.resetAt = remoteResetAt;
        changedLocal = true;
      } else if (localResetAt > remoteResetAt) {
        needsPush = true;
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
      state.entries.forEach(function (localEntry) {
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

      // Merge settings by updatedAt
      var localSettingsTs = (state.settings && state.settings.updatedAt) || '';
      var remoteSettingsTs = (remote.settings && remote.settings.updatedAt) || '';
      if (remoteSettingsTs > localSettingsTs) {
        state.settings = {
          intervals: cloneIntervals(remote.settings.intervals),
          subjects: sanitizeSubjectsList(remote.settings.subjects),
          subjectColors: sanitizeSubjectColors(remote.settings.subjectColors),
          notifications: state.settings.notifications || sanitizeNotificationSettings(null),
          updatedAt: remote.settings.updatedAt
        };
        changedLocal = true;
      } else if (localSettingsTs > remoteSettingsTs) {
        needsPush = true;
      }

      state.entries = mergedEntries;
      if (changedLocal) {
        persist({ skipMarkDirty: true });
      }

      return {
        merged: true,
        changedLocal: changedLocal,
        needsPush: needsPush
      };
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
      getSubjects: getSubjects,
      getSubjectColor: getSubjectColor,
      updateSubjects: updateSubjects,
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
      resetIntervalsToDefault: resetIntervalsToDefault,
      getStudyLogForDate: getStudyLogForDate,
      getRevisionsDueForDate: getRevisionsDueForDate,
      getOverdueRevisions: getOverdueRevisions,
      getDateActivityMap: getDateActivityMap,
      searchEntries: searchEntries,
      getTopicSuggestions: getTopicSuggestions,
      getStats: getStats,
      validateBackup: validateBackup,
      exportData: exportData,
      importData: importData,
      importDataAsync: importDataAsync,
      hasRecoverySnapshot: hasRecoverySnapshot,
      restoreRecoverySnapshot: restoreRecoverySnapshot,
      clearAllData: clearAllData,
      mergeWithRemote: mergeWithRemote,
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
