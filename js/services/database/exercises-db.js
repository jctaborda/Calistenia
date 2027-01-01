// Exercise database operations
import { openDatabase, STORES, attachTransactionError, storeAll, loadAll } from './connection.js';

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

// Helper function to get exercise by ID
export async function getExerciseById(id) {
  const exercises = await exercisesLoad();
  return exercises.find((exercise) => String(exercise.id) === String(id)) || null;
}
