// Workout database operations
import {
  openDatabase,
  STORES,
  attachTransactionError,
  isQuotaExceededError,
  showQuotaExceededMessage,
  loadAll,
} from './connection.js';
import { logger } from '../../utils/logger.js';

export async function loadWorkouts() {
  return loadAll(STORES.WORKOUTS);
}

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
    // D-9 FIX: Add transaction-level onabort handler
    transaction.onabort = () => reject(transaction.error || new Error('Transaction aborted'));
  });
}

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
