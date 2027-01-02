// Data Cache with i18n support - Store JSON reference data in IndexedDB for fast offline access
// Loads locale-specific data files (data.json for English, data-es.json for Spanish)
import {
  storeExercises,
  exercisesLoad,
  storeCategories,
  categoriesLoad,
  storeEquipment,
  equipmentLoad,
  storeMuscles,
  musclesLoad,
  storeDifficulties,
  difficultiesLoad,
  storeRoutines,
  routinesLoad,
  storeDataVersion,
  loadDataVersion,
} from './database.js';
import { show } from './toast-service.js';
import { loadFromCacheOrFetch } from './cache-utils.js';
import { t, getLocale } from '../i18n.js';
import { logger } from '../utils/logger.js';

// ==================== M-15: Request Deduplication ====================
// Prevents duplicate fetchLocaleData calls for the same locale
const fetchPromises = new Map();

/**
 * Fetch locale data with request deduplication
 * Prevents multiple simultaneous fetches for the same locale
 */
async function fetchLocaleDataDeduped() {
  const locale = getLocale();
  const key = `fetch-${locale}`;

  // Return existing promise if fetch is already in progress
  if (fetchPromises.has(key)) {
    logger.log(`[DataCache] Deduplicating fetch for locale: ${locale}`);
    return fetchPromises.get(key);
  }

  // Create new fetch promise
  const promise = fetchLocaleData()
    .then((data) => {
      logger.log(`[DataCache] Fetched data for locale: ${locale}`);
      return data;
    })
    .finally(() => {
      // Clean up promise after completion
      fetchPromises.delete(key);
    });

  fetchPromises.set(key, promise);
  return promise;
}

/**
 * Clear fetch promises for a specific locale (useful on locale change)
 * @deprecated This function has a latent race condition and is not used externally.
 * The race: if a new fetch starts for the same locale before the old one completes,
 * clearing the promise will delete the newer in-flight promise via stale finally.
 */
export function clearFetchPromises(locale) {
  const targetLocale = locale || getLocale();
  const key = `fetch-${targetLocale}`;
  fetchPromises.delete(key);
  logger.log(`[DataCache] Cleared fetch promises for locale: ${targetLocale}`);
}

/**
 * Clear all fetch promises (useful on app reset)
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function clearAllFetchPromises() {
  fetchPromises.clear();
  logger.log('[DataCache] Cleared all fetch promises');
}

let cacheInitialized = false;
let cacheInitializationPromise = null;
let cachedDataFile = null; // Stores the parsed data.json to distribute to stores

/**
 * Get the appropriate data filename based on current locale
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function getDataFilename() {
  const locale = getLocale();
  return locale === 'es' ? './data/data-es.json' : './data/data.json';
}

/**
 * Get the appropriate version filename based on current locale
 * Lightweight file (~92 bytes) containing only the data version
 */
function getDataVersionFilename() {
  const locale = getLocale();
  return locale === 'es' ? './data/data-version-es.json' : './data/data-version.json';
}

/**
 * Merge fresh reference exercises with user-added exercises that only exist
 * in IndexedDB (so user-created exercises survive reference data reloads).
 * D-6 FIX: Only preserve exercises with isCustom === true, not all existing exercises.
 * This prevents deleted reference exercises from resurrecting.
 */
function mergeExercises(data, existingExercises = []) {
  const merged = [...(data.exercises || [])];
  const existingIds = new Set(merged.map((e) => String(e.id)));
  existingExercises.forEach((ex) => {
    // D-6 FIX: Only preserve user-created exercises (isCustom === true)
    if (ex.isCustom === true && !existingIds.has(String(ex.id))) {
      merged.push(ex);
    }
  });
  return merged;
}

/**
 * Merge user exercises and persist a full reference data snapshot to IndexedDB.
 * Returns the persisted snapshot (with merged exercises) for in-memory caching.
 */
async function mergeAndPersist(data, existingExercises = []) {
  const mergedExercises = mergeExercises(data, existingExercises);

  if (mergedExercises.length > 0) {
    await storeExercises(mergedExercises);
  }
  if (data.categories && Array.isArray(data.categories)) {
    await storeCategories(data.categories);
  }
  if (data.equipment && Array.isArray(data.equipment)) {
    await storeEquipment(data.equipment);
  }
  if (data.muscles && Array.isArray(data.muscles)) {
    await storeMuscles(data.muscles);
  }
  if (data.difficulties && Array.isArray(data.difficulties)) {
    await storeDifficulties(data.difficulties);
  }
  if (data.routines && Array.isArray(data.routines)) {
    await storeRoutines(data.routines);
  }
  if (data.dataVersion) {
    await storeDataVersion(data.dataVersion);
  }

  return { ...data, exercises: mergedExercises };
}

