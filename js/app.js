(function (global) {
  'use strict';

  var deferredInstallPrompt = null;
  var pwaUpdateAvailable = false;
  var swRegistration = null;

  function isStandaloneMode() {
    return (
      (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      global.navigator.standalone === true
    );
  }

  function notifyPwaState() {
    global.dispatchEvent(new CustomEvent('ssc:pwa-state'));
  }

  global.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyPwaState();
  });

  global.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    notifyPwaState();
  });

  function boot() {
    var store = global.SSCStoreFactory.createStore();
    var gdriveSync = global.SSCGDriveSyncFactory
      ? global.SSCGDriveSyncFactory.createGDriveSync(store)
      : null;
    var notifier = global.SSCNotifications
      ? global.SSCNotifications.createNotifier(store, global.SSCDateUtils)
      : null;
    var ui = global.SSCUIFactory.createUI(store, gdriveSync, notifier);
    ui.init();

    var idbReady = typeof store.hydrateFromIDB === 'function'
      ? store.hydrateFromIDB()
      : Promise.resolve(false);

    if (gdriveSync) {
      idbReady.then(function () {
        gdriveSync.startAutoSync();
      });
    }

    if (notifier) {
      notifier.start();
    }

    // Expose handle for debugging/testing if needed
    global.__SSC_APP__ = {
      store: store,
      gdriveSync: gdriveSync,
      notifier: notifier,
      ui: ui
    };

    function isAnyModalOpen() {
      var modals = document.querySelectorAll('.modal-backdrop');
      for (var i = 0; i < modals.length; i++) {
        if (!modals[i].classList.contains('hidden')) return true;
      }
      return false;
    }

    function bindUpdateSnackbarButtons() {
      var bar = document.getElementById('update-snackbar');
      var refreshBtn = document.getElementById('btn-refresh-app');
      var dismissBtn = document.getElementById('btn-dismiss-update');
      if (refreshBtn && !refreshBtn.dataset.bound) {
        refreshBtn.dataset.bound = '1';
        refreshBtn.addEventListener('click', function () {
          global.location.reload();
        });
      }
      if (dismissBtn && !dismissBtn.dataset.bound) {
        dismissBtn.dataset.bound = '1';
        dismissBtn.addEventListener('click', function () {
          if (bar) {
            delete bar.dataset.updatePending;
            bar.classList.add('hidden');
          }
        });
      }
    }

    function showUpdateSnackbar() {
      pwaUpdateAvailable = true;
      notifyPwaState();
      var bar = document.getElementById('update-snackbar');
      if (!bar) return;

      bindUpdateSnackbarButtons();
      bar.dataset.updatePending = '1';

      if (!isAnyModalOpen()) {
        bar.classList.remove('hidden');
      }
    }

    global.__SSC_PWA__ = {
      canInstall: function () {
        return Boolean(deferredInstallPrompt) && !isStandaloneMode();
      },
      isStandalone: isStandaloneMode,
      promptInstall: function () {
        if (!deferredInstallPrompt) return Promise.resolve({ outcome: 'unavailable' });
        var promptEvent = deferredInstallPrompt;
        deferredInstallPrompt = null;
        return promptEvent.prompt().then(function () {
          return promptEvent.userChoice;
        }).finally(function () {
          notifyPwaState();
        });
      },
      isUpdateAvailable: function () {
        return pwaUpdateAvailable;
      },
      applyUpdate: function () {
        global.location.reload();
      },
      checkForUpdates: function () {
        if (!navigator.onLine) {
          return Promise.resolve({ status: 'offline' });
        }
        var currentBuild = global.SSC_APP_INFO && global.SSC_APP_INFO.build ? Number(global.SSC_APP_INFO.build) : 0;
        var swCheck = swRegistration
          ? swRegistration.update().then(function () {
              if (swRegistration.waiting || swRegistration.installing) {
                pwaUpdateAvailable = true;
                notifyPwaState();
              }
            }).catch(function () {})
          : Promise.resolve();
        var versionCheck = fetch('./js/version.js?t=' + Date.now(), { cache: 'no-store' })
          .then(function (res) {
            return res.ok ? res.text() : '';
          })
          .then(function (text) {
            var match = text.match(/"build"\s*:\s*(\d+)/);
            if (match && Number(match[1]) > currentBuild) {
              pwaUpdateAvailable = true;
              notifyPwaState();
            }
          })
          .catch(function () {});
        return Promise.all([swCheck, versionCheck]).then(function () {
          return { status: pwaUpdateAvailable ? 'update-available' : 'up-to-date' };
        });
      }
    };

    bindUpdateSnackbarButtons();

    // Register Service Worker when served over http/https for full offline PWA support
    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.protocol === 'http:')
    ) {
      var lastUpdateCheck = 0;
      var hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

      navigator.serviceWorker.addEventListener('message', function (event) {
        // Only show update prompt if an earlier SW was already controlling the page
        if (hadControllerAtBoot && event && event.data && event.data.type === 'SW_UPDATED') {
          showUpdateSnackbar();
        }
      });

      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (reg) {
        swRegistration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateSnackbar();
        }
        if (navigator.onLine) {
          lastUpdateCheck = Date.now();
          reg.update().catch(function () {});
        }
        reg.addEventListener('updatefound', function () {
          var newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', function () {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateSnackbar();
            }
          });
        });

        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible' && navigator.onLine) {
            if (Date.now() - lastUpdateCheck > 5 * 60 * 1000) {
              lastUpdateCheck = Date.now();
              reg.update().catch(function () {});
            }
          }
        });
      }).catch(function () {
        // Ignore registration failures in restricted environments
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
