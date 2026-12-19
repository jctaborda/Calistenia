// Service Worker with dynamic cache versioning and auto-cleanup
// Cache name includes git commit hash + timestamp for reliable invalidation

// Use build-time version if available, otherwise generate dynamically
// This is injected by scripts/update-sw-version.js during build
const VERSION = 'commit-11dd97a-20260815-2039';
const CACHE_NAME = `calisthenics-app-${VERSION}`;
const MAX_CACHES_TO_KEEP = 2; // Keep the current + previous cache version

// Build list of app shell resources to cache
const APP_SHELL = [
  '/index.html',
  '/css/style.css',
  '/manifest.json',
  // Core JS entry
  '/js/main.js',
  // Core JS modules
  '/js/constants.js',
  '/js/i18n.js',
  // Services
  '/js/services/state.js',
  '/js/services/database.js',
  '/js/services/data-cache.js',
  '/js/services/cache-utils.js',
  '/js/services/validation.js',
  '/js/services/toast-service.js',
  '/js/services/event-delegation.js',
  '/js/services/confirmation-modal.js',
  '/js/services/error-boundary-service.js',
  '/js/services/api.js',
  '/js/services/storage.js',
  '/js/services/undo-service.js',
  '/js/services/install-prompt-service.js',
  '/js/services/voice-cues-service.js',
  '/js/services/exercise-form-service.js',
  '/js/services/modules-service.js',
  '/js/services/achievements.js',
  '/js/services/export-import.js',
  '/js/services/notification-service.js',
  '/js/services/progress-tracking-service.js',
  '/js/services/routine-scheduling-service.js',
  '/js/services/image-service.js',
  '/js/services/warmup-generator-service.js',
  '/js/services/ai-config-service.js',
  '/js/services/ai-form-service.js',
  '/js/services/workout-timer-service.js',
  '/js/services/workout-modals-service.js',
  '/js/services/workout-workflow-service.js',
  '/js/services/sound-service.js',
  '/js/services/feedback-service.js',
  '/js/services/exercise-suggestion-service.js',
  // Utils
  '/js/utils/helpers.js',
  '/js/utils/array.js',
  '/js/utils/dom-optimizer.js',
  '/js/utils/html-helpers.js',
  '/js/utils/date-formatter.js',
  '/js/utils/formatters.js',
  '/js/utils/workout-summary.js',
  '/js/utils/logger.js',
  '/js/utils/workout-stats.js',
  // Components
  '/js/components/header.js',
  '/js/components/spinner.js',
  '/js/components/install-banner.js',
  '/js/components/ai-feedback-overlay.js',
  '/js/components/update-banner.js',
  // Views
  '/js/views/home-view.js',
  '/js/views/exercise-details-view.js',
  '/js/views/routines-view.js',
  '/js/views/active-workout-view.js',
  '/js/views/workout-summary-view.js',
  '/js/views/workout-completion-view.js',
  '/js/views/onboarding-view.js',
  '/js/views/profile-view.js',
  '/js/views/settings-view.js',
  '/js/views/builder-view.js',
  '/js/views/exercises-view.js',
  '/js/views/routine-details-view.js',
  '/js/views/skill-modules-view.js',
  '/js/views/skill-module-detail-view.js',
  '/js/views/shared-workout-view.js',
  '/js/views/error-view.js',
  '/js/views/skills-tree-view.js',
  '/js/views/progress-view.js',
  '/js/views/export-import-view.js',
  '/js/views/exercise-form-view.js',
  '/js/views/module-admin-view.js',
  '/js/views/workout-detail-view.js',
  '/js/views/ai-workout-view.js',
  // MediaPipe pose assets (precached for offline AI tracking)
  '/assets/mediapipe/pose.js',
  '/assets/mediapipe/pose_solution_packed_assets.data',
  '/assets/mediapipe/pose_solution_simd_wasm_bin.wasm',
  // PWA icons
  '/assets/icons/favicon-192x192.png',
  '/assets/icons/favicon-512x512.png',
  // Data files
  '/data/data.json',
  '/data/data-es.json',
  '/data/skill-modules.json',
  '/data/skill-modules-es.json',
  '/data/ai-exercise-config.json',
  '/data/ai-exercise-config-es.json',
  // Muscle images - Front view
  '/assets/images/muscles/main/muscle-1.svg',
  '/assets/images/muscles/main/muscle-2.svg',
  '/assets/images/muscles/main/muscle-3.svg',
  '/assets/images/muscles/main/muscle-4.svg',
  '/assets/images/muscles/main/muscle-5.svg',
  '/assets/images/muscles/main/muscle-6.svg',
  '/assets/images/muscles/main/muscle-7.svg',
  '/assets/images/muscles/main/muscle-8.svg',
  '/assets/images/muscles/main/muscle-9.svg',
  '/assets/images/muscles/main/muscle-10.svg',
  '/assets/images/muscles/main/muscle-11.svg',
  '/assets/images/muscles/main/muscle-12.svg',
  '/assets/images/muscles/main/muscle-13.svg',
  '/assets/images/muscles/main/muscle-14.svg',
  '/assets/images/muscles/main/muscle-15.svg',
  '/assets/images/muscles/main/muscle-16.svg',
  '/assets/images/muscles/main/muscle-17.svg',
  '/assets/images/muscles/main/muscle-18.svg',
  '/assets/images/muscles/main/muscle-19.svg',
  '/assets/images/muscles/main/muscle-20.svg',
  // Muscle images - Back view
  '/assets/images/muscles/secondary/muscle-1.svg',
  '/assets/images/muscles/secondary/muscle-2.svg',
  '/assets/images/muscles/secondary/muscle-3.svg',
  '/assets/images/muscles/secondary/muscle-4.svg',
  '/assets/images/muscles/secondary/muscle-5.svg',
  '/assets/images/muscles/secondary/muscle-6.svg',
  '/assets/images/muscles/secondary/muscle-7.svg',
  '/assets/images/muscles/secondary/muscle-8.svg',
  '/assets/images/muscles/secondary/muscle-9.svg',
  '/assets/images/muscles/secondary/muscle-10.svg',
  '/assets/images/muscles/secondary/muscle-11.svg',
  '/assets/images/muscles/secondary/muscle-12.svg',
  '/assets/images/muscles/secondary/muscle-13.svg',
  '/assets/images/muscles/secondary/muscle-14.svg',
  '/assets/images/muscles/secondary/muscle-15.svg',
  '/assets/images/muscles/secondary/muscle-16.svg',
  '/assets/images/muscles/secondary/muscle-17.svg',
  '/assets/images/muscles/secondary/muscle-18.svg',
  '/assets/images/muscles/secondary/muscle-19.svg',
  '/assets/images/muscles/secondary/muscle-20.svg',
  // Muscle system overview
  '/assets/images/muscles/muscular_system_front.svg',
  '/assets/images/muscles/muscular_system_back.svg',
  // Exercise thumbnails for offline support
  '/assets/images/exercises/Ab Rollout.jpg',
  '/assets/images/exercises/Archer Pull-Up.jpg',
  '/assets/images/exercises/Archer Push-Up.jpg',
  '/assets/images/exercises/Assisted Pull-Up.jpg',
  '/assets/images/exercises/Back Lever.jpg',
  '/assets/images/exercises/Bear Crawl.jpg',
  '/assets/images/exercises/Bench Dip.jpg',
  '/assets/images/exercises/Burpee.jpg',
  '/assets/images/exercises/Chin-Up.jpg',
  '/assets/images/exercises/Clap Push-Up.jpg',
  '/assets/images/exercises/Close-Grip Push-Up.jpg',
  '/assets/images/exercises/Crunch.jpg',
  '/assets/images/exercises/Dead Bug.jpg',
  '/assets/images/exercises/Decline Push-Up.jpg',
  '/assets/images/exercises/Diamond Push-Up.jpg',
  '/assets/images/exercises/Front Lever.jpg',
  '/assets/images/exercises/Glute-Ham Raise.jpg',
  '/assets/images/exercises/Handstand Push-Up.jpg',
  '/assets/images/exercises/Handstand.jpg',
  '/assets/images/exercises/Hanging Knee Raise.jpg',
  '/assets/images/exercises/Hanging Leg Raise.jpg',
  '/assets/images/exercises/Incline Push-Up.jpg',
  '/assets/images/exercises/Jump Squat.jpg',
  '/assets/images/exercises/Korean Dip.jpg',
  '/assets/images/exercises/Leg Raise.jpg',
  '/assets/images/exercises/Mountain Climber.jpg',
  '/assets/images/exercises/Muscle-Up.jpg',
  '/assets/images/exercises/One-Arm Chin-Up.jpg',
  '/assets/images/exercises/Plank Knee to Elbow.jpg',
  '/assets/images/exercises/Plank.jpg',
  '/assets/images/exercises/Plyo Push-Up.jpg',
  '/assets/images/exercises/Pull-Up.jpg',
  '/assets/images/exercises/Push-Up.jpg',
  '/assets/images/exercises/Ring Dip.jpg',
  '/assets/images/exercises/Ring Row.jpg',
  '/assets/images/exercises/Russian Twist.jpg',
  '/assets/images/exercises/Shoulder Tap.jpg',
  '/assets/images/exercises/Skin the Cat.jpg',
  '/assets/images/exercises/Straddle Planche.jpg',
  '/assets/images/exercises/Tricep Dip.jpg',
  '/assets/images/exercises/Weighted Dip.jpg',
  '/assets/images/exercises/Wide Push-Up.jpg',
  // Exercise video GIFs
  '/assets/videos/exercises/Ab Rollout.gif',
  '/assets/videos/exercises/Archer Pull-Up.gif',
  '/assets/videos/exercises/Archer Push-Up.gif',
  '/assets/videos/exercises/Assisted Pull-Up.gif',
  '/assets/videos/exercises/Back Lever.gif',
  '/assets/videos/exercises/Bear Crawl.gif',
  '/assets/videos/exercises/Bench Dip.gif',
  '/assets/videos/exercises/Burpee.gif',
  '/assets/videos/exercises/Chin-Up.gif',
  '/assets/videos/exercises/Clap Push-Up.gif',
  '/assets/videos/exercises/Close-Grip Push-Up.gif',
  '/assets/videos/exercises/Crunch.gif',
  '/assets/videos/exercises/Dead Bug.gif',
  '/assets/videos/exercises/Decline Push-Up.gif',
  '/assets/videos/exercises/Diamond Push-Up.gif',
  '/assets/videos/exercises/Front Lever.gif',
  '/assets/videos/exercises/Glute-Ham Raise.gif',
  '/assets/videos/exercises/Handstand Push-Up.gif',
  '/assets/videos/exercises/Handstand.gif',
  '/assets/videos/exercises/Hanging Knee Raise.gif',
  '/assets/videos/exercises/Hanging Leg Raise.gif',
  '/assets/videos/exercises/Incline Push-Up.gif',
  '/assets/videos/exercises/Jump Squat.gif',
  '/assets/videos/exercises/Korean Dip.gif',
  '/assets/videos/exercises/Leg Raise.gif',
  '/assets/videos/exercises/Mountain Climber.gif',
  '/assets/videos/exercises/Muscle-Up.gif',
  '/assets/videos/exercises/One-Arm Chin-Up.gif',
  '/assets/videos/exercises/Plank Knee to Elbow.gif',
  '/assets/videos/exercises/Plank.gif',
  '/assets/videos/exercises/Plyo Push-Up.gif',
  '/assets/videos/exercises/Pull-Up.gif',
  '/assets/videos/exercises/Push-Up.gif',
  '/assets/videos/exercises/Ring Dip.gif',
  '/assets/videos/exercises/Ring Row.gif',
  '/assets/videos/exercises/Russian Twist.gif',
  '/assets/videos/exercises/Shoulder Tap.gif',
  '/assets/videos/exercises/Skin the Cat.gif',
  '/assets/videos/exercises/Straddle Planche.gif',
  '/assets/videos/exercises/Tricep Dip.gif',
  '/assets/videos/exercises/Weighted Dip.gif',
  '/assets/videos/exercises/Wide Push-Up.gif',
];

