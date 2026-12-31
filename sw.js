// Service Worker with dynamic cache versioning and auto-cleanup
// Cache name includes git commit hash + timestamp for reliable invalidation

// Use build-time version if available, otherwise generate dynamically
// This is injected by scripts/update-sw-version.js during build
const VERSION = 'commit-82c73c4-20261230-2132';
const CACHE_NAME = `calisthenics-app-${VERSION}`;
const MAX_CACHES_TO_KEEP = 2; // Keep the current + previous cache version

// Resolve app-shell paths against the SW scope so the app also works when
// hosted under a subpath (e.g. https://example.com/calis4/).
function getScopeUrl() {
  try {
    if (self.registration && typeof self.registration.scope === 'string' && self.registration.scope) {
      return self.registration.scope;
    }
    if (typeof self.location !== 'undefined' && self.location && self.location.href) {
      return new URL('./', self.location.href).href;
    }
  } catch {
    // Fall through to the root fallback below
  }
  return 'https://localhost/';
}

function resolveAppUrl(path) {
  const relative = String(path).replace(/^\/+/, '');
  return new URL(relative, getScopeUrl()).href;
}

// Build list of app shell resources to cache
const APP_SHELL = [
  '/index.html',
  '/css/style.css',
  '/manifest.json',
  // Core JS entry
  '/js/main.js',
  '/js/theme-bootstrap.js',
  '/js/boot-reveal.js',
  // Core JS modules
  '/js/constants.js',
  '/js/i18n.js',
  // Services
  '/js/services/state.js',
  '/js/services/database.js',
  '/js/services/database/connection.js',
  '/js/services/database/exercises-db.js',
  '/js/services/database/routines-db.js',
  '/js/services/database/workouts-db.js',
  '/js/services/database/modules-db.js',
  '/js/services/database/config-db.js',
  '/js/services/database/shared-db.js',
  '/js/services/database/deleted-items-db.js',
  '/js/services/database/reference-data-db.js',
  '/js/services/database/admin-db.js',
  '/js/services/database/index.js',
  '/js/services/data-cache.js',
  '/js/services/cache-utils.js',
  '/js/services/validation.js',
  '/js/services/toast-service.js',
  '/js/services/event-delegation.js',
  '/js/services/confirmation-modal.js',
  '/js/services/error-boundary-service.js',
  '/js/services/error-handler.js',
  '/js/services/api.js',
  '/js/services/storage.js',
  '/js/services/undo-service.js',
  '/js/services/install-prompt-service.js',
  '/js/services/voice-cues-service.js',
  '/js/services/exercise-form-service.js',
  '/js/services/modules-service.js',
  '/js/services/achievements.js',
  '/js/services/export-import.js',
  '/js/services/export-import/config.js',
  '/js/services/export-import/utils.js',
  '/js/services/export-import/index.js',
  '/js/services/export-import/clear-user-data.js',
  '/js/services/export-import/export/json-export.js',
  '/js/services/export-import/export/download.js',
  '/js/services/export-import/import/validators.js',
  '/js/services/export-import/import/json-import.js',
  '/js/services/export-import/import/file-reader.js',
  '/js/services/notification-service.js',
  '/js/services/progress-tracking-service.js',
  '/js/services/routine-scheduling-service.js',
  '/js/services/image-service.js',
  '/js/services/warmup-generator-service.js',
  '/js/services/ai-config-service.js',
  '/js/services/edit-session-service.js',
  '/js/services/ai-form-service.js',
  '/js/services/workout-timer-service.js',
  '/js/services/workout-modals-service.js',
  '/js/services/workout-workflow-service.js',
  '/js/services/sound-service.js',
  '/js/services/feedback-service.js',
  '/js/services/exercise-suggestion-service.js',
  '/js/services/filter-state-service.js',
  '/js/services/media-precache-service.js',
  // Utils
  '/js/utils/helpers.js',
  '/js/utils/theme.js',
  '/js/utils/id-utils.js',
  '/js/utils/dom-optimizer.js',
  '/js/utils/html-helpers.js',
  '/js/utils/date-formatter.js',
  '/js/utils/formatters.js',
  '/js/utils/workout-summary.js',
  '/js/utils/logger.js',
  '/js/utils/workout-stats.js',
  '/js/utils/volume-calculator.js',
  '/js/utils/exercise-id-utils.js',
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
  '/js/views/active-workout/ai-tracking.js',
  '/js/views/active-workout/workflow.js',
  '/js/views/active-workout/index.js',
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
  // Only files needed for modelComplexity: 1 (used by ai-form-service.js)
  '/assets/mediapipe/pose.js',
  '/assets/mediapipe/pose_solution_packed_assets.data',
  '/assets/mediapipe/pose_solution_packed_assets_loader.js',
  '/assets/mediapipe/pose_solution_simd_wasm_bin.js',
  '/assets/mediapipe/pose_solution_simd_wasm_bin.wasm',
  '/assets/mediapipe/pose_solution_wasm_bin.js',
  '/assets/mediapipe/pose_solution_wasm_bin.wasm',
  '/assets/mediapipe/pose_landmark_full.tflite',
  '/assets/mediapipe/pose_web.binarypb',
  // PWA icons
  '/assets/icons/favicon-32x32.png',
  '/assets/icons/favicon-192x192.png',
  '/assets/icons/favicon-512x512.png',
  // Data files
  '/data/data.json',
  '/data/data-es.json',
  '/data/skill-modules.json',
  '/data/skill-modules-es.json',
  '/data/ai-exercise-config.json',
  '/data/ai-exercise-config-es.json',
  // Lightweight version files for efficient cache staleness checks
  '/data/data-version.json',
  '/data/data-version-es.json',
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
];

