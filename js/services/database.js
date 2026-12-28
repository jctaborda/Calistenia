// IndexedDB helper for PWA - stores large data (exercises, workouts) efficiently
// Avoids localStorage quota limits

import { logger } from '../utils/logger.js';

const DB_NAME = 'calisthenics-db';

/**
 * DATABASE VERSION CHANGELLOG
 *
 * Each DB_VERSION increment documents schema changes for migration tracking.
 * When adding new stores or modifying existing ones, increment this version.
 *
 * Version History:
 * - v1: Initial schema - exercises, workouts, state stores
 * - v2: Added modules, routines, categories, equipment, muscles, difficulties stores
 * - v3: Added deleted_items store for undo functionality
 * - v4: Added data_version store for cache sync tracking
 * - v5: [No changes - reserved]
 * - v6: [No changes - reserved]
 * - v7: Added shared_comments store for workout sharing
 * - v8: Added shared_comments workoutId index
 * - v9: Added ai_configs store for AI exercise form tracking configurations
 * - v10: Added shared_workouts store for shared workout snapshots
 * - v11: Fixed modules store keyPath issue (Firefox compatibility)
 * - v12: Non-destructive modules store migration and safer lifecycle handling
 *
 * Migration Guide:
 * 1. Increment DB_VERSION at top of file
 * 2. Add migration logic in onupgradeneeded handler below current version
 * 3. Test on fresh install and existing DB
 * 4. Update this changelog with new version details
 */
export const DB_VERSION = 12;
export const STORES = {
  EXERCISES: 'exercises',
  WORKOUTS: 'workouts',
  STATE: 'state',
  MODULES: 'modules',
  ROUTINES: 'routines',
  CATEGORIES: 'categories',
  EQUIPMENT: 'equipment',
  MUSCLES: 'muscles',
  DIFFICULTIES: 'difficulties',
  DELETED_ITEMS: 'deleted_items', // For undo functionality
  DATA_VERSION: 'data_version', // Tracks data.json version for cache sync
  SHARED_COMMENTS: 'shared_comments', // Stores comments for shared workouts
  AI_CONFIGS: 'ai_configs', // AI exercise form tracking configurations
  SHARED_WORKOUTS: 'shared_workouts', // Shared workout snapshots
};

let db = null;
let openDbPromise = null; // Deduplicate concurrent openDatabase() calls

/**
 * Check if an error indicates an IndexedDB quota exceeded condition.
 * Uses strict error name/code checking per spec instead of substring matching.
 */
function isQuotaExceededError(error) {
  if (!error) return false;
  // Strict check per IndexedDB spec: QuotaExceededError or DOMException with code 22
  if (error.name === '***') return true;
  if (error.name === 'DOMException' && error.code === 22) return true;
  // Firefox uses NS_ERROR_DOM_QUOTA_REACHED
  if (error.name === 'NS_ERROR_DOM_QUOTA_REACHED') return true;
  // Safari/WebKit uses code 1014
  if (error.code === 1014) return true;
  // Code 22 for DOMException quota
  if (error.code === 22) return true;
  // Fallback for older implementations
  const msg = String(error).toLowerCase();
  return msg.includes('quota') && msg.includes('exceeded');
}

/**
 * Show a user-friendly toast message when IndexedDB quota is exceeded.
 * Includes a button to navigate to profile for data management.
 */
function showQuotaExceededMessage() {
  // Import toast service dynamically to avoid circular dependencies
  import('./toast-service.js')
    .then(({ show }) => {
      import('../i18n.js').then(({ t }) => {
        show(t('state.storage_full'), 'error', {
          action: {
            label: t('nav.profile'),
            onClick: () => {
              window.location.hash = '#profile';
            },
          },
        });
      });
    })
    .catch((err) => {
      logger.error('Failed to show quota message:', err);
    });
}

/**
 * Attaches a transaction-level error handler that rejects the promise
 * and detects IndexedDB quota exceeded errors.
 */
