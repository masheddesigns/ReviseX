(function (global) {
  'use strict';

  var AUTH_STORAGE_KEY = 'ssc_gdrive_auth_v1';
  var TOKEN_STORAGE_KEY = 'ssc_gdrive_token_v1';
  var CLIENT_ID_STORAGE_KEY = 'ssc_gdrive_client_id_v1';
  var BACKUP_FILENAME = 'ssc-revision-backup.json';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  var PERIODIC_INTERVAL_MS = 5 * 60 * 1000;
  var DEBOUNCE_PUSH_MS = 3000;
  var VISIBILITY_MIN_GAP_MS = 60 * 1000;

  // Centralized Google OAuth Web Client ID for all users
  var DEFAULT_CLIENT_ID = '';

  function createGDriveSync(store) {
    var accessToken = null;
    var tokenExpiresAt = 0;
    var silentRefreshAttempted = false;
    try {
      var tokRaw = global.localStorage && global.localStorage.getItem(TOKEN_STORAGE_KEY);
      if (tokRaw) {
        var tokParsed = JSON.parse(tokRaw);
        if (tokParsed && tokParsed.accessToken && tokParsed.tokenExpiresAt > Date.now() + 60000) {
          accessToken = tokParsed.accessToken;
          tokenExpiresAt = tokParsed.tokenExpiresAt;
        }
      }
    } catch (e) {}
    var tokenClient = null;
    var isSyncing = false;
    var syncTimerId = null;
    var debounceTimerId = null;
    var lastAttemptAt = 0;
    var listeners = [];

    var authState = loadAuthState();
    var statusState = {
      status: authState.connected ? (navigator.onLine ? 'idle' : 'offline') : 'disconnected',
      message: authState.connected ? 'Ready to sync' : 'Not connected',
      email: authState.email || '',
      lastSyncedAt: store.getSyncMeta().lastSyncedAt || null
    };

    function loadAuthState() {
      try {
        var raw = global.localStorage && global.localStorage.getItem(AUTH_STORAGE_KEY);
        if (!raw) return { connected: false, email: '', fileId: null };
        var parsed = JSON.parse(raw);
        return {
          connected: Boolean(parsed.connected),
          email: parsed.email || '',
          fileId: parsed.fileId || null
        };
      } catch (e) {
        return { connected: false, email: '', fileId: null };
      }
    }

    function saveAuthState() {
      try {
        if (global.localStorage) {
          global.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authState));
        }
      } catch (e) {}
    }

    function getClientId() {
      if (global.SSC_GDRIVE_CLIENT_ID) return String(global.SSC_GDRIVE_CLIENT_ID).trim();
      try {
        var saved = global.localStorage && global.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
        if (saved && saved.trim()) return saved.trim();
      } catch (e) {}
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
        accessToken = null;
        tokenExpiresAt = 0;
        tokenClient = null;
        authState = { connected: false, email: '', fileId: null };
        saveAuthState();
        setStatus('disconnected', 'Client ID updated — reconnect Google Drive');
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
      statusState.email = authState.email || '';
      statusState.lastSyncedAt = store.getSyncMeta().lastSyncedAt || null;
      emit();
    }

    function getStatus() {
      return {
        connected: authState.connected,
        hasClientId: Boolean(getClientId()),
        clientId: getClientId(),
        email: authState.email || '',
        status: statusState.status,
        message: statusState.message,
        lastSyncedAt: store.getSyncMeta().lastSyncedAt || null,
        isDirty: store.getSyncMeta().isDirty,
        isSyncing: isSyncing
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

    function saveSessionToken(tok, expAt) {
      try {
        if (global.localStorage) {
          if (tok) {
            global.localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify({ accessToken: tok, tokenExpiresAt: expAt }));
          } else {
            global.localStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        }
      } catch (e) {}
    }

    function requestAccessToken(interactive) {
      var clientId = getClientId();
      if (!clientId) {
        return Promise.reject(new Error('Google OAuth Client ID is not configured.'));
      }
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
        return new Promise(function (resolve, reject) {
          var initOpts = {
            client_id: clientId,
            scope: DRIVE_SCOPE,
            ux_mode: 'popup',
            callback: function (resp) {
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
              var expiresIn = parseInt(resp.expires_in, 10) || 3600;
              tokenExpiresAt = Date.now() + expiresIn * 1000;
              silentRefreshAttempted = false;
              saveSessionToken(accessToken, tokenExpiresAt);
              resolve(accessToken);
            },
            error_callback: function (err) {
              reject(makeAuthError((err && err.message) || 'Google sign-in popup was closed or blocked.'));
            }
          };
          if (authState.email) {
            initOpts.hint = authState.email;
          }
          tokenClient = global.google.accounts.oauth2.initTokenClient(initOpts);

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

    function driveFetch(url, options) {
      var opts = options || {};
      opts.headers = opts.headers || {};
      opts.headers.Authorization = 'Bearer ' + accessToken;
      return fetch(url, opts).then(function (res) {
        if (res.status === 401) {
          accessToken = null;
          tokenExpiresAt = 0;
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

    function verifyAccountEmail() {
      return driveFetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')
        .then(function (res) { return res.json(); })
        .then(function (data) {
          var email = data && data.user && data.user.emailAddress ? data.user.emailAddress : '';
          if (email) {
            if (authState.email && authState.email !== email) {
              // Account switched: clear cached fileId so we look up the new account's file
              authState.fileId = null;
            }
            authState.email = email;
            saveAuthState();
          }
        })
        .catch(function (err) {
          if (err && err.isAuthError) throw err;
        });
    }

    function getOwnBackupFilename() {
      var deviceId = (store.getSyncMeta && store.getSyncMeta().deviceId) || 'default';
      return 'ssc-revision-device-' + deviceId + '.json';
    }

    function listAllBackupFiles() {
      var q = encodeURIComponent("(name contains 'ssc-revision-device-' or name='ssc-revision-backup.json') and trashed=false");
      var baseUrl = 'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=nextPageToken,files(id,name,modifiedTime,version,appProperties)&q=' + q;
      var allFiles = [];

      function fetchPage(pageToken) {
        var url = pageToken ? baseUrl + '&pageToken=' + encodeURIComponent(pageToken) : baseUrl;
        return driveFetch(url)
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

    function getFileMeta(fileId) {
      var url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=id,name,modifiedTime,version,appProperties';
      return driveFetch(url).then(function (res) { return res.json(); });
    }

    function downloadBackup(fileId) {
      var url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media';
      return driveFetch(url).then(function (res) { return res.json(); });
    }

    function uploadBackup(fileId, filename, jsonString, uploadToken) {
      var boundary = '-------ssc_backup_' + Date.now().toString(36);
      var metadata = fileId
        ? { name: filename, appProperties: { sscUploadToken: uploadToken } }
        : { name: filename, parents: ['appDataFolder'], appProperties: { sscUploadToken: uploadToken } };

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

      return driveFetch(url, {
        method: fileId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'multipart/related; boundary="' + boundary + '"'
        },
        body: body
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.id) {
            authState.fileId = data.id;
            saveAuthState();
          }
          return data;
        });
    }

    function uploadOwnBackup(ownFileId, ownFilename) {
      var uploadToken = 'up_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      var snapshotRev = store.getSyncMeta().localRevision;
      var payloadJson = store.exportData();

      return uploadBackup(ownFileId, ownFilename, payloadJson, uploadToken).then(function () {
        return { snapshotRev: snapshotRev };
      });
    }

    function runSyncPipeline(interactive) {
      var ownFilename = getOwnBackupFilename();
      var ownFileId = null;

      return requestAccessToken(Boolean(interactive))
        .then(function () {
          authState.connected = true;
          saveAuthState();
          return verifyAccountEmail();
        })
        .then(function () {
          return listAllBackupFiles();
        })
        .then(function (files) {
          var ownMatches = files.filter(function (f) { return f.name === ownFilename; });
          if (ownMatches.length > 0) {
            ownFileId = ownMatches[0].id;
            authState.fileId = ownFileId;
            saveAuthState();
          }

          if (files.length === 0) {
            return uploadOwnBackup(null, ownFilename).then(function (upRes) {
              return { changedLocal: false, uploadedRev: upRes.snapshotRev };
            });
          }

          var anyChangedLocal = false;
          var anyNeedsPush = !ownFileId || store.getSyncMeta().isDirty;

          // Reconcile all device/legacy backup files in appDataFolder sequentially
          var chain = Promise.resolve();
          files.forEach(function (file) {
            chain = chain.then(function () {
              return downloadBackup(file.id).then(function (remoteData) {
                var mergeRes = store.mergeWithRemote(remoteData);
                if (mergeRes.changedLocal) anyChangedLocal = true;
                if (mergeRes.needsPush) anyNeedsPush = true;
              });
            });
          });

          return chain.then(function () {
            if (anyNeedsPush || store.getSyncMeta().isDirty || files.length > 1) {
              return uploadOwnBackup(ownFileId, ownFilename).then(function (upRes) {
                return { changedLocal: anyChangedLocal, uploadedRev: upRes.snapshotRev };
              });
            }
            return {
              changedLocal: anyChangedLocal,
              uploadedRev: store.getSyncMeta().localRevision
            };
          });
        });
    }

    function syncNow(interactive) {
      if (isSyncing) return Promise.resolve({ skipped: true });
      if (!authState.connected && !interactive) {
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

      isSyncing = true;
      lastAttemptAt = Date.now();
      setStatus('syncing', 'Syncing with Google Drive...');

      var run = function () { return runSyncPipeline(interactive); };
      var lockedRun = (global.navigator && global.navigator.locks && typeof global.navigator.locks.request === 'function')
        ? global.navigator.locks.request('ssc_gdrive_sync_lock', run)
        : run();

      return lockedRun
        .then(function (result) {
          var fullySynced = store.markSynced(new Date().toISOString(), result.uploadedRev);
          isSyncing = false;
          if (fullySynced) {
            setStatus('synced', 'Backed up to Google Drive');
            return { status: 'synced', changedLocal: Boolean(result.changedLocal) };
          }
          setStatus('pending', 'New local edits waiting to sync...');
          scheduleDebouncedPush();
          return { status: 'pending', changedLocal: Boolean(result.changedLocal) };
        })
        .catch(function (err) {
          isSyncing = false;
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
      return syncNow(true);
    }

    function disconnect() {
      if (accessToken && isGISLoaded()) {
        try {
          global.google.accounts.oauth2.revoke(accessToken, function () {});
        } catch (e) {}
      }
      accessToken = null;
      tokenExpiresAt = 0;
      saveSessionToken(null, 0);
      authState = { connected: false, email: '', fileId: null };
      saveAuthState();
      setStatus('disconnected', 'Not connected');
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
      startAutoSync: startAutoSync
    };
  }

  global.SSCGDriveSyncFactory = {
    createGDriveSync: createGDriveSync
  };
})(window);
