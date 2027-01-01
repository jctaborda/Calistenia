// Shared workout and comments database operations
import {
  openDatabase,
  STORES,
  attachTransactionError,
  isQuotaExceededError,
  showQuotaExceededMessage,
} from './connection.js';
import { logger } from '../../utils/logger.js';

// Shared workout operations (M-14: IndexedDB instead of localStorage)
// D-12 NOTE: storeSharedWorkout, deleteSharedWorkout were removed as unused exports (M-04 cleanup).
// Currently, the share workout feature uses Web Share API / clipboard (see event-delegation.js)
// and does NOT persist to the SHARED_WORKOUTS store. The shared-workout-view route exists
// but will always show "not found" since nothing writes to this store.
//
// To complete the shared workout feature, a producer would need to:
// 1. Save workout snapshots to SHARED_WORKOUTS when sharing
// 2. Generate shareable URLs/IDs
// 3. Navigate to #shared-workout/{id}
//
// For now, the route/view is kept for future implementation but is effectively dead.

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