/**
 * Prevents concurrent runs of initializeDataCache().
 * If called while initialization is in progress, returns the existing Promise.
 */
function getInitLock() {
  if (cacheInitializationPromise === null) {
    cacheInitializationPromise = (async () => {
      try {
        return await initializeDataCacheInternal();
      } finally {
        cacheInitializationPromise = null;
      }
    })();
  }
  return cacheInitializationPromise;
}

export async function initializeDataCache() {
  if (cacheInitialized) return true;

  // If another initialization is already in progress, wait for it
  return getInitLock();
}

/**
 * Load cached reference data from IndexedDB, falling back to the network on a
 * cold start. Returns true on success and throws when neither source works.
 */
async function loadCachedOrNetwork() {
  // Step 1: Try to load from IndexedDB first (already cached from previous visits)
  const existingExercises = await exercisesLoad();
  const existingRoutines = await routinesLoad();
  const existingCategories = await categoriesLoad();
  const existingEquipment = await equipmentLoad();
  const existingMuscles = await musclesLoad();
  const existingDifficulties = await difficultiesLoad();
  const existingDataVersion = await loadDataVersion();

  // Check if we have valid cached data
  // M-15: Include routines in validity check to ensure complete cache
  const hasValidData =
    existingExercises.length > 0 &&
    existingCategories.length > 0 &&
    existingRoutines.length > 0 &&
    existingDataVersion !== null;

  if (hasValidData) {
    // We have cached data, use it immediately for fast load
    cachedDataFile = {
      exercises: existingExercises,
      routines: existingRoutines,
      categories: existingCategories,
      equipment: existingEquipment,
      muscles: existingMuscles,
      difficulties: existingDifficulties,
      dataVersion: existingDataVersion,
    };

    // D-5 FIX: Capture locale before fetch, verify it still matches before persisting
    const fetchLocale = getLocale();
    fetchLocaleDataDeduped()
      .then(async (data) => {
        // D-5 FIX: Verify locale hasn't changed mid-flight
        if (getLocale() !== fetchLocale) {
          logger.log('[DataCache] Locale changed during background sync, skipping stale data');
          return;
        }

        // M-4 FIX: Always persist fresh data, not just when version changes
        // This handles cases where content changes without bumping dataVersion
        // D-5 FIX: Use runCacheMutation to serialize writes and prevent races
        await runCacheMutation(async () => {
          // D-5 FIX: Re-read existing exercises inside the mutation to avoid stale snapshot
          const currentExercises = await exercisesLoad();
          const persisted = await mergeAndPersist(data, currentExercises);

          // Update memory cache (immutable - replace object, don't mutate)
          cachedDataFile = persisted;

          // Update state to trigger re-render
          try {
            const { updateState } = await import('./state.js');
            updateState({
              exercises: persisted.exercises,
              routines: persisted.routines,
              categories: persisted.categories,
              equipment: persisted.equipment,
              muscles: persisted.muscles,
              difficulties: persisted.difficulties,
            });
            logger.log('[DataCache] Background sync completed and persisted to IndexedDB');
          } catch (err) {
            logger.warn('[DataCache] Failed to update state after background sync:', err);
          }
        });
      })
      .catch(() => {
        // Network unavailable but we have cached data - that's ok
        logger.log('[DataCache] Running offline with cached data');
      });

    cacheInitialized = true;
    logger.log('[DataCache] Loaded from IndexedDB (offline mode)');
    return true;
  }

  // Step 2: If no cached data, fetch from network (first time or after clear)
  // M-15: Use deduplicated fetch to avoid duplicate requests
  try {
    const data = await fetchLocaleDataDeduped();
    cachedDataFile = await mergeAndPersist(data, existingExercises);
    cacheInitialized = true;
    logger.log('[DataCache] Loaded from network and stored in IndexedDB');
    return true;
  } catch (networkError) {
    // Network failed but we might have partial data
    logger.warn('[DataCache] Network failed, checking for partial data:', networkError);

    // If we have any exercises from IndexedDB, consider it a success
    if (existingExercises.length > 0) {
      cachedDataFile = {
        exercises: existingExercises,
        routines: existingRoutines,
        categories: existingCategories,
        equipment: existingEquipment,
        muscles: existingMuscles,
        difficulties: existingDifficulties,
        dataVersion: existingDataVersion,
      };
      cacheInitialized = true;
      logger.log('[DataCache] Using partial cached data from IndexedDB');
      return true;
    }

    // No cached data and network failed - propagate so caller can show error
    throw networkError;
  }
}