// Install event: cache app shell resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);

        // Cache all app shell resources with error handling for each
        await Promise.allSettled(
          APP_SHELL.map((url) =>
            fetch(url)
              .then((response) => {
                if (response.ok) {
                  return cache.put(url, response.clone());
                }
                throw new Error(`Failed to cache: ${url} (status: ${response.status})`);
              })
              .catch((error) => {
                console.warn(`[Service Worker] Warning: Could not cache ${url}:`, error.message);
                // Don't fail install for missing resources - just warn
              })
          )
        );

        // Activate the new service worker so it can take control of clients
        // on the next page load. The main.js update flow also provides a
        // manual "update and reload" prompt that uses postMessage(SKIP_WAITING).
        self.skipWaiting();
      } catch (error) {
        console.error('[Service Worker] Failed to cache app shell:', error);
        throw error;
      }
    })()
  );
});

// Fetch event: optimized offline-first strategy
self.addEventListener('fetch', (event) => {
  event.respondWith(
    (async () => {
      const request = event.request;
      const url = new URL(request.url);

      // Skip non-GET requests
      if (request.method !== 'GET') {
        return fetch(request);
      }

      // Skip cross-origin requests
      if (url.origin !== location.origin) {
        return fetch(request);
      }

      // MediaPipe assets: serve from cache when available (precached or
      // previously fetched), falling back to the network.
      if (url.pathname.includes('/assets/mediapipe/')) {
        const cachedMedia = await caches.match(request);
        if (cachedMedia) {
          return cachedMedia;
        }
        const mediaResponse = await fetch(request);
        if (mediaResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, mediaResponse.clone());
        }
        return mediaResponse;
      }

      try {
        // Strategy 1: HTML and CSS -> Cache-first
        if (request.destination === 'document' || request.destination === 'style') {
          const cached = await caches.match(request);
          if (cached) {
            return cached;
          }
          const network = await fetch(request);
          if (network.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, network.clone());
          }
          return network;
        }

        // Strategy 2: JS modules -> Network-first (fetched fresh each time to
        // avoid stale code). The fresh response IS cached afterwards so modules
        // still work offline; the network is simply the primary source.
        if (request.destination === 'script') {
          const network = await fetch(request);
          if (network.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, network.clone());
          }
          return network;
        }

        // Strategy 3: Images and fonts -> Cache-first
        if (request.destination === 'image' || request.destination === 'font') {
          const cached = await caches.match(request);
          if (cached) {
            return cached;
          }
          const network = await fetch(request);
          if (network.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, network.clone());
          }
          return network;
        }

        // Strategy 4: Data JSON files -> Cache-first with network fallback
        // App will read from IndexedDB, but SW caches files for offline access
        if (isDataJson(request)) {
          const cached = await caches.match(request);
          if (cached) {
            return cached;
          }
          return fetch(request);
        }

        // Strategy 5: Everything else -> Network-first with cache fallback
        const networkResponse = await fetch(request);

        // If successful, update cache with fresh response
        if (networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, networkResponse.clone());
        }

        return networkResponse;
      } catch (error) {
        // Network failed, try to serve from cache
        const cachedResponse = await caches.match(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        // For navigation requests, return fallback
        if (request.mode === 'navigate') {
          const fallbackResponse = await caches.match('/index.html');
          if (fallbackResponse) {
            return fallbackResponse;
          }
        }

        // Return offline error
        return new Response('Offline - Resource not available', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: new Headers({
            'Content-Type': 'text/plain',
          }),
        });
      }
    })()
  );
});

