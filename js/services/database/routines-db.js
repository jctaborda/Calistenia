// Routine database operations
import { openDatabase, STORES, attachTransactionError, storeAll, loadAll } from './connection.js';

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
