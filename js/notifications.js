(function (global) {
  'use strict';

  function createNotifier(store, dateUtils) {
    var timerId = null;

    function isSupported() {
      return typeof global.Notification !== 'undefined';
    }

    function getPermission() {
      return isSupported() ? global.Notification.permission : 'unsupported';
    }

    function requestPermission() {
      if (!isSupported()) {
        return Promise.reject(new Error('Notifications are not supported in this browser.'));
      }
      return global.Notification.requestPermission();
    }

    function createWindowNotification(title, options) {
      try {
        new global.Notification(title, options);
        return true;
      } catch (e) {
        return false;
      }
    }

    function showSystemNotification(title, body, tagSuffix) {
      if (!isSupported() || global.Notification.permission !== 'granted') {
        return Promise.resolve(false);
      }
      var options = {
        body: body,
        icon: 'icons/icon-192.png',
        badge: 'icons/notification-badge.png',
        tag: 'revise-x-reminder-' + (tagSuffix || 'default')
      };
      if (global.navigator && global.navigator.serviceWorker && global.navigator.serviceWorker.ready) {
        var timeoutPromise = new Promise(function (_, reject) {
          setTimeout(function () { reject(new Error('SW ready timeout')); }, 1500);
        });
        return Promise.race([global.navigator.serviceWorker.ready, timeoutPromise])
          .then(function (reg) {
            if (reg && typeof reg.showNotification === 'function') {
              return reg.showNotification(title, options).then(function () { return true; });
            }
            return createWindowNotification(title, options);
          })
          .catch(function () {
            return createWindowNotification(title, options);
          });
      }
      return Promise.resolve(createWindowNotification(title, options));
    }

    function getCurrentHHMM() {
      var now = new Date();
      var h = now.getHours();
      var m = now.getMinutes();
      return (h < 10 ? '0' + h : String(h)) + ':' + (m < 10 ? '0' + m : String(m));
    }

    function sendDueReminder(isTest, tagSuffix) {
      var today = dateUtils.getTodayISO();
      var items = store.getRevisionsDueForDate(today);
      var pending = items.filter(function (it) { return !it.revision.completed; });

      if (pending.length === 0 && !isTest) {
        return Promise.resolve(false);
      }

      var title = isTest && pending.length === 0
        ? 'Revise X Reminder (Test)'
        : pending.length + ' Revision' + (pending.length === 1 ? '' : 's') + ' Due Today';
      var body = pending.length > 0
        ? pending.slice(0, 3).map(function (it) { return it.revision.label + ': ' + it.entry.topic; }).join(', ') +
          (pending.length > 3 ? ' (+' + (pending.length - 3) + ' more)' : '')
        : 'All revisions for today are complete!';

      return showSystemNotification(title, body, tagSuffix || (isTest ? 'test-' + Date.now() : today));
    }

    function checkAndNotify() {
      if (!isSupported() || global.Notification.permission !== 'granted') return;
      var cfg = store.getNotificationSettings();
      if (!cfg.enabled) return;

      var today = dateUtils.getTodayISO();
      var nowHHMM = getCurrentHHMM();
      var times = Array.isArray(cfg.times) && cfg.times.length > 0 ? cfg.times : [cfg.time || '09:00'];
      var sentSlots = cfg.lastNotifiedDate === today && Array.isArray(cfg.lastNotifiedSlots)
        ? cfg.lastNotifiedSlots.slice()
        : [];

      var dueSlots = times.filter(function (slot) {
        return slot <= nowHHMM && sentSlots.indexOf(slot) === -1;
      });
      if (dueSlots.length === 0) return;

      sendDueReminder(false, today + '-' + dueSlots[dueSlots.length - 1]).then(function (sent) {
        if (sent) {
          var updatedSlots = sentSlots.concat(dueSlots);
          store.updateNotificationSettings(
            { lastNotifiedDate: today, lastNotifiedSlots: updatedSlots },
            true
          );
        }
      });
    }

    function start() {
      setTimeout(checkAndNotify, 2000);
      if (timerId) clearInterval(timerId);
      timerId = setInterval(checkAndNotify, 30 * 1000);
      global.addEventListener('focus', checkAndNotify);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          checkAndNotify();
        }
      });
    }

    return {
      isSupported: isSupported,
      getPermission: getPermission,
      requestPermission: requestPermission,
      sendDueReminder: sendDueReminder,
      checkAndNotify: checkAndNotify,
      start: start
    };
  }

  global.SSCNotifications = {
    createNotifier: createNotifier
  };
})(window);