/**
 * Check if request is for a data JSON file
 * These are cached for offline access but app reads from IndexedDB
 */
function isDataJson(request) {
  return /\/data\/(data|skill-modules).*\.json$/.test(request.url);
}

/**
 * Extract a sortable timestamp key from a cache name.
 * Cache names end with '<yyyyMMdd-HHmm>' (see scripts/update-sw-version.js).
 * Returns '' for names without a parseable timestamp so they sort first and
 * get cleaned up before timestamped caches.
 * @param {string} cacheName - Cache name
 * @returns {string} Sortable timestamp string ('' when absent)
 */
function cacheSortKey(cacheName) {
  const match = cacheName.match(/(\d{8}-\d{4})$/);
  return match ? match[1] : '';
}

// Activate event: cleanup old caches and take control
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        // Get all cache names
        const cacheNames = await caches.keys();

        // Identify caches to delete (keep only last N versions)
        const cachesToDelete = [];
        const currentCacheIndex = cacheNames.indexOf(CACHE_NAME);

        if (currentCacheIndex !== -1) {
          // Remove current from list, sort remaining
          const otherCaches = cacheNames.filter((name) => name !== CACHE_NAME);

          if (otherCaches.length > MAX_CACHES_TO_KEEP - 1) {
            // Sort by embedded build timestamp (oldest first). Cache names are
            // 'calisthenics-app-commit-<hash>-<timestamp>' or
            // 'calisthenics-app-timestamp-<timestamp>'; lexicographic sort is NOT
            // chronological. Names without a parseable timestamp are treated as
            // the oldest and cleaned up first.
            otherCaches.sort((a, b) => cacheSortKey(a).localeCompare(cacheSortKey(b)));

            const deleteCount = otherCaches.length - (MAX_CACHES_TO_KEEP - 1);
            for (let i = 0; i < deleteCount; i++) {
              cachesToDelete.push(otherCaches[i]);
            }
          }
        } else {
          // No current cache, keep only N-1 from all existing
          const sortedCaches = [...cacheNames].sort((a, b) =>
            cacheSortKey(a).localeCompare(cacheSortKey(b))
          );
          const deleteCount = Math.max(0, sortedCaches.length - MAX_CACHES_TO_KEEP);

          for (let i = 0; i < deleteCount; i++) {
            cachesToDelete.push(sortedCaches[i]);
          }
        }

        // Delete old caches
        for (const cacheName of cachesToDelete) {
          await caches.delete(cacheName);
        }

        // Take control of all open clients
        // Only claim if there are no other active workers
        try {
          await self.clients.claim();
        } catch (e) {
          // Ignore claim errors — another worker may be active
        }
      } catch (error) {
        console.error('[Service Worker] Activation failed:', error);
      }
    })()
  );
});