function attachTransactionError(transaction) {
  let handled = false;
  const handleError = () => {
    if (handled) return;
    handled = true;
    const err = transaction.error;
    if (isQuotaExceededError(err)) {
      logger.error('IndexedDB quota exceeded:', err);
      showQuotaExceededMessage();
    } else {
      logger.error('IndexedDB transaction error:', err);
    }
  };
  const handleAbort = () => {
    logger.error('IndexedDB transaction aborted:', transaction.error);
  };

  // Use event listeners so later `transaction.onerror = ...` assignments
  // (used for promise rejection) do not replace quota detection/toasts.
  if (typeof transaction.addEventListener === 'function') {
    transaction.addEventListener('error', handleError);
    transaction.addEventListener('abort', handleAbort);
  } else {
    transaction.onerror = handleError;
    transaction.onabort = handleAbort;
  }
}

/**
 * Show a localized database lifecycle notice without creating a static
 * dependency cycle with the toast/i18n modules.
 */
function showDatabaseNotice(key, fallback) {
  Promise.all([import('../i18n.js'), import('./toast-service.js')])
    .then(([{ t }, { show }]) => {
      const message = typeof t === 'function' ? t(key) || fallback : fallback;
      show(message, 'error');
    })
    .catch((error) => {
      logger.warn(fallback, error);
    });
}

function extractModulesList(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.modules)) return value.modules;
  return [];
}

/**
 * Normalize legacy/modern modules payloads into { en: [], es: [] }.
 * Accepts:
 * - { en: [...], es: [...] }
 * - { en: { modules: [...] }, es: { modules: [...] } }
 * - { modules: [...], es: {...} } (legacy asymmetric shape)
 * - a flat array (treated as English modules)
 */
function normalizeModulesPayload(modulesData) {
  if (Array.isArray(modulesData)) {
    return { en: [...modulesData], es: [] };
  }
  if (!modulesData || typeof modulesData !== 'object') {
    return { en: [], es: [] };
  }
  const enSource =
    modulesData.en !== undefined
      ? modulesData.en
      : modulesData.modules !== undefined
        ? modulesData.modules
        : [];
  return {
    en: [...extractModulesList(enSource)],
    es: [...extractModulesList(modulesData.es)],
  };
}

/**
 * Normalize records loaded from the modules store (including legacy stores
 * without a keyPath) into the canonical { en: [], es: [] } shape.
 */
function normalizeModulesRecords(records) {
  const result = { en: [], es: [] };
  if (!Array.isArray(records)) return result;

  records.forEach((record) => {
    if (!record) return;
    if (Array.isArray(record)) {
      result.en.push(...record);
      return;
    }
    if (typeof record !== 'object') return;

    if (record.en !== undefined || record.es !== undefined) {
      result.en.push(...extractModulesList(record.en));
      result.es.push(...extractModulesList(record.es));
      if (Array.isArray(record.modules)) {
        result.en.push(...record.modules);
      }
      return;
    }

    if (record.lang === 'en' || record.lang === 'es') {
      result[record.lang].push(...extractModulesList(record));
      return;
    }

    if (Array.isArray(record.modules)) {
      result.en.push(...record.modules);
      return;
    }

    // Legacy individual module records (pre-bilingual store keyed by id)
    if (record.id !== undefined) {
      result.en.push(record);
    }
  });

  return result;
}

