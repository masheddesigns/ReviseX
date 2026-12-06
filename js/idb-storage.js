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
        tx.objectStore(STORE_META).put(value, key);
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
        tx.objectStore(STORE_ENTRIES).put(entry);
        tx.objectStore(STORE_META).put(metaVal, metaKey);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('IDB commit failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IDB commit aborted')); };
      });
    });
  }

  function commitAllState(entries, metaKey, metaVal) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
        var entryStore = tx.objectStore(STORE_ENTRIES);
        entryStore.clear();
        for (var i = 0; i < entries.length; i++) {
          entryStore.put(entries[i]);
        }
        tx.objectStore(STORE_META).put(metaVal, metaKey);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('IDB full commit failed')); };
        tx.onabort = function () { reject(tx.error || new Error('IDB full commit aborted')); };
      });
    });
  }

  global.SSCIndexedDB = {
    get: getMeta,
    set: setMeta,
    getMeta: getMeta,
    setMeta: setMeta,
    getAllEntries: getAllEntries,
    commitEntryAndMeta: commitEntryAndMeta,
    commitAllState: commitAllState
  };
})(window);