// Internal implementation (called only by getInitLock)
async function initializeDataCacheInternal() {
  if (cacheInitialized) return true;

  try {
    return await loadCachedOrNetwork();
  } catch (error) {
    logger.error('Error initializing data cache:', error);
    show(t('data_cache.init_failed'), 'error');
    return false;
  }
}

// Serialize cache mutations (sync/reload) so concurrent locale switches or
// background update checks cannot interleave writes and read stale data.
let cacheMutationChain = Promise.resolve();
function runCacheMutation(task) {
  const result = cacheMutationChain.then(task, task);
  cacheMutationChain = result.catch(() => {});
  return result;
}

function isUsableLocaleData(data) {
  return Boolean(
    data &&
    typeof data === 'object' &&
    Array.isArray(data.exercises) &&
    Array.isArray(data.routines) &&
    Array.isArray(data.categories),
  );
}

// Fetch and parse locale-specific data.json
// A '?t=' cache-buster forces a network request — otherwise the Service Worker
// would serve its cached copy of the file.
async function fetchLocaleData() {
  const filename = getDataFilename();
  const response = await fetch(filename + '?t=' + Date.now());
  if (!response.ok) {
    throw new Error(`Failed to fetch ${filename}: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

// Fetch the data version from lightweight version endpoint
// Uses data-version.json (~92 bytes) instead of downloading entire data.json (~123 KB)
// A '?t=' cache-buster forces a network request — otherwise the Service Worker
// would serve its cached copy of the file and isCacheStale() would never see
// server-side updates.
async function fetchServerVersion() {
  try {
    const filename = getDataVersionFilename();
    const response = await fetch(filename + '?t=' + Date.now());
    if (!response.ok) {
      logger.warn(`Version file not available: ${filename}`);
      return null;
    }
    const data = await response.json();
    return data.dataVersion || null;
  } catch (error) {
    logger.warn('Could not fetch data version:', error);
    return null;
  }
}

// Check if cached data is stale compared to server
export async function isCacheStale() {
  try {
    const [cachedVersion, serverVersion] = await Promise.all([
      loadDataVersion(),
      fetchServerVersion(),
    ]);

    // If no server version, cache is not stale
    if (!serverVersion) return false;

    // If no cached version, cache is stale (first load)
    if (!cachedVersion) return true;

    // Compare versions
    const stale = cachedVersion !== serverVersion;
    if (stale) {
      const filename = getDataFilename();
      const locale = filename.includes('-es.json') ? 'es' : 'en';
      logger.warn(`[DataCache] Cache for ${locale} is stale, re-fetching...`);
    }
    return stale;
  } catch (error) {
    logger.warn('Error checking cache freshness:', error);
    return false;
  }
}

// Force re-sync cache from data.json (preserves user-added exercises).
// Fetch and validate first; only touch IndexedDB once fresh data is available
// so a network failure (e.g. going offline mid-sync) never wipes the cache.
export async function syncDataCache() {
  return runCacheMutation(async () => {
    try {
      const existingExercises = await exercisesLoad();
      // M-15: Use deduplicated fetch to avoid duplicate requests
      const data = await fetchLocaleDataDeduped();
      if (!isUsableLocaleData(data)) {
        throw new Error('Invalid locale data received');
      }

      cachedDataFile = await mergeAndPersist(data, existingExercises);
      cacheInitialized = true;
      return true;
    } catch (error) {
      logger.error('Error syncing data cache:', error);
      show(t('data_cache.sync_failed'), 'error');
      return false;
    }
  });
}

// Load data from cache and update state
export async function loadDataToState() {
  try {
    const { updateState } = await import('./state.js');

    const exercises = await exercisesLoad();
    const routines = await routinesLoad();
    const categories = await categoriesLoad();
    const equipment = await equipmentLoad();
    const muscles = await musclesLoad();
    const difficulties = await difficultiesLoad();

    updateState({
      exercises,
      routines,
      categories,
      equipment,
      muscles,
      difficulties,
    });

    return true;
  } catch (error) {
    logger.error('Error loading data to state:', error);
    return false;
  }
}

// Load exercises from cache or in-memory data
export async function loadAllExercises() {
  return loadFromCacheOrFetch(exercisesLoad, cachedDataFile?.exercises);
}

// Load categories from cache or in-memory data
export async function loadAllCategories() {
  return loadFromCacheOrFetch(categoriesLoad, cachedDataFile?.categories);
}

// Load equipment from cache or in-memory data
export async function loadAllEquipment() {
  return loadFromCacheOrFetch(equipmentLoad, cachedDataFile?.equipment);
}

// Load muscles from cache or in-memory data
export async function loadAllMuscles() {
  return loadFromCacheOrFetch(musclesLoad, cachedDataFile?.muscles);
}

// Load difficulties from cache or in-memory data
export async function loadAllDifficulties() {
  return loadFromCacheOrFetch(difficultiesLoad, cachedDataFile?.difficulties);
}

// Load routines from cache or in-memory data
export async function loadAllRoutines() {
  return loadFromCacheOrFetch(routinesLoad, cachedDataFile?.routines);
}

/**
 * Clear all data cache (for debugging/testing)
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export async function clearDataCache() {
  // H6 FIX: Serialize through mutation chain to prevent races with in-flight loads
  return runCacheMutation(async () => {
    try {
      await Promise.all([
        storeExercises([]),
        storeCategories([]),
        storeEquipment([]),
        storeMuscles([]),
        storeDifficulties([]),
        storeRoutines([]),
        storeDataVersion(null), // Also clear the version to force a fresh fetch
      ]);
      cacheInitialized = false;
      cachedDataFile = null;
    } catch (error) {
      logger.error('Error clearing data cache:', error);
      show(t('data_cache.clear_failed'), 'error');
    }
  });
}

/**
 * Get the current cached data (for admin page and other consumers)
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function getCachedData() {
  return cachedDataFile;
}

/**
 * Keep the shared in-memory cache in sync after a user exercise write so
 * storage.js and data-cache.js never serve divergent exercise lists.
 * M-4 FIX: Make cache snapshots immutable - replace object rather than mutate
 */
export function refreshCachedExercises(exercises) {
  if (cachedDataFile) {
    // Create a new object instead of mutating the existing one
    cachedDataFile = {
      ...cachedDataFile,
      exercises: Array.isArray(exercises) ? exercises : [],
    };
  }
}

/**
 * D-3 FIX: Upsert a single exercise into the cached exercise list.
 * Used by storage.js when saving a single exercise (not an array).
 */
export function upsertCachedExercise(exercise) {
  if (!cachedDataFile || !Array.isArray(cachedDataFile.exercises)) {
    // No cache yet, initialize with the single exercise
    cachedDataFile = { exercises: [exercise] };
    return;
  }

  const updatedExercises = [...cachedDataFile.exercises];
  const existingIndex = updatedExercises.findIndex((ex) => String(ex.id) === String(exercise.id));
  if (existingIndex !== -1) {
    updatedExercises[existingIndex] = exercise;
  } else {
    updatedExercises.push(exercise);
  }

  cachedDataFile = {
    ...cachedDataFile,
    exercises: updatedExercises,
  };
}

// Reload locale-specific reference data without clearing the cache first.
// Used when switching locales to ensure fresh data is loaded for the new
// language. Fetching/validating happens before any IndexedDB write so an
// offline locale switch keeps the last-known-good cache intact.
export async function reloadCacheForLocale() {
  return runCacheMutation(async () => {
    try {
      // Preserve existing user-added exercises before replacing reference data
      const existingExercises = await exercisesLoad();

      // M-15: Use deduplicated fetch to avoid duplicate requests
      const data = await fetchLocaleDataDeduped();
      if (!isUsableLocaleData(data)) {
        throw new Error('Invalid locale data received');
      }

      // Merge user exercises with fresh reference data and store everything
      cachedDataFile = await mergeAndPersist(data, existingExercises);
      cacheInitialized = true;
      return true;
    } catch (error) {
      logger.error('Error reloading cache for locale:', error);
      show(t('data_cache.reload_failed'), 'error');
      return false;
    }
  });
}