export function openDatabase() {
  // Deduplicate concurrent open calls — return the shared promise if one is pending
  if (openDbPromise) {
    return openDbPromise;
  }

  openDbPromise = new Promise((resolve, reject) => {
    if (db) {
      resolve(db);
      openDbPromise = null;
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onblocked = () => {
      logger.warn('Database upgrade blocked by another open connection');
      showDatabaseNotice(
        'database.update_blocked',
        'Database update is blocked by another tab. Close other app tabs and try again.',
      );
    };

    request.onerror = () => {
      logger.error('Failed to open database:', request.error);
      openDbPromise = null;
      reject(request.error);
    };

    request.onsuccess = () => {
      db = request.result;
      openDbPromise = null;
      if (db) {
        // Close stale connections when another tab upgrades the database so
        // its versionchange transaction is not blocked.
        db.onversionchange = () => {
          try {
            db.close();
          } catch (error) {
            logger.warn('Error closing outdated database connection:', error);
          }
          db = null;
          showDatabaseNotice(
            'database.version_changed',
            'The app database was updated in another tab. Reload to continue.',
          );
        };
        db.onclose = () => {
          db = null;
        };
      }
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // Create object store for exercises
      if (!database.objectStoreNames.contains(STORES.EXERCISES)) {
        const exerciseStore = database.createObjectStore(STORES.EXERCISES, { keyPath: 'id' });
        exerciseStore.createIndex('name', 'name', { unique: false });
      }

      // Create object store for workouts (array of workout objects)
      if (!database.objectStoreNames.contains(STORES.WORKOUTS)) {
        const workoutStore = database.createObjectStore(STORES.WORKOUTS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        workoutStore.createIndex('date', 'date', { unique: false });
        workoutStore.createIndex('userId', 'userId', { unique: false });
      }

      // Create object store for app state (small metadata)
      if (!database.objectStoreNames.contains(STORES.STATE)) {
        database.createObjectStore(STORES.STATE, { keyPath: 'key' });
      }

      // Migrate: if modules store exists without keyPath, read existing
      // records SYNCHRONOUSLY via cursor iteration within the upgrade
      // transaction, then recreate the store with keyPath 'lang' and rewrite
      // them so saved custom modules are preserved instead of silently
      // discarded.
      //
      // IMPORTANT: getAll().onsuccess callbacks run asynchronously and the
      // versionchange transaction may auto-commit before they fire, causing
      // InvalidStateError on deleteObjectStore/createObjectStore. Cursor
      // iteration keeps everything synchronous within the transaction.
      if (database.objectStoreNames.contains(STORES.MODULES)) {
        const upgradeTx = event.target.transaction;
        const oldStore = upgradeTx?.objectStore?.(STORES.MODULES);
        if (oldStore && !oldStore.keyPath) {
          // Synchronous cursor read — safe inside the upgrade transaction
          const legacyRecords = [];
          const cursorRequest = oldStore.openCursor();
          cursorRequest.onsuccess = (cursorEvent) => {
            const cursor = cursorEvent.target.result;
            if (cursor) {
              legacyRecords.push(cursor.value);
              cursor.continue();
            } else {
              // Cursor exhausted — now safe to delete and recreate the store
              // while the upgrade transaction is still active
              const migrated = normalizeModulesRecords(legacyRecords);
              try {
                database.deleteObjectStore(STORES.MODULES);
                const moduleStore = database.createObjectStore(STORES.MODULES, {
                  keyPath: 'lang',
                });
                moduleStore.createIndex('lang', 'lang', { unique: true });
                moduleStore.put({ lang: 'en', modules: migrated.en });
                moduleStore.put({ lang: 'es', modules: migrated.es });
              } catch (error) {
                logger.error('Error recreating modules store during migration:', error);
              }
            }
          };
          cursorRequest.onerror = () => {
            logger.error('Error reading legacy modules store:', cursorRequest.error);
          };
        }
      }

      // Create object store for skill modules (bilingual: 'en' and 'es' entries)
      // Only create if it doesn't exist and wasn't just migrated above
      if (!database.objectStoreNames.contains(STORES.MODULES)) {
        const moduleStore = database.createObjectStore(STORES.MODULES, { keyPath: 'lang' });
        moduleStore.createIndex('lang', 'lang', { unique: true });
      }

      // Create object store for routines
      if (!database.objectStoreNames.contains(STORES.ROUTINES)) {
        database.createObjectStore(STORES.ROUTINES, { keyPath: 'id' });
      }

      // Create object store for categories
      if (!database.objectStoreNames.contains(STORES.CATEGORIES)) {
        database.createObjectStore(STORES.CATEGORIES, { keyPath: 'id' });
      }

      // Create object store for equipment
      if (!database.objectStoreNames.contains(STORES.EQUIPMENT)) {
        database.createObjectStore(STORES.EQUIPMENT, { keyPath: 'id' });
      }

      // Create object store for muscles
      if (!database.objectStoreNames.contains(STORES.MUSCLES)) {
        database.createObjectStore(STORES.MUSCLES, { keyPath: 'id' });
      }

      // Create object store for difficulties
      if (!database.objectStoreNames.contains(STORES.DIFFICULTIES)) {
        database.createObjectStore(STORES.DIFFICULTIES, { keyPath: 'id' });
      }

      // Create object store for deleted items (undo functionality)
      if (!database.objectStoreNames.contains(STORES.DELETED_ITEMS)) {
        const deletedStore = database.createObjectStore(STORES.DELETED_ITEMS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        deletedStore.createIndex('type', 'type', { unique: false });
        deletedStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      // Create object store for data version tracking (cache sync)
      if (!database.objectStoreNames.contains(STORES.DATA_VERSION)) {
        database.createObjectStore(STORES.DATA_VERSION, { keyPath: 'key' });
      }

      // Create object store for shared workout comments
      if (!database.objectStoreNames.contains(STORES.SHARED_COMMENTS)) {
        database.createObjectStore(STORES.SHARED_COMMENTS, { keyPath: 'workoutId' });
      }

      // Create object store for AI exercise form tracking configurations
      if (!database.objectStoreNames.contains(STORES.AI_CONFIGS)) {
        database.createObjectStore(STORES.AI_CONFIGS, { keyPath: 'lang' });
      }

      // Create object store for shared workouts (M-14)
      if (!database.objectStoreNames.contains(STORES.SHARED_WORKOUTS)) {
        database.createObjectStore(STORES.SHARED_WORKOUTS, { keyPath: 'id' });
      }
    };
  });

  return openDbPromise;
}

// Generic store operation - clear and put all items into a named store
async function storeAll(storeName, itemsArray) {
  const database = await openDatabase();
  const transaction = database.transaction([storeName], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(storeName);

  const clearRequest = store.clear();
  clearRequest.onerror = () =>
    logger.error(`Error clearing ${storeName} store:`, clearRequest.error);

  itemsArray.forEach((item) => {
    const putRequest = store.put(item);
    putRequest.onerror = () => {
      if (isQuotaExceededError(putRequest.error)) {
        showQuotaExceededMessage();
      }
      logger.error(`Error storing item in ${storeName}:`, putRequest.error);
    };
  });

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
  });
}

// Generic load operation - get all items from a named store
async function loadAll(storeName) {
  const database = await openDatabase();
  const transaction = database.transaction([storeName], 'readonly');
  attachTransactionError(transaction);
  const store = transaction.objectStore(storeName);

  return new Promise((resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => {
      logger.error(`Error loading ${storeName} from IndexedDB:`, request.error);
      reject(request.error);
    };
  });
}

// Routines operations
export async function storeRoutines(routinesArray) {
  return storeAll(STORES.ROUTINES, routinesArray);
}

export async function updateRoutines(updatedRoutine) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.ROUTINES], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.ROUTINES);

  store.put(updatedRoutine);

  // Resolve on transaction completion, not request success, to ensure data is committed
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

// Delete routine
export async function deleteRoutine(routineId) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.ROUTINES], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.ROUTINES);

  store.delete(routineId);

  // Resolve on transaction completion, not request success, to ensure data is committed
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function routinesLoad() {
  return loadAll(STORES.ROUTINES);
}

