// Database management operations (size, clear)
import { openDatabase, STORES, attachTransactionError } from './connection.js';
import { logger } from '../../utils/logger.js';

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
    // D-9 FIX: Add transaction-level onabort handler
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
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