// Handle messages from the main app
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'GET_VERSION') {
    const port = event.ports?.[0];
    if (port) {
      port.postMessage({ version: VERSION });
    }
  }

  if (event.data && event.data.type === 'CLEAR_CACHE') {
    // Guard port existence
    const port = event.ports?.[0];
    if (!port) return;

    // Clear only the current cache version
    caches
      .delete(CACHE_NAME)
      .then((success) => {
        port.postMessage({ success, cacheName: CACHE_NAME });
      })
      .catch((error) => {
        port.postMessage({ success: false, error: error.message });
      });
  }

  if (event.data && event.data.type === 'PURGE_ALL_CACHES') {
    // Purge all caches except the current one (for recovery scenarios)
    const currentCache = CACHE_NAME;
    caches.keys().then((cacheNames) => {
      const toDelete = cacheNames.filter((name) => name !== currentCache);

      Promise.all(toDelete.map((name) => caches.delete(name)))
        .then(() => {
          event.ports[0].postMessage({
            success: true,
            deletedCount: toDelete.length,
            keptCache: currentCache,
          });
        })
        .catch((error) => {
          event.ports[0].postMessage({
            success: false,
            error: error.message,
            partiallyDeleted: toDelete.filter((name) => !name.startsWith('calisthenics-app')),
          });
        });
    });
  }

  // Handle scheduled notifications from the main app
  if (event.data && event.data.type === 'SCHEDULE_NOTIFICATION') {
    const { delaySeconds, workoutData, streakData, routineData, notificationType, title, body } =
      event.data;

    const content = buildNotificationContent(notificationType, {
      workoutData,
      streakData,
      routineData,
      title,
      body,
    });
    if (!content) return;

    const tag =
      notificationType === 'routine-reminder'
        ? `routine-reminder-${routineData?.id}`
        : notificationType;

    const options = {
      body: content.body,
      icon: 'assets/icons/favicon-192x192.png',
      badge: 'assets/icons/favicon-32x32.png',
      tag: tag,
      requireInteraction: false,
      data: content.data,
    };

    // Prefer the NotificationTrigger API when available: the OS keeps the
    // notification until the trigger time even if this Service Worker is
    // terminated. Fall back to an in-SW setTimeout otherwise.
    if (typeof TimestampTrigger !== 'undefined' && 'showTrigger' in Notification.prototype) {
      self.registration
        .showNotification(content.title, {
          ...options,
          showTrigger: new TimestampTrigger(Date.now() + delaySeconds * 1000),
        })
        .catch((error) => {
          console.error('[Service Worker] Failed to schedule notification:', error);
        });
      return;
    }

    const handler = setTimeout(() => {
      self.registration.showNotification(content.title, options);
    }, delaySeconds * 1000);

    // Store the timeout ID so it can be cancelled if needed
    if (!self.scheduledNotifications) {
      self.scheduledNotifications = [];
    }
    self.scheduledNotifications.push({
      tag: tag,
      handler: handler,
      type: notificationType,
    });
  }

  // Cancel previously scheduled notifications (timeouts and triggered ones)
  if (event.data && event.data.type === 'CANCEL_SCHEDULED_NOTIFICATIONS') {
    const cancelTag = event.data.tag;

    // Clear pending in-SW timeouts
    if (self.scheduledNotifications) {
      self.scheduledNotifications = self.scheduledNotifications.filter((scheduled) => {
        const matches = cancelTag === undefined || scheduled.tag === cancelTag;
        if (matches) clearTimeout(scheduled.handler);
        return !matches;
      });
    }

    // Close notifications already shown/triggered for the tag
    const closeNotifications = (notifications) => {
      notifications.forEach((n) => n.close());
    };
    if (cancelTag) {
      self.registration
        .getNotifications({ tag: cancelTag })
        .then(closeNotifications)
        .catch(() => {});
    } else {
      self.registration
        .getNotifications()
        .then(closeNotifications)
        .catch(() => {});
    }
  }
});