// Exercises operations
export async function storeExercises(exercisesArray) {
  return storeAll(STORES.EXERCISES, exercisesArray);
}

export async function putExercise(exercise) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.EXERCISES], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.EXERCISES);
  store.put(exercise);

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true, exercise });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function deleteExercise(id) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.EXERCISES], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.EXERCISES);
  store.delete(id);

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true, id });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function exercisesLoad() {
  return loadAll(STORES.EXERCISES);
}

// Categories operations
export async function storeCategories(categoriesArray) {
  return storeAll(STORES.CATEGORIES, categoriesArray);
}

export async function categoriesLoad() {
  return loadAll(STORES.CATEGORIES);
}

// Equipment operations
export async function storeEquipment(equipmentArray) {
  return storeAll(STORES.EQUIPMENT, equipmentArray);
}

export async function equipmentLoad() {
  return loadAll(STORES.EQUIPMENT);
}

// Muscles operations
export async function storeMuscles(musclesArray) {
  return storeAll(STORES.MUSCLES, musclesArray);
}

export async function musclesLoad() {
  return loadAll(STORES.MUSCLES);
}

// Difficulties operations
export async function storeDifficulties(difficultiesArray) {
  return storeAll(STORES.DIFFICULTIES, difficultiesArray);
}

export async function difficultiesLoad() {
  return loadAll(STORES.DIFFICULTIES);
}

