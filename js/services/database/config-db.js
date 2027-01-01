// Configuration database operations (AI configs, data version)
import { openDatabase, STORES, attachTransactionError } from './connection.js';
import { logger } from '../../utils/logger.js';
import { getLocale } from '../../i18n.js';

// Data version operations
// D-7 FIX: Store per-locale versions (dataVersion:en, dataVersion:es) instead of one global key
export async function storeDataVersion(version) {
  const database = await openDatabase();
  const transaction = database.transaction([STORES.DATA_VERSION], 'readwrite');
  attachTransactionError(transaction);
  const store = transaction.objectStore(STORES.DATA_VERSION);

  const locale = getLocale();
  const key = `dataVersion:${locale}`;
  store.put({ key, version, locale });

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

    const locale = getLocale();
    const key = `dataVersion:${locale}`;

    return new Promise((resolve) => {
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result?.version || null);
      request.onerror = () => {
        // Treat transaction errors as "no version stored" — not a fatal error
        logger.warn('Could not load data version from IndexedDB:', request.error);
        resolve(null);
      };
      // D-9 FIX: Removed request.onabort - it's not a reliable abort signal.
      // Transaction-level abort is handled by attachTransactionError.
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
        // D-9 FIX: Always return consistent shape { en: [], es: [] } instead of null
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
        // D-9 FIX: Return consistent empty shape instead of null
        resolve({ en: [], es: [] });
      };
    });
  } catch (error) {
    logger.warn('Could not open database to load AI configs:', error);
    // D-9 FIX: Return consistent empty shape instead of null
    return { en: [], es: [] };
  }
}
