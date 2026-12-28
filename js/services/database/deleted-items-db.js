// Deleted items database operations (for undo functionality)
import { openDatabase, STORES, attachTransactionError } from './connection.js';
import { logger } from '../../utils/logger.js';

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