// Configuration database operations (AI configs, data version)
import { openDatabase, STORES, attachTransactionError } from './connection.js';
import { logger } from '../../utils/logger.js';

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