// Data version operations
export async function storeDataVersion(version) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.DATA_VERSION], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.DATA_VERSION);

  store.put({ key: 'dataVersion', version });

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function loadDataVersion() {
  try {
    const database = await openDatabase();
    const transaction = database.transaction([STORES.DATA_VERSION], 'readonly');
    attachTransactionError(transaction);
    const store = transaction.objectStore(STORES.DATA_VERSION);

    return new Promise((resolve) => {
      const request = store.get('dataVersion');

      request.onsuccess = () => resolve(request.result?.version || null);
      request.onerror = () => {
        // Treat transaction errors as "no version stored" — not a fatal error
        logger.warn('Could not load data version from IndexedDB:', request.error);
        resolve(null);
      };
      request.onabort = () => {
        // Database was aborted (e.g., closing) — treat as no version
        resolve(null);
      };
    });
  } catch (error) {
    // Database not available yet or other error — not a fatal error
    logger.warn('Could not open database to load data version:', error);
    return null;
  }
}

// AI Configs operations (bilingual: stores 'en' and 'es' keyed entries)
export async function storeAIConfigs(data) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.AI_CONFIGS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.AI_CONFIGS);

  // Store keyed by lang ('en'/'es') so entries don't overwrite each other
  const storeKeyPath = store.keyPath;
  if (storeKeyPath) {
    store.put(data);
  } else {
    store.put(data, data.lang);
  }

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function aiConfigsLoad() {
  try {
    const database = await openDatabase();
    const transaction = database.transaction([STORES.AI_CONFIGS], 'readonly');
    attachTransactionError(transaction);
    const store = transaction.objectStore(STORES.AI_CONFIGS);

    return new Promise((resolve) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const results = request.result || [];
        if (results.length === 0) {
          resolve(null);
          return;
        }
        // Return bilingual entries separated by lang so callers can pick
        // the configs matching the current locale instead of a mixed merge
        const merged = { en: [], es: [] };
        results.forEach((entry) => {
          if (Array.isArray(entry.configs)) {
            if (entry.lang === 'es') {
              merged.es.push(...entry.configs);
            } else {
              merged.en.push(...entry.configs);
            }
          }
        });
        resolve(merged);
      };
      request.onerror = () => {
        logger.warn('Could not load AI configs from IndexedDB:', request.error);
        resolve(null);
      };
    });
  } catch (error) {
    logger.warn('Could not open database to load AI configs:', error);
    return null;
  }
}

// Load workouts
export async function loadWorkouts() {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.WORKOUTS], 'readonly');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.WORKOUTS);

  return new Promise((resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => {
      logger.error('Error loading workouts from IndexedDB:', request.error);
      reject(request.error);
    };
  });
}

// Store workout
export async function storeWorkout(workout) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.WORKOUTS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.WORKOUTS);

  const putRequest = store.put(workout);
  putRequest.onerror = () => {
    if (isQuotaExceededError(putRequest.error)) {
      showQuotaExceededMessage();
    }
  };

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

// Store multiple workouts in a single transaction (batch import)
export async function storeWorkouts(workouts) {
  if (!Array.isArray(workouts) || workouts.length === 0) {
    return { success: true, count: 0 };
  }

  const database = await openDatabase();
  const transaction = database.transaction([STORES.WORKOUTS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.WORKOUTS);

  let putError = null;
  workouts.forEach((workout) => {
    const putRequest = store.put(workout);
    putRequest.onerror = () => {
      if (isQuotaExceededError(putRequest.error)) {
        showQuotaExceededMessage();
      }
      putError = putError || putRequest.error;
    };
  });

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      if (putError) {
        logger.error('Error storing workouts:', putError);
        reject(putError);
      } else {
        resolve({ success: true, count: workouts.length });
      }
    };
    transaction.onerror = () => reject(transaction.error);
  });
}

