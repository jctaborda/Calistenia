// Skill modules database operations
import {
  openDatabase,
  STORES,
  attachTransactionError,
  normalizeModulesPayload,
  normalizeModulesRecords,
} from './connection.js';
import { logger } from '../../utils/logger.js';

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
