var CACHE_PREFIX = 'ssc-revision-tracker-';
var CACHE_NAME = CACHE_PREFIX + 'b37';
var ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/version.js',
  './js/release-notes.js',
  './js/date-utils.js',
  './js/idb-storage.js',
  './js/store.js',
  './js/sync-gdrive.js',
  './js/notifications.js',
  './js/ui.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/favicon.ico',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/notification-badge.png'
];

var ASSET_URL_SET = {};
ASSETS.forEach(function (rel) {
  ASSET_URL_SET[new URL(rel, self.location.href).pathname] = true;
});

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS.map(function (rel) {
        return new Request(rel, { cache: 'reload' });
      }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) {
            // Only delete caches owned by this tracker
            return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME;
          })
          .map(function (k) {
            return caches.delete(k);
          })
      );
    }).then(function () {
      return self.clients.claim();
    }).then(function () {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
        clientList.forEach(function (client) {
          client.postMessage({ type: 'SW_UPDATED', cacheName: CACHE_NAME });
        });
      });
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  var requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  // Only handle tracker-owned assets and navigations
  if (!ASSET_URL_SET[requestUrl.pathname] && event.request.mode !== 'navigate') {
    return;
  }

  // Network-first for app shell so online refreshes immediately show new builds;
  // falls back to cache seamlessly when offline.
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return fetch(event.request, { cache: 'no-cache' })
        .then(function (response) {
          if (response && response.status === 200 && response.type === 'basic') {
            cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(function () {
          var cachedResponse = cache.match(event.request);
          if (ASSET_URL_SET[requestUrl.pathname] && requestUrl.search === '?b=' + CACHE_NAME.slice(CACHE_PREFIX.length + 1)) {
            // The build-tagged stylesheet and scripts share the precached shell assets.
            cachedResponse = cachedResponse.then(function (cached) {
              return cached || cache.match(requestUrl.pathname);
            });
          }
          return cachedResponse.then(function (cached) {
            if (cached) return cached;
            if (event.request.mode === 'navigate') {
              return cache.match('./index.html');
            }
            return new Response('Offline', { status: 503, statusText: 'Offline' });
          });
        });
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('./index.html');
      }
    })
  );
});