// Delete workout
export async function deleteWorkout(workoutId) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.WORKOUTS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.WORKOUTS);
  store.delete(workoutId);

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

// Clear database
export async function clearDatabase() {
  const database = await openDatabase();
  const transaction = database.transaction([...Object.values(STORES)], 'readwrite');
  attachTransactionError(transaction);

  for (const storeName of Object.values(STORES)) {
    const store = transaction.objectStore(storeName);
    const clearRequest = store.clear();
    clearRequest.onerror = () => logger.error(`Error clearing ${storeName}:`, clearRequest.error);
  }

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
  });
}

// Get database size
export async function getDatabaseSize() {
  const database = await openDatabase();
  const storeNames = [...database.objectStoreNames];

  const counts = {};
  const stores = {};
  const promises = storeNames.map((storeName) => {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([storeName], 'readonly');
      attachTransactionError(transaction);
      const store = transaction.objectStore(storeName);
      const request = store.count();

      request.onsuccess = () => resolve({ name: storeName, count: request.result });
      request.onerror = () => reject(request.error);
    });
  });

  const results = await Promise.all(promises);

  results.forEach((r) => {
    counts[r.name] = r.count;
    // Normalized per-store shape: { count, size }. `size` mirrors the record
    // count (IndexedDB does not expose byte sizes per store) so existing
    // callers checking `.size` take the numeric path instead of undefined.
    stores[r.name] = { count: r.count, size: r.count };
  });

  // Also get storage estimate if available
  let storageEstimate = null;
  if (navigator.storage && navigator.storage.estimate) {
    try {
      storageEstimate = await navigator.storage.estimate();
    } catch {
      // Storage estimate not available
    }
  }

  return {
    stores,
    counts,
    storeCount: storeNames.length,
    totalItems: Object.values(counts).reduce((sum, c) => sum + c, 0),
    storageEstimate: storageEstimate
      ? {
        quota: storageEstimate.quota,
        usage: storageEstimate.usage,
        usagePercent:
            storageEstimate.quota > 0
              ? Math.round((storageEstimate.usage / storageEstimate.quota) * 100)
              : 0,
      }
      : null,
  };
}

// Modules operations
export async function storeModules(modulesData) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.MODULES], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.MODULES);
  const normalized = normalizeModulesPayload(modulesData);

  const clearRequest = store.clear();
  clearRequest.onerror = () => logger.error('Error clearing modules store:', clearRequest.error);

  // Store as language-keyed entries (keyPath: 'lang')
  const putEn = store.put({ lang: 'en', modules: normalized.en });
  const putEs = store.put({ lang: 'es', modules: normalized.es });
  putEn.onerror = () => logger.error('Error storing en modules:', putEn.error);
  putEs.onerror = () => logger.error('Error storing es modules:', putEs.error);

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function modulesLoad() {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.MODULES], 'readonly');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.MODULES);

  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => {
      resolve(normalizeModulesRecords(request.result || []));
    };
    request.onerror = () => {
      logger.error('Error loading modules from IndexedDB:', request.error);
      reject(request.error);
    };
  });
}

export async function deleteModule(moduleId) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.MODULES], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.MODULES);
  const targetId = String(moduleId);

  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const records = request.result || [];
      records.forEach((record) => {
        if (!record || typeof record !== 'object' || !Array.isArray(record.modules)) return;
        const filtered = record.modules.filter((module) => String(module?.id) !== targetId);
        if (filtered.length !== record.modules.length) {
          store.put({ ...record, lang: record.lang || 'en', modules: filtered });
        }
      });
    };
    request.onerror = () => {
      logger.error('Error reading modules for deletion:', request.error);
      reject(request.error);
    };

    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

// Helper function to get exercise by ID
export async function getExerciseById(id) {
  const exercises = await exercisesLoad();
  return exercises.find((exercise) => String(exercise.id) === String(id)) || null;
}

