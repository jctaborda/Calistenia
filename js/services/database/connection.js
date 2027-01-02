// Database connection and shared utilities
// Core IndexedDB connection management, transaction handling, and error detection

import { logger } from '../../utils/logger.js';

export const DB_NAME = 'calisthenics-db';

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
export function isQuotaExceededError(error) {
  if (!error) return false;
  // Strict check per IndexedDB spec: QuotaExceededError or DOMException with code 22
  if (error.name === 'QuotaExceededError') return true;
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
export function showQuotaExceededMessage() {
  // Import toast service dynamically to avoid circular dependencies
  import('../toast-service.js')
    .then(({ show }) => {
      import('../../i18n.js').then(({ t }) => {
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
export function attachTransactionError(transaction) {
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
export function showDatabaseNotice(key, fallback) {
  Promise.all([import('../../i18n.js'), import('../toast-service.js')])
    .then(([{ t }, { show }]) => {
      const message = typeof t === 'function' ? t(key) || fallback : fallback;
      show(message, 'error');
    })
    .catch((error) => {
      logger.warn(fallback, error);
    });
}

/**
 * Open the database connection with deduplication
 */
export function openDatabase() {
  // D-2 FIX: Return cached DB immediately if available, before assigning openDbPromise
  if (db) {
    return Promise.resolve(db);
  }

  // Deduplicate concurrent open calls — return the shared promise if one is pending
  if (openDbPromise) {
    return openDbPromise;
  }

  openDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onblocked = () => {
      logger.warn('Database upgrade blocked by another open connection');
      openDbPromise = null;
      showDatabaseNotice(
        'database.update_blocked',
        'Database update is blocked by another tab. Close other app tabs and try again.',
      );
      reject(new Error('Database upgrade blocked by another open connection'));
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
          // D-2 FIX: Clear openDbPromise so future calls can reopen
          openDbPromise = null;
          showDatabaseNotice(
            'database.version_changed',
            'The app database was updated in another tab. Reload to continue.',
          );
        };
        db.onclose = () => {
          db = null;
          // D-2 FIX: Clear openDbPromise so future calls can reopen
          openDbPromise = null;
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

/**
 * Generic store operation - clear and put all items into a named store
 */
export async function storeAll(storeName, itemsArray) {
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
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

/**
 * Generic load operation - get all items from a named store
 */
export async function loadAll(storeName) {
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

    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

// Module normalization utilities (needed for connection.js migration logic)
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
export function normalizeModulesPayload(modulesData) {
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
export function normalizeModulesRecords(records) {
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
