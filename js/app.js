(function (global) {
  'use strict';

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

    if (typeof store.hydrateFromIDB === 'function') {
      store.hydrateFromIDB();
    }

    if (gdriveSync) {
      gdriveSync.startAutoSync();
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

    // Register Service Worker when served over http/https for full offline PWA support
    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.protocol === 'http:')
    ) {
      navigator.serviceWorker.register('./sw.js').catch(function () {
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
