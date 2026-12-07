(function (global) {
  'use strict';

  var DB_NAME = 'ssc_revision_tracker_db';
  var DB_VERSION = 2;
  var STORE_KV = 'kv';
  var STORE_ENTRIES = 'entries';
  var STORE_META = 'meta';

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        return reject(new Error('IndexedDB not supported'));
      }
      var req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
          db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error('Failed to open IndexedDB'));
      };
    });
  }

  function getMeta(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction([STORE_META, STORE_KV], 'readonly');
        var metaStore = tx.objectStore(STORE_META);
        var req = metaStore.get(key);
        req.onsuccess = function () {
          if (req.result !== undefined) {
            resolve(req.result);
            return;
          }
          // Fallback to legacy kv store if upgrading from v1
          var kvStore = tx.objectStore(STORE_KV);
          var legacyReq = kvStore.get(key);
          legacyReq.onsuccess = function () {
            resolve(legacyReq.result !== undefined ? legacyReq.result : null);
          };
          legacyReq.onerror = function () {
            reject(legacyReq.error);
          };
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    });
  }

  function setMeta(key, value) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_META, 'readwrite');
        writeForCurrentEpoch(tx, key, value, reject, function (currentValue) {
          tx.objectStore(STORE_META).put(currentValue, key);
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('IDB meta write failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IDB meta write aborted')); };
      });
    });
  }

  function getAllEntries() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_ENTRIES, 'readonly');
        var req = tx.objectStore(STORE_ENTRIES).getAll();
        req.onsuccess = function () {
          resolve(Array.isArray(req.result) ? req.result : []);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    });
  }

  function commitEntryAndMeta(entry, metaKey, metaVal) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
        writeForCurrentEpoch(tx, metaKey, metaVal, reject, function (currentValue) {
          tx.objectStore(STORE_ENTRIES).put(entry);
          tx.objectStore(STORE_META).put(currentValue, metaKey);
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('IDB commit failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IDB commit aborted')); };
      });
    });
  }

  function writeForCurrentEpoch(tx, key, value, reject, write) {
    if (key !== 'app_meta') {
      write(value);
      return;
    }
    var req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = function () {
      var current = req.result && req.result.meta;
      var incoming = value.meta;
      var currentEpoch = current && (current.resetEpoch || 0);
      var incomingEpoch = incoming.resetEpoch || 0;
      if (current && (currentEpoch > incomingEpoch || (currentEpoch === incomingEpoch &&
        current.resetId && incoming.resetId && current.resetId !== incoming.resetId))) {
        reject(new Error('The study log was replaced in another tab. Reload before retrying your change.'));
        tx.abort();
        return;
      }
      // An entry or sync-status write from another tab may carry older preferences.
      var saved = current && current.studyPreferences;
      var proposed = incoming.studyPreferences;
      if (currentEpoch === incomingEpoch && saved &&
        (!proposed || (saved.updatedAt || '') > (proposed.updatedAt || ''))) {
        value = Object.assign({}, value, { meta: Object.assign({}, incoming, { studyPreferences: saved }) });
      }
      write(value, req.result);
    };
  }

  function setStudyPreferences(metaKey, metaVal, prepare) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_META, 'readwrite');
        var result;
        var error;
        writeForCurrentEpoch(tx, metaKey, metaVal, reject, function (value, stored) {
          var current = stored || value;
          try {
            result = prepare(current.meta.studyPreferences);
            var meta = Object.assign({}, current.meta, { studyPreferences: result });
            tx.objectStore(STORE_META).put(Object.assign({}, current, { meta: meta }), metaKey);
          } catch (err) {
            error = err;
            tx.abort();
          }
        });
        tx.oncomplete = function () { resolve(result); };
        tx.onabort = function () { reject(error || tx.error || new Error('Unable to save study preferences')); };
      });
    });
  }

  function writeState(tx, entries, metaKey, metaVal) {
    var entryStore = tx.objectStore(STORE_ENTRIES);
    entryStore.clear();
    entries.forEach(function (entry) { entryStore.put(entry); });
    tx.objectStore(STORE_META).put(metaVal, metaKey);
  }

  function commitAllState(entries, metaKey, metaVal) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
        writeForCurrentEpoch(tx, metaKey, metaVal, reject, function (currentValue) {
          writeState(tx, entries, metaKey, currentValue);
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('IDB full commit failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IDB full commit aborted')); };
      });
    });
  }

  function replaceState(metaKey, recoveryKey, prepare) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
        var metaStore = tx.objectStore(STORE_META);
        var metaReq = metaStore.get(metaKey);
        var entriesReq = tx.objectStore(STORE_ENTRIES).getAll();
        var result;
        var error;
        entriesReq.onsuccess = function () {
          try {
            result = prepare(metaReq.result, entriesReq.result);
            metaStore.put(result.recovery, recoveryKey);
            writeState(tx, result.state.entries, metaKey, {
              version: result.state.version, settings: result.state.settings, meta: result.state.meta
            });
          } catch (err) {
            error = err;
            tx.abort();
          }
        };
        tx.oncomplete = function () { resolve(result); };
        tx.onabort = function () { reject(error || tx.error || new Error('Could not save the backup and recovery copy')); };
      });
    });
  }

  global.SSCIndexedDB = {
    get: getMeta,
    set: setMeta,
    getMeta: getMeta,
    setMeta: setMeta,
    setStudyPreferences: setStudyPreferences,
    getAllEntries: getAllEntries,
    commitEntryAndMeta: commitEntryAndMeta,
    commitAllState: commitAllState,
    replaceState: replaceState
  };
})(window);
