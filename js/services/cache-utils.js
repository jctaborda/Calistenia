// Shared cache utility - load from IndexedDB with fallback to in-memory cached data
// Consolidates the duplicate pattern used in storage.js and data-cache.js

import { logger } from '../utils/logger.js';

/**
 * Generic cache loader: tries IndexedDB first, falls back to in-memory data
 * @param {Function} dbLoader - Async function that loads from IndexedDB (returns Promise)
 * @param {*} cachedData - In-memory cached data to fall back to
 * @returns {Promise<*>} Loaded data or empty array
 */
export async function loadFromCacheOrFetch(dbLoader, cachedData) {
  try {
    const cached = await dbLoader();
    if (cached && Array.isArray(cached) && cached.length > 0) {
      return cached;
    }
    if (cached && !Array.isArray(cached)) {
      return cached;
    }
  } catch {
    // IndexedDB load failed, fall through to in-memory
  }

  // Return from in-memory cached data
  if (cachedData && Array.isArray(cachedData)) {
    return cachedData;
  }

  // M-17: If both IDB and cache are empty, this is a cold start scenario
  // The caller should handle triggering a network fetch
  // Return empty array but log a warning for debugging
  logger.warn(
    '[cache-utils] Both IndexedDB and in-memory cache are empty. Caller should trigger network fetch.'
  );
  return [];
}