// Deleted items operations (for undo functionality)
export async function saveDeletedItem(type, item, originalId) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.DELETED_ITEMS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.DELETED_ITEMS);

  const itemData = {
    type,
    item,
    originalId,
    timestamp: Date.now(),
  };

  const putRequest = store.put(itemData);

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true, id: putRequest.result });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function getDeletedItemsByType(type) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.DELETED_ITEMS], 'readonly');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.DELETED_ITEMS);

  return new Promise((resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => {
      const allItems = request.result || [];
      const filtered = allItems.filter((item) => item.type === type);
      resolve(filtered);
    };
    request.onerror = () => {
      logger.error('Error loading deleted items from IndexedDB:', request.error);
      reject(request.error);
    };
  });
}

export async function deleteDeletedItem(id) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.DELETED_ITEMS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.DELETED_ITEMS);
  store.delete(id);

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

export async function clearExpiredDeletedItems(retentionMs) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.DELETED_ITEMS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.DELETED_ITEMS);

  const cutoffTime = Date.now() - retentionMs;
  let deletedCount = 0;

  return new Promise((resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => {
      const allItems = request.result || [];
      const expiredIds = allItems
        .filter((item) => item.timestamp < cutoffTime)
        .map((item) => item.id);

      if (expiredIds.length > 0) {
        expiredIds.forEach((id) => {
          store.delete(id);
          deletedCount++;
        });
      }

      // H7 FIX: Resolve on transaction completion, not request success
      transaction.oncomplete = () => resolve({ deletedCount });
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
    };
    request.onerror = () => {
      logger.error('Error clearing expired deleted items:', request.error);
      reject(request.error);
    };
  });
}

// Shared workout operations (M-14: IndexedDB instead of localStorage)
// NOTE: storeSharedWorkout, deleteSharedWorkout removed as unused exports (M-04 cleanup)
// These were never called by any producer code. If sharing is implemented,
// re-add them or use loadSharedWorkout for read-only access.

export async function loadSharedWorkout(workoutId) {
  const id = String(workoutId);
  try {
    const database = await openDatabase();
    const transaction = database.transaction([STORES.SHARED_WORKOUTS], 'readonly');
    attachTransactionError(transaction);
    const store = transaction.objectStore(STORES.SHARED_WORKOUTS);
    const fromIdb = await new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    if (fromIdb) return fromIdb;
  } catch (error) {
    logger.warn('Failed to load shared workout from IndexedDB:', error);
  }
  return null;
}

// NOTE: deleteSharedWorkout removed as unused export (M-04 cleanup)

// Shared comments operations
export async function storeSharedComments(workoutId, commentsArray) {
  // Sanitize comments before storing (defense in depth)
  const sanitizedComments = commentsArray.map((comment) => ({
    name: sanitizeCommentText(comment.name),
    text: sanitizeCommentText(comment.text),
    date: comment.date,
  }));

  const database = await openDatabase();
  const transaction = database.transaction([STORES.SHARED_COMMENTS], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.SHARED_COMMENTS);

  const putRequest = store.put({ workoutId, comments: sanitizedComments });
  putRequest.onerror = () => {
    if (isQuotaExceededError(putRequest.error)) {
      showQuotaExceededMessage();
    }
  };

  // H7 FIX: Resolve on transaction completion, not request success
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve({ success: true });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

// Normalize comment text before storing. Values are stored raw; they are
// HTML-escaped only when rendered, which avoids double-escaping entities.
function sanitizeCommentText(text) {
  if (typeof text !== 'string') return '';
  return text.trim().slice(0, 5000);
}

export async function loadSharedComments(workoutId) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.SHARED_COMMENTS], 'readonly');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.SHARED_COMMENTS);

  return new Promise((resolve, reject) => {
    const request = store.get(workoutId);
    request.onsuccess = () => {
      resolve(request.result?.comments || []);
    };
    request.onerror = () => {
      logger.error('Error loading shared comments from IndexedDB:', request.error);
      reject(request.error);
    };
  });
}