/**
 * Build title/body/data for a scheduled notification type
 * @param {string} notificationType - Notification type
 * @param {Object} payload - Type-specific data
 * @returns {Object|null} { title, body, data } or null for unknown types
 */
function buildNotificationContent(notificationType, payload) {
  const { workoutData, streakData, routineData, title, body } = payload || {};
  switch (notificationType) {
    case 'rest-timer':
      return {
        title: title || 'Rest Complete!',
        body: body || `Time to start: ${workoutData?.exerciseName || 'Next exercise'}`,
        data: { type: 'rest-complete' },
      };
    case 'streak-reminder':
      return {
        title: title || 'Workout Streak Reminder',
        body:
          body ||
          (streakData?.currentStreak
            ? `Current streak: ${streakData.currentStreak} day${streakData.currentStreak !== 1 ? 's' : ''}!`
            : 'Keep up the good work!'),
        data: { type: 'streak-reminder' },
      };
    case 'routine-reminder':
      return {
        title: title || 'Scheduled Workout Time!',
        body: body || routineData?.name || 'Your scheduled workout',
        data: {
          type: 'scheduled-workout',
          routineId: routineData?.id,
        },
      };
    default:
      return null;
  }
}

// Push notifications for workout reminders (optional feature)
self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let payload = null;
      if (event.data) {
        try {
          payload = await event.data.json();
        } catch {
          try {
            payload = { body: await event.data.text() };
          } catch {
            payload = null;
          }
        }
      }

      const options = {
        body: payload?.body || 'New workout reminder!',
        icon: 'assets/icons/favicon-192x192.png',
        badge: 'assets/icons/favicon-32x32.png',
        tag: 'workout-reminder',
        requireInteraction: false,
      };

      await self.registration.showNotification('Calisthenics Mastery', options);
    })()
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll();

      // Handle different notification types
      const notificationData = event.notification.data || {};
      const notificationType = notificationData.type;

      let targetHash = '#home';

      if (notificationType === 'rest-complete') {
        targetHash = '#active-workout';
      } else if (notificationType === 'scheduled-workout' && notificationData.routineId) {
        targetHash = `#routine-details/routine/${notificationData.routineId}`;
      }

      // Open app to appropriate page based on notification type
      if (clients.length > 0) {
        const client = clients.find((c) => c.url.includes('index.html')) || clients[0];
        client.focus();

        // Navigate to the appropriate hash
        if (typeof client.navigate === 'function') {
          client.navigate(targetHash);
        } else {
          await client.postMessage({ type: 'NAVIGATE', hash: targetHash });
        }
      } else {
        // Use full URL instead of hash fragment
        self.clients.openWindow('/index.html' + targetHash);
      }
    })()
  );
});
