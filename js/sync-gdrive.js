(function (global) {
  'use strict';

  var AUTH_STORAGE_KEY = 'ssc_gdrive_auth_v1';
  var TOKEN_STORAGE_KEY = 'ssc_gdrive_token_v1';
  var SESSION_STORAGE_KEY = 'ssc_gdrive_session_v1';
  var CLIENT_ID_STORAGE_KEY = 'ssc_gdrive_client_id_v1';
  var BACKUP_FILENAME = 'ssc-revision-backup.json';
  var DEVICE_BACKUP_PREFIX = 'ssc-revision-device-';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  var PERIODIC_INTERVAL_MS = 5 * 60 * 1000;
  var DEBOUNCE_PUSH_MS = 3000;
  var VISIBILITY_MIN_GAP_MS = 60 * 1000;

  // Centralized Google OAuth Web Client ID for all users
  var DEFAULT_CLIENT_ID = '';

  function backupTime(value) {
    return typeof value === 'string' && Number.isFinite(Date.parse(value))
      ? new Date(value).toISOString() : null;
  }

  function deviceLabel() {
    var agent = navigator.userAgent || '';
    var platform = navigator.platform || '';
    if (/iPad/i.test(agent) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/iPhone|iPod/i.test(agent)) return 'iPhone';
    if (/Android/i.test(agent)) return 'Android';
    if (/CrOS/i.test(agent)) return 'Chromebook';
    if (/Win/i.test(platform)) return 'Windows';
    if (/Mac/i.test(platform)) return 'Mac';
    if (/Linux/i.test(platform)) return 'Linux';
    return '';
  }

  function emptyAuthState() {
    return { connected: false, email: '', fileId: null, lastSyncedAt: null, backups: null };
  }

  function createGDriveSync(store) {
    var accessToken = null;
    var tokenExpiresAt = 0;
    var verifiedTokenEmail = '';
    var silentRefreshAttempted = false;
    var sessionId = readSessionId() || '';
    var activeSync = null;
    var syncTimerId = null;
    var debounceTimerId = null;
    var lastAttemptAt = 0;
    var listeners = [];
    var replacementChoices = [];
    var backupDetailsStale = false;

    var authState = loadAuthState();
    loadSessionToken();
    var statusState = {
      status: authState.connected ? (navigator.onLine ? 'idle' : 'offline') : 'disconnected',
      message: authState.connected ? 'Ready to sync' : 'Connect Google Drive to see backup activity and devices.'
    };

    function readSessionId() {
      try {
        if (global.localStorage) return global.localStorage.getItem(SESSION_STORAGE_KEY) || '';
      } catch (e) {}
      return null;
    }

    function loadAuthState() {
      try {
        var raw = global.localStorage && global.localStorage.getItem(AUTH_STORAGE_KEY);
        if (!raw) return emptyAuthState();
        var parsed = JSON.parse(raw);
        if ((parsed.sessionId || '') !== sessionId) return emptyAuthState();
        return {
          connected: Boolean(parsed.connected),
          email: parsed.email || '',
          fileId: parsed.fileId || null,
          lastSyncedAt: Object.prototype.hasOwnProperty.call(parsed, 'lastSyncedAt') ? backupTime(parsed.lastSyncedAt) : undefined,
          backups: parsed.email && parsed.backups && Array.isArray(parsed.backups.devices) ? parsed.backups : null
        };
      } catch (e) {
        return emptyAuthState();
      }
    }

    function saveAuthState() {
      try {
        if (global.localStorage) {
          global.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(Object.assign({ sessionId: sessionId }, authState)));
        }
      } catch (e) {}
    }

    function getCustomClientId() {
      try {
        var saved = global.localStorage && global.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
        if (saved && saved.trim()) return saved.trim();
      } catch (e) {}
      return '';
    }

    function getClientId() {
      var custom = getCustomClientId();
      if (custom) return custom;
      if (global.SSC_GDRIVE_CLIENT_ID) return String(global.SSC_GDRIVE_CLIENT_ID).trim();
      return DEFAULT_CLIENT_ID;
    }

    function setClientId(clientId) {
      var clean = typeof clientId === 'string' ? clientId.trim() : '';
      var prev = getClientId();
      try {
        if (global.localStorage) {
          if (clean) {
            global.localStorage.setItem(CLIENT_ID_STORAGE_KEY, clean);
          } else {
            global.localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
          }
        }
      } catch (e) {}
      if (clean !== prev) {
        endSession('Client ID updated — reconnect Google Drive');
      } else {
        emit();
      }
    }

    function emit() {
      var snapshot = getStatus();
      listeners.forEach(function (fn) {
        try {
          fn(snapshot);
        } catch (e) {}
      });
    }

    function setStatus(status, message) {
      statusState.status = status;
      statusState.message = message;
      emit();
    }

    function getStatus() {
      var meta = store.getSyncMeta();
      var details = authState.connected && authState.backups;
      return {
        connected: authState.connected,
        hasClientId: Boolean(getClientId()),
        clientId: getClientId(),
        customClientId: getCustomClientId(),
        email: authState.email || '',
        status: statusState.status,
        message: statusState.message,
        lastSyncedAt: authState.connected
          ? (authState.lastSyncedAt === undefined && authState.email ? meta.lastSyncedAt : authState.lastSyncedAt)
          : null,
        latestBackupAt: details ? details.latestBackupAt : null,
        backupsCheckedAt: details ? details.checkedAt : null,
        hasBackups: Boolean(details && details.hasBackups),
        devices: details ? details.devices.map(function (device) {
          var current = device.id === meta.deviceId;
          return {
            id: device.id,
            label: device.label || (current ? deviceLabel() : ''),
            current: current,
            lastBackupAt: device.lastBackupAt
          };
        }) : null,
        backupDetailsStale: backupDetailsStale,
        isDirty: meta.isDirty,
        isSyncing: Boolean(activeSync),
        replacementChoices: replacementChoices
      };
    }

    function subscribe(fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (l) { return l !== fn; });
      };
    }

    function isGISLoaded() {
      return Boolean(global.google && global.google.accounts && global.google.accounts.oauth2);
    }

    function waitForGIS(timeoutMs) {
      return new Promise(function (resolve, reject) {
        if (isGISLoaded()) return resolve();
        var start = Date.now();
        var timer = setInterval(function () {
          if (isGISLoaded()) {
            clearInterval(timer);
            resolve();
          } else if (Date.now() - start > (timeoutMs || 6000)) {
            clearInterval(timer);
            reject(new Error('Google Sign-In script failed to load. Check internet connection.'));
          }
        }, 150);
      });
    }

    function makeAuthError(message) {
      var err = new Error(message);
      err.isAuthError = true;
      return err;
    }

    function loadSessionToken() {
      try {
        var saved = JSON.parse(global.localStorage && global.localStorage.getItem(TOKEN_STORAGE_KEY));
        if (authState.connected && saved && (saved.sessionId || '') === sessionId &&
          saved.accessToken && saved.tokenExpiresAt > Date.now() + 60000) {
          accessToken = saved.accessToken;
          tokenExpiresAt = saved.tokenExpiresAt;
          verifiedTokenEmail = saved.email === authState.email ? saved.email : '';
        }
      } catch (e) {}
    }

    function saveSessionToken(tok, expAt) {
      try {
        if (global.localStorage) {
          if (tok) {
            global.localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify({
              accessToken: tok, tokenExpiresAt: expAt, sessionId: sessionId, email: verifiedTokenEmail
            }));
          } else {
            global.localStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        }
      } catch (e) {}
    }

    function assertCurrentSync(run) {
      var shared = readSessionId();
      if (activeSync !== run || (shared !== null && shared !== run.sessionId)) {
        throw new Error('Google Drive connection changed.');
      }
    }

    function requestAccessToken(run, interactive) {
      assertCurrentSync(run);
      var clientId = getClientId();
      if (!clientId) {
        return Promise.reject(new Error('Google OAuth Client ID is not configured.'));
      }
      if (!accessToken) loadSessionToken();
      if (accessToken && Date.now() < tokenExpiresAt - 60000) {
        return Promise.resolve(accessToken);
      }
      if (!interactive) {
        if (!authState.connected || !authState.email || silentRefreshAttempted) {
          return Promise.reject(makeAuthError('Google session expired — click Reconnect to sync.'));
        }
        silentRefreshAttempted = true;
      } else {
        silentRefreshAttempted = false;
      }

      return waitForGIS(6000).then(function () {
        assertCurrentSync(run);
        return new Promise(function (resolve, reject) {
          var initOpts = {
            client_id: clientId,
            scope: DRIVE_SCOPE,
            ux_mode: 'popup',
            callback: function (resp) {
              try { assertCurrentSync(run); } catch (err) { reject(err); return; }
              if (!resp || resp.error) {
                var code = resp && resp.error ? String(resp.error) : '';
                var errMsg = (resp && (resp.error_description || resp.error)) || 'Google authorization failed.';
                if (
                  code === 'interaction_required' ||
                  code === 'login_required' ||
                  code === 'consent_required' ||
                  code === 'access_denied'
                ) {
                  reject(makeAuthError(errMsg));
                } else {
                  reject(new Error(errMsg));
                }
                return;
              }
              accessToken = resp.access_token;
              verifiedTokenEmail = '';
              var expiresIn = parseInt(resp.expires_in, 10) || 3600;
              tokenExpiresAt = Date.now() + expiresIn * 1000;
              silentRefreshAttempted = false;
              resolve(accessToken);
            },
            error_callback: function (err) {
              reject(makeAuthError((err && err.message) || 'Google sign-in popup was closed or blocked.'));
            }
          };
          if (authState.email) {
            initOpts.hint = authState.email;
          }
          var tokenClient = global.google.accounts.oauth2.initTokenClient(initOpts);

          var reqOpts = {
            prompt: interactive ? (authState.connected ? '' : 'select_account') : 'none'
          };
          if (authState.email) {
            reqOpts.hint = authState.email;
          }
          tokenClient.requestAccessToken(reqOpts);
        });
      });
    }

    function driveFetch(run, url, options) {
      assertCurrentSync(run);
      var opts = options || {};
      opts.headers = opts.headers || {};
      opts.headers.Authorization = 'Bearer ' + accessToken;
      if (run.controller) opts.signal = run.controller.signal;
      return fetch(url, opts).then(function (res) {
        assertCurrentSync(run);
        if (res.status === 401) {
          accessToken = null;
          tokenExpiresAt = 0;
          verifiedTokenEmail = '';
          saveSessionToken(null, 0);
          throw makeAuthError('Google session expired. Please reconnect.');
        }
        if (!res.ok) {
          return res.text().then(function (txt) {
            throw new Error('Google Drive error (' + res.status + '): ' + (txt || res.statusText));
          });
        }
        return res;
      });
    }

    function verifyAccountEmail(run) {
      return driveFetch(run, 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')
        .then(function (res) { return res.json(); })
        .then(function (data) {
          assertCurrentSync(run);
          var email = data && data.user && data.user.emailAddress;
          if (!email) throw new Error('Google Drive did not return the account email.');
          if (authState.email !== email) {
            authState.fileId = null;
            authState.backups = null;
            authState.lastSyncedAt = null;
            replacementChoices = [];
            authState.email = email;
            emit();
          }
          verifiedTokenEmail = email;
          authState.connected = true;
          saveAuthState();
          saveSessionToken(accessToken, tokenExpiresAt);
          return true;
        })
        .catch(function (err) {
          assertCurrentSync(run);
          if (err && err.isAuthError) throw err;
          backupDetailsStale = true;
          if (!authState.connected || !verifiedTokenEmail || verifiedTokenEmail !== authState.email) {
            throw new Error('Could not verify your Google Drive account. Try syncing again.');
          }
          return false;
        });
    }

    function getOwnBackupFilename() {
      var deviceId = (store.getSyncMeta && store.getSyncMeta().deviceId) || 'default';
      return DEVICE_BACKUP_PREFIX + deviceId + '.json';
    }

    function recordDriveBackups(files) {
      var devices = new Map();
      var latestBackupAt = null;
      var hasBackups = false;
      files.forEach(function (file) {
        if (!file || typeof file.name !== 'string') return;
        var id = file.name.startsWith(DEVICE_BACKUP_PREFIX) && file.name.endsWith('.json')
          ? file.name.slice(DEVICE_BACKUP_PREFIX.length, -5) : '';
        if (!id && file.name !== BACKUP_FILENAME) return;
        hasBackups = true;
        var modified = backupTime(file.modifiedTime);
        if (modified && (!latestBackupAt || modified > latestBackupAt)) latestBackupAt = modified;
        if (!id) return;
        var label = file.appProperties && file.appProperties.sscDeviceLabel;
        var previous = devices.get(id);
        if (!previous || (modified || '') > (previous.lastBackupAt || '')) {
          devices.set(id, {
            id: id,
            label: typeof label === 'string' ? label.trim().slice(0, 48) : '',
            lastBackupAt: modified
          });
        }
      });
      authState.backups = {
        checkedAt: new Date().toISOString(),
        hasBackups: hasBackups,
        latestBackupAt: latestBackupAt,
        devices: Array.from(devices.values()).sort(function (a, b) {
          return (b.lastBackupAt || '').localeCompare(a.lastBackupAt || '');
        })
      };
      backupDetailsStale = false;
      saveAuthState();
    }

    function listAllBackupFiles(run) {
      var q = encodeURIComponent("(name contains 'ssc-revision-device-' or name='ssc-revision-backup.json') and trashed=false");
      var baseUrl = 'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=nextPageToken,files(id,name,modifiedTime,version,appProperties)&q=' + q;
      var allFiles = [];

      function fetchPage(pageToken) {
        var url = pageToken ? baseUrl + '&pageToken=' + encodeURIComponent(pageToken) : baseUrl;
        return driveFetch(run, url)
          .then(function (res) { return res.json(); })
          .then(function (data) {
            if (data && Array.isArray(data.files)) {
              allFiles = allFiles.concat(data.files);
            }
            if (data && data.nextPageToken) {
              return fetchPage(data.nextPageToken);
            }
            return allFiles;
          });
      }

      return fetchPage(null);
    }

    function downloadBackup(run, fileId) {
      var url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media';
      return driveFetch(run, url).then(function (res) { return res.json(); });
    }

    function uploadBackup(run, fileId, filename, jsonString, uploadToken) {
      var boundary = '-------ssc_backup_' + Date.now().toString(36);
      var metadata = { name: filename, appProperties: { sscUploadToken: uploadToken } };
      var label = deviceLabel();
      if (label) metadata.appProperties.sscDeviceLabel = label;
      if (!fileId) metadata.parents = ['appDataFolder'];

      var body =
        '--' + boundary + '\r\n' +
        'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
        JSON.stringify(metadata) + '\r\n' +
        '--' + boundary + '\r\n' +
        'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
        jsonString + '\r\n' +
        '--' + boundary + '--';

      var url = fileId
        ? 'https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(fileId) + '?uploadType=multipart&fields=id,name,version,modifiedTime,appProperties'
        : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,version,modifiedTime,appProperties';

      return driveFetch(run, url, {
        method: fileId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'multipart/related; boundary="' + boundary + '"'
        },
        body: body
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          assertCurrentSync(run);
          if (data && data.id) {
            authState.fileId = data.id;
            saveAuthState();
          }
          return data;
        });
    }

    function uploadOwnBackup(run, ownFileId, ownFilename) {
      var uploadToken = 'up_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      var snapshotRev = store.getSyncMeta().localRevision;
      var payloadJson = store.exportSyncData();

      return uploadBackup(run, ownFileId, ownFilename, payloadJson, uploadToken).then(function (file) {
        return { snapshotRev: snapshotRev, file: file };
      });
    }

    function choiceKeys(choices) {
      return JSON.stringify(choices.map(function (choice) { return choice.key; }).sort());
    }

    function runSyncPipeline(run, interactive, resolution) {
      var ownFilename = getOwnBackupFilename();
      var ownFileId = null;
      var accountVerified = false;

      function push(files, changedLocal) {
        return uploadOwnBackup(run, ownFileId, ownFilename).then(function (upload) {
          assertCurrentSync(run);
          if (accountVerified && upload.file && upload.file.id) {
            recordDriveBackups(files.filter(function (f) {
              return f.id !== upload.file.id;
            }).concat(upload.file));
          }
          return { changedLocal: changedLocal, uploadedRev: upload.snapshotRev };
        });
      }

      return requestAccessToken(run, Boolean(interactive))
        .then(function () {
          return verifyAccountEmail(run);
        })
        .then(function (verified) {
          accountVerified = verified;
          return listAllBackupFiles(run);
        })
        .then(function (files) {
          assertCurrentSync(run);
          if (accountVerified) recordDriveBackups(files);
          var ownMatches = files.filter(function (f) { return f.name === ownFilename; });
          if (ownMatches.length > 0) {
            ownFileId = ownMatches[0].id;
            authState.fileId = ownFileId;
            saveAuthState();
          }

          if (files.length === 0) {
            return push(files, false);
          }

          // Inspect all the backups before merging any, so a third device
          // cannot partly adopt one replacement before seeing its competitor.
          var backups = [];
          var ownBackup = null;
          var downloads = Promise.resolve();
          files.forEach(function (file) {
            downloads = downloads.then(function () {
              return downloadBackup(run, file.id).then(function (remoteData) {
                backups.push(remoteData);
                if (file.id === ownFileId) ownBackup = remoteData;
              });
            });
          });

          return downloads.then(function () {
            assertCurrentSync(run);
            var choices = store.getReplacementChoices(backups);
            if (choices.length > 0) {
              if (!resolution || resolution.email !== authState.email || resolution.keys !== choiceKeys(choices)) {
                return { choices: choices };
              }
              return store.resolveReplacement(backups, resolution.key)
                .then(function () {
                  assertCurrentSync(run);
                  replacementChoices = [];
                  emit();
                  return push(files, true);
                });
            }

            var anyChangedLocal = false;
            function resetEpoch(raw) {
              var payload = raw && (raw.data || raw);
              return (payload && payload.meta && Number(payload.meta.resetEpoch)) || 0;
            }
            backups.sort(function (a, b) { return resetEpoch(b) - resetEpoch(a); });
            backups.forEach(function (backup) {
              var mergeRes = store.mergeWithRemote(backup);
              if (mergeRes.changedLocal) anyChangedLocal = true;
            });
            // Older peer backups can differ without changing this device's backup.
            if (!store.matchesSyncBackup(ownBackup)) {
              return push(files, anyChangedLocal);
            }
            return {
              changedLocal: anyChangedLocal,
              uploadedRev: store.getSyncMeta().localRevision
            };
          });
        });
    }

    function syncNow(interactive, resolution, allowConnect) {
      refreshSharedSession();
      if (activeSync) return Promise.resolve({ skipped: true });
      if (!authState.connected && !allowConnect) {
        return Promise.resolve({ skipped: true });
      }
      if (!navigator.onLine) {
        setStatus('offline', 'Offline — changes saved locally');
        if (interactive) {
          return Promise.reject(new Error('You are offline. Connect to the internet to sync with Google Drive.'));
        }
        return Promise.resolve({ offline: true });
      }
      if (!getClientId()) {
        setStatus('needs_config', 'Add Google OAuth Client ID to enable backup');
        return Promise.reject(new Error('Google OAuth Client ID is not configured.'));
      }

      var run = {
        sessionId: sessionId,
        controller: typeof global.AbortController === 'function' ? new global.AbortController() : null
      };
      activeSync = run;
      lastAttemptAt = Date.now();
      setStatus('syncing', 'Syncing with Google Drive...');

      var execute = function () {
        var pipeline = Promise.resolve().then(function () {
          assertCurrentSync(run);
          // A tab ahead of this one in the sync lock may have refreshed the account.
          var saved = loadAuthState();
          if (saved.connected) {
            if (saved.email !== authState.email) {
              accessToken = null;
              verifiedTokenEmail = '';
            }
            authState = saved;
          }
          return runSyncPipeline(run, interactive, resolution);
        });
        if (!run.controller) return pipeline;
        var signal = run.controller.signal;
        var cancel;
        var stopped = new Promise(function (resolve, reject) {
          cancel = function () { reject(new Error('Google Drive connection changed.')); };
          signal.addEventListener('abort', cancel, { once: true });
        });
        return Promise.race([pipeline, stopped]).finally(function () {
          signal.removeEventListener('abort', cancel);
        });
      };
      var lockedRun = (global.navigator && global.navigator.locks && typeof global.navigator.locks.request === 'function')
        ? global.navigator.locks.request('ssc_gdrive_sync_lock', run.controller ? { signal: run.controller.signal } : {}, execute)
        : execute();

      return lockedRun
        .then(function (result) {
          assertCurrentSync(run);
          activeSync = null;
          replacementChoices = result.choices || [];
          if (replacementChoices.length) {
            setStatus('conflict', 'Review the competing backups before syncing');
            return { status: 'conflict' };
          }
          var syncedAt = new Date().toISOString();
          var fullySynced = store.markSynced(syncedAt, result.uploadedRev);
          if (fullySynced) {
            authState.lastSyncedAt = syncedAt;
            saveAuthState();
            setStatus('synced', 'Study log is up to date');
            return { status: 'synced', changedLocal: Boolean(result.changedLocal) };
          }
          setStatus('pending', 'New local edits waiting to sync...');
          scheduleDebouncedPush();
          return { status: 'pending', changedLocal: Boolean(result.changedLocal) };
        })
        .catch(function (err) {
          refreshSharedSession();
          if (activeSync !== run) return { cancelled: true };
          activeSync = null;
          var msg = (err && err.message) || 'Sync failed';
          if (err && err.isAuthError) {
            setStatus('needs_auth', 'Google sign-in expired — click Reconnect');
          } else {
            setStatus('error', msg);
          }
          throw err;
        });
    }

    function connect() {
      return syncNow(true, null, true);
    }

    function resolveConflict(key) {
      if (!replacementChoices.some(function (choice) { return choice.key === key; })) {
        return Promise.reject(new Error('Select a backup to keep.'));
      }
      return syncNow(true, { key: key, keys: choiceKeys(replacementChoices), email: authState.email });
    }

    function disconnect() {
      if (accessToken && isGISLoaded()) {
        try {
          global.google.accounts.oauth2.revoke(accessToken, function () {});
        } catch (e) {}
      }
      endSession('Connect Google Drive to see backup activity and devices.');
    }

    function clearSessionInMemory() {
      if (activeSync && activeSync.controller) activeSync.controller.abort();
      activeSync = null;
      clearTimeout(debounceTimerId);
      accessToken = null;
      tokenExpiresAt = 0;
      verifiedTokenEmail = '';
      silentRefreshAttempted = false;
      replacementChoices = [];
      backupDetailsStale = false;
    }

    function endSession(message) {
      try {
        var next = 'drive_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
        global.localStorage.setItem(SESSION_STORAGE_KEY, next);
        sessionId = next;
      } catch (e) {}
      clearSessionInMemory();
      authState = emptyAuthState();
      saveSessionToken(null, 0);
      saveAuthState();
      setStatus('disconnected', message);
    }

    function refreshSharedSession() {
      var shared = readSessionId();
      if (shared === null || shared === sessionId) return;
      clearSessionInMemory();
      sessionId = shared;
      authState = loadAuthState();
      loadSessionToken();
      renderSharedConnection();
    }

    function renderSharedConnection() {
      if (authState.connected) {
        setStatus(navigator.onLine ? 'idle' : 'offline', navigator.onLine ? 'Ready to sync' : 'Offline — changes saved locally');
      } else {
        setStatus('disconnected', 'Connect Google Drive to see backup activity and devices.');
      }
    }

    function scheduleDebouncedPush() {
      if (!authState.connected || !getClientId()) return;
      if (debounceTimerId) clearTimeout(debounceTimerId);
      debounceTimerId = setTimeout(function () {
        if (store.getSyncMeta().isDirty && navigator.onLine) {
          syncNow(false).catch(function () {});
        }
      }, DEBOUNCE_PUSH_MS);
    }

    function startAutoSync() {
      global.addEventListener('storage', function (event) {
        if (event.key !== SESSION_STORAGE_KEY && event.key !== AUTH_STORAGE_KEY) return;
        refreshSharedSession();
        if (event.key !== AUTH_STORAGE_KEY || activeSync) return;
        var saved = loadAuthState();
        if (saved.connected !== authState.connected || saved.email !== authState.email) {
          clearSessionInMemory();
          authState = saved;
          loadSessionToken();
          renderSharedConnection();
        } else if (saved.connected) {
          authState = saved;
          if (accessToken && verifiedTokenEmail !== authState.email) accessToken = null;
          emit();
        }
      });
      store.subscribe(function () {
        if (store.getSyncMeta().isDirty) {
          scheduleDebouncedPush();
        }
        emit();
      });

      if (authState.connected && getClientId() && navigator.onLine) {
        setTimeout(function () {
          syncNow(false).catch(function () {});
        }, 1200);
      }

      document.addEventListener('visibilitychange', function () {
        if (!authState.connected || !navigator.onLine) return;
        if (document.visibilityState === 'visible') {
          if (Date.now() - lastAttemptAt > VISIBILITY_MIN_GAP_MS) {
            syncNow(false).catch(function () {});
          }
        } else if (document.visibilityState === 'hidden') {
          if (store.getSyncMeta().isDirty && accessToken && Date.now() < tokenExpiresAt - 60000) {
            syncNow(false).catch(function () {});
          }
        }
      });

      global.addEventListener('online', function () {
        if (authState.connected) {
          syncNow(false).catch(function () {});
        }
      });
      global.addEventListener('offline', function () {
        if (authState.connected) {
          setStatus('offline', 'Offline — changes saved locally');
        }
      });

      if (syncTimerId) clearInterval(syncTimerId);
      syncTimerId = setInterval(function () {
        if (authState.connected && navigator.onLine && document.visibilityState === 'visible') {
          syncNow(false).catch(function () {});
        }
      }, PERIODIC_INTERVAL_MS);
    }

    return {
      subscribe: subscribe,
      getStatus: getStatus,
      setClientId: setClientId,
      connect: connect,
      disconnect: disconnect,
      syncNow: syncNow,
      resolveConflict: resolveConflict,
      startAutoSync: startAutoSync
    };
  }

  global.SSCGDriveSyncFactory = {
    createGDriveSync: createGDriveSync
  };
})(window);
