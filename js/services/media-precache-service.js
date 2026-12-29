// MediaPrecacheService - Background precache of exercise media (GIFs/images)
// so the full exercise library works offline.
//
// Exercise media is deliberately kept out of the service worker APP_SHELL
// (enforced by tests/unit/service-worker.test.js) to keep installs light.
// Instead, this service syncs it into the current SW cache in the background:
// once per service-worker version, on a suitable connection, in small
// batches. The SW fetch handler stores the responses automatically.
import { getState } from './state.js';
import { logger } from '../utils/logger.js';

const FLAG_KEY = 'exerci...sion';
const BATCH_SIZE = 4;
const SLOW_EFFECTIVE_TYPES = new Set(['slow-2g', '2g']);

/**
 * Collect same-origin exercise media URLs (image_url + video_url fields).
 * External http(s)/data URLs are skipped — only local library assets.
 * @param {Array} exercises
 * @returns {string[]} Deduplicated relative asset paths
 */
function collectLocalMediaUrls(exercises) {
  const urls = new Set();
  for (const exercise of exercises) {
    if (!exercise || typeof exercise !== 'object') continue;
    for (const field of ['image_url', 'video_url']) {
      const url = exercise[field];
      if (typeof url !== 'string') continue;
      const trimmed = url.trim().replace(/^\.\//, '');
      if (!trimmed.startsWith('assets/')) continue;
      urls.add(trimmed);
    }
  }
  return [...urls];
}

/**
 * Query the active service worker for its cache version via GET_VERSION.
 * @returns {Promise<string|null>} Version string, or null if no active SW
 */
async function getActiveSwVersion() {
  if (!('serviceWorker' in navigator)) return null;

  let registration = null;
  try {
    registration = await navigator.serviceWorker.getRegistration();
  } catch {
    return null;
  }

  const active = registration?.active;
  if (!active) return null;

  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => {
      channel.port1.onmessage = null;
      channel.port1.close();
      resolve(null);
    }, 2000);

    channel.port1.onmessage = (event) => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data?.version || null);
    };

    try {
      active.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
    } catch {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(null);
    }
  });
}

/**
 * Whether a bulk media download is acceptable right now.
 * Requires an online connection and skips metered/slow networks. When the
 * Network Information API is unavailable (e.g. iOS Safari) we assume the
 * connection is fine — the payload is only ~4 MB.
 * @returns {boolean}
 */
function isConnectionSuitable() {
  if (typeof navigator.onLine !== 'undefined' && !navigator.onLine) return false;

  const connection =
    navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!connection) return true;
  if (connection.saveData) return false;
  return !SLOW_EFFECTIVE_TYPES.has(connection.effectiveType);
}

/**
 * Precache all local exercise media into the current SW cache.
 * Runs at most once per service-worker version (flagged in localStorage).
 * @returns {Promise<Object>} Status: { status, reason?, cached?, failed?, total? }
 */
export async function precacheExerciseMedia() {
  if (!isConnectionSuitable()) return { status: 'skipped', reason: 'connection' };

  const swVersion = await getActiveSwVersion();
  if (!swVersion) return { status: 'skipped', reason: 'no-active-sw' };

  let doneVersion = null;
  try {
    doneVersion = localStorage.getItem(FLAG_KEY);
  } catch {
    // localStorage unavailable — proceed without the once-per-version guard
  }
  if (doneVersion === swVersion) return { status: 'skipped', reason: 'already-precached' };

  // The exercise list may not be in state yet on a cold start; wait for the
  // data cache (IndexedDB/network) before collecting media URLs.
  let exercises = (getState() || {}).exercises;
  if (!Array.isArray(exercises) || exercises.length === 0) {
    try {
      const { initializeDataCache, loadDataToState } = await import('./data-cache.js');
      await initializeDataCache();
      await loadDataToState();
      exercises = (getState() || {}).exercises;
    } catch {
      exercises = [];
    }
  }

  const urls = collectLocalMediaUrls(Array.isArray(exercises) ? exercises : []);
  if (urls.length === 0) return { status: 'skipped', reason: 'no-local-media' };

  let cached = 0;
  let failed = 0;
  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return true;
      }),
    );
    for (const result of results) {
      if (result.status === 'fulfilled') {
        cached += 1;
      } else {
        failed += 1;
        logger.warn('[MediaPrecache] Failed to cache media:', result.reason?.message);
      }
    }
  }

  try {
    localStorage.setItem(FLAG_KEY, swVersion);
  } catch {
    // Ignore storage errors; the run will simply repeat on the next load
  }

  logger.info(
    `[MediaPrecache] Cached ${cached}/${urls.length} exercise media files (SW ${swVersion})`,
  );
  return { status: 'done', cached, failed, total: urls.length, swVersion };
}

/**
 * Fire-and-forget scheduler for app startup. Call from idle time.
 */
export function scheduleMediaPrecache() {
  precacheExerciseMedia().catch((error) => {
    logger.warn('[MediaPrecache] Unexpected error:', error);
  });
}