// Install event: cache app shell resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        // Every shell resource must be available; otherwise fail the install so
        // a missing/drifted path cannot silently produce a broken offline shell.
        await Promise.all(
          APP_SHELL.map(async (path) => {
            const url = resolveAppUrl(path);
            const response = await fetch(url, { cache: 'reload' });
            if (!response.ok) {
              throw new Error(`Failed to cache: ${path} (status: ${response.status})`);
            }
            await cache.put(url, response.clone());
          })
        );
      } catch (error) {
        console.error('[Service Worker] Failed to cache app shell:', error);
        // Never leave a partially populated current-version cache behind.
        await caches.delete(CACHE_NAME).catch(() => {});
        throw error;
      }
      // Do not call skipWaiting() here: the page shows an update banner and
      // sends SKIP_WAITING only after the user confirms the reload.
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

      let cache;
      try {
        // Always serve/match from the current version cache only. Searching
        // all caches can return a stale asset from an older SW generation.
        cache = await caches.open(CACHE_NAME);

        // Store responses under the queryless URL so cache-busting query
        // strings (?t=...) do not create unbounded cache entries.
        const normalizedKey = (req) => {
          try {
            const u = new URL(req.url);
            u.search = '';
            return u.href;
          } catch {
            return req;
          }
        };

        const cacheFirst = async (req, options) => {
          const cached = await cache.match(req, { ...options, ignoreSearch: true });
          if (cached) return cached;
          const network = await fetch(req);
          if (network.ok) {
            await cache.put(normalizedKey(req), network.clone());
          }
          return network;
        };

        const networkFirst = async (req, options, fallbackUrl) => {
          try {
            const network = await fetch(req);
            if (network.ok) {
              await cache.put(normalizedKey(req), network.clone());
            }
            return network;
          } catch (networkError) {
            // M-12 FIX: Pass ignoreSearch consistently for all cache lookups
            const cached = await cache.match(req, { ...options, ignoreSearch: true });
            if (cached) return cached;
            if (fallbackUrl) {
              const fallback = await cache.match(fallbackUrl, { ignoreSearch: true });
              if (fallback) return fallback;
            }
            throw networkError;
          }
        };

        // MediaPipe assets: cache-first from the current version cache.
        if (url.pathname.includes('/assets/mediapipe/')) {
          return await cacheFirst(request);
        }

        // HTML, CSS and manifest: revalidate online, fall back to cache offline.
        if (
          request.destination === 'document' ||
          request.destination === 'style' ||
          request.destination === 'manifest' ||
          url.pathname.endsWith('/manifest.json')
        ) {
          return await networkFirst(
            request,
            {},
            request.mode === 'navigate' ? resolveAppUrl('index.html') : null
          );
        }

        // JS modules: cache-first from the versioned shell cache so the shell
        // is stable and fast offline. A new SW version refreshes this cache.
        if (request.destination === 'script') {
          return await cacheFirst(request);
        }

        // Images, fonts and video: cache-first, populated on first use.
        if (
          request.destination === 'image' ||
          request.destination === 'font' ||
          request.destination === 'video'
        ) {
          return await cacheFirst(request);
        }

        // Data JSON files: network-first with cache fallback. ignoreSearch lets
        // cache-busting requests such as data.json?t=123 still work offline
        // against the precached queryless copy.
        if (isDataJson(request)) {
          return await networkFirst(request, { ignoreSearch: true });
        }

        // Everything else -> network-first with cache fallback.
        return await networkFirst(request);
      } catch (error) {
        // Network failed; try the current version cache.
        if (typeof cache !== 'undefined') {
          const cachedResponse = await cache.match(request, { ignoreSearch: true });
          if (cachedResponse) return cachedResponse;

          if (request.mode === 'navigate') {
            const fallbackResponse = await cache.match(resolveAppUrl('index.html'));
            if (fallbackResponse) return fallbackResponse;
          }
        }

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
  try {
    return /\/data\/[^/]+\.json$/.test(new URL(request.url).pathname);
  } catch {
    return false;
  }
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
    const port = event.ports?.[0];
    const currentCache = CACHE_NAME;
    const reply = (payload) => {
      if (port) port.postMessage(payload);
    };
    event.waitUntil(
      caches
        .keys()
        .then(async (cacheNames) => {
          const toDelete = cacheNames.filter((name) => name !== currentCache);
          const failed = [];
          let deletedCount = 0;
          for (const name of toDelete) {
            try {
              const deleted = await caches.delete(name);
              if (deleted) deletedCount++;
              else failed.push(name);
            } catch {
              failed.push(name);
            }
          }
          reply({
            success: failed.length === 0,
            deletedCount,
            keptCache: currentCache,
            ...(failed.length ? { partiallyDeleted: failed } : {}),
          });
        })
        .catch((error) => {
          reply({ success: false, error: error.message });
        })
    );
  }

  // Handle scheduled notifications from the main app
  if (event.data && event.data.type === 'SCHEDULE_NOTIFICATION') {
    const {
      delaySeconds,
      workoutData,
      streakData,
      routineData,
      notificationType,
      title,
      body,
      locale,
      tag: providedTag,
    } = event.data;

    const content = buildNotificationContent(notificationType, {
      workoutData,
      streakData,
      routineData,
      title,
      body,
      locale,
    });
    if (!content) return;

    // Use provided tag if available, otherwise fall back to type-based tag
    // Per-schedule tags prevent collisions when multiple schedules exist for same routine
    const tag = providedTag || (
      notificationType === 'routine-reminder'
        ? `routine-reminder-${routineData?.id}`
        : notificationType
    );

    const options = {
      body: content.body,
      icon: resolveAppUrl('assets/icons/favicon-192x192.png'),
      badge: resolveAppUrl('assets/icons/favicon-32x32.png'),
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
  const { workoutData, streakData, routineData, title, body, locale } = payload || {};
  const isEs = String(locale || '').toLowerCase().startsWith('es');
  switch (notificationType) {
    case 'rest-timer':
      return {
        title: title || (isEs ? '¡Descanso completado!' : 'Rest Complete!'),
        body:
          body ||
          (isEs
            ? `Hora de empezar: ${workoutData?.exerciseName || 'Siguiente ejercicio'}`
            : `Time to start: ${workoutData?.exerciseName || 'Next exercise'}`),
        data: { type: 'rest-complete' },
      };
    case 'streak-reminder':
      return {
        title: title || (isEs ? 'Recordatorio de racha' : 'Workout Streak Reminder'),
        body:
          body ||
          (streakData?.currentStreak
            ? isEs
              ? `Racha actual: ¡${streakData.currentStreak} día${streakData.currentStreak !== 1 ? 's' : ''}!`
              : `Current streak: ${streakData.currentStreak} day${streakData.currentStreak !== 1 ? 's' : ''}!`
            : isEs
              ? '¡Sigue así!'
              : 'Keep up the good work!'),
        data: { type: 'streak-reminder' },
      };
    case 'routine-reminder':
      return {
        title: title || (isEs ? '¡Hora de tu entrenamiento!' : 'Scheduled Workout Time!'),
        body: body || routineData?.name || (isEs ? 'Tu entrenamiento programado' : 'Your scheduled workout'),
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

      const isEs = String(payload?.locale || payload?.lang || '').toLowerCase().startsWith('es');
      const options = {
        body: payload?.body || (isEs ? '¡Nuevo recordatorio de entrenamiento!' : 'New workout reminder!'),
        icon: resolveAppUrl('assets/icons/favicon-192x192.png'),
        badge: resolveAppUrl('assets/icons/favicon-32x32.png'),
        tag: 'workout-reminder',
        requireInteraction: false,
      };

      await self.registration.showNotification(
        payload?.title || 'Calisthenics Mastery',
        options
      );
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

      // M-12: Use scope-relative URL for subpath deployments
      const targetUrl = resolveAppUrl('index.html') + targetHash;

      // Open app to appropriate page based on notification type
      if (clients.length > 0) {
        const client = clients.find((c) => c.url.includes('index.html')) || clients[0];
        client.focus();

        // M-12: Navigate to the appropriate hash with error handling
        if (typeof client.navigate === 'function') {
          try {
            await client.navigate(targetUrl);
          } catch (error) {
            console.error('[SW] Failed to navigate client:', error);
            // Fallback: post message to client
            client.postMessage({ type: 'NAVIGATE', hash: targetHash });
          }
        } else {
          await client.postMessage({ type: 'NAVIGATE', hash: targetHash });
        }
      } else {
        self.clients.openWindow(targetUrl);
      }
    })()
  );
});
