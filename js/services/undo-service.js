// Undo Service - Handles temporary storage of deleted items and restore functionality
import {
  saveDeletedItem,
  getDeletedItemsByType,
  deleteDeletedItem,
  clearExpiredDeletedItems,
  exercisesLoad,
  routinesLoad,
  storeRoutines,
} from './database.js';
import { loadModules, saveModules } from './modules-service.js';
import { saveExercises } from './storage.js';
import { show } from './toast-service.js';
import { getState, updateState } from './state.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../utils/html-helpers.js';
import {
  UNDO_RETENTION_MS,
  UNDO_CLEANUP_INTERVAL_MS,
  UNDO_TOAST_DURATION_MS,
  CLEANUP_INITIAL_DELAY_MS,
} from '../constants.js';
import { logger } from '../utils/logger.js';
const undoToasts = new Map(); // Track active undo toast notifications (keyed by type:id)

/**
 * Save a deleted item for potential undo
 * @param {string} type - Type of item (exercise, module, routine)
 * @param {Object} item - The full item data that was deleted
 * @param {string|number} originalId - The original ID of the deleted item
 */
let cleanupScheduled = false;
let cleanupTimerHandle = null; // H9 FIX: Track cleanup timer for proper disposal

export async function saveForUndo(type, item, originalId) {
  try {
    await saveDeletedItem(type, item, originalId);
  } catch (error) {
    logger.error('Failed to save item for undo:', error);
    // W-22 FIX: Return false on tombstone save failure so caller can skip undo toast
    return false;
  }

  // Schedule cleanup independently from the toast UI so a rendering failure
  // cannot prevent expired tombstones from being purged.
  try {
    if (!cleanupScheduled) {
      cleanupScheduled = true;
      cleanupExpiredItems();
    }
  } catch (error) {
    logger.error('Failed to schedule undo cleanup:', error);
  }

  // W-22 FIX: Only show undo toast if tombstone was saved successfully
  try {
    showUndoToast(type, originalId);
  } catch (error) {
    logger.error('Failed to show undo toast:', error);
  }

  // W-22 FIX: Return true on success
  return true;
}
/**
 * Show a toast notification with undo option
 * @param {string} type - Type of deleted item
 * @param {string|number} originalId - Original ID of the item
 */
function showUndoToast(type, originalId) {
  const toastKey = `${type}:${originalId}`;

  // Remove any existing toast for this specific item
  if (undoToasts.has(toastKey)) {
    dismissUndoToast(toastKey);
  }

  const actionLabels = {
    exercise: t('undo_service.exercise') || 'Exercise',
    module: t('undo_service.module') || 'Module',
    routine: t('undo_service.routine') || 'Routine',
    'body-metric': t('undo_service.body_metric') || 'Body Metric',
    'workout-history': t('undo_service.workout') || 'Workout',
  };
  const label = actionLabels[type] || t('undo_service.item') || 'Item';

  // Create toast element
  const toast = document.createElement('div');
  toast.className = 'undo-toast';
  toast.innerHTML = `
<span class="undo-toast__message">
${escapeHtml(label)} ${t('undo_service.deleted') || 'deleted'}. 
<button type="button" class="undo-toast__undo-btn" data-type="${escapeHtml(type)}" data-id="${escapeHtml(String(originalId))}">${escapeHtml(t('undo_service.undo') || 'Undo')}</button>
</span>
`;
  document.body.appendChild(toast);

  // Handle undo button click
  const undoBtn = toast.querySelector('.undo-toast__undo-btn');
  const undoHandler = async () => {
    await restoreItem(type, originalId);
    dismissUndoToast(toastKey);
  };
  undoBtn.addEventListener('click', undoHandler);

  // Auto-dismiss after duration
  const timeoutId = setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
    undoToasts.delete(toastKey);
  }, UNDO_TOAST_DURATION_MS);

  undoToasts.set(toastKey, { toast, timeoutId, undoHandler });
}
/**
 * Dismiss and clean up a specific undo toast
 * @param {string} toastKey - Key to dismiss (format: type:id)
 */
function dismissUndoToast(toastKey) {
  if (undoToasts.has(toastKey)) {
    const { toast, timeoutId, undoHandler } = undoToasts.get(toastKey);
    clearTimeout(timeoutId);
    if (toast.parentNode) {
      toast.remove();
    }
    // Remove event listener to prevent memory leak
    if (undoHandler) {
      const undoBtn = toast.querySelector('.undo-toast__undo-btn');
      if (undoBtn) {
        undoBtn.removeEventListener('click', undoHandler);
      }
    }
    undoToasts.delete(toastKey);
  }
}
/**
 * Dismiss all active undo toasts
 */
export function dismissAllUndoToasts() {
  Array.from(undoToasts.keys()).forEach((toastKey) => {
    dismissUndoToast(toastKey);
  });
}
/**
 * Restore a deleted item
 * @param {string} type - Type of item to restore
 * @param {string|number} originalId - Original ID of the item
 */
async function restoreItem(type, originalId) {
  try {
    const deletedItems = await getDeletedItemsByType(type);
    const deletedItem = deletedItems.find(
      (d) => d.originalId === String(originalId) || d.originalId === Number(originalId)
    );
    if (!deletedItem) {
      logger.warn('No deleted item found for restore:', originalId, type);
      return false;
    }
    // Restore based on type
    let success = false;
    switch (type) {
      case 'exercise':
        // Exercises are stored as an array, so we need to add it back
        const exercises = await exercisesLoad();
        if (!exercises.find((e) => String(e.id) === String(deletedItem.originalId))) {
          exercises.push(deletedItem.item);
          await saveExercises(exercises);
          // H9 FIX: Update state after DB write
          updateState({ exercises });
        }
        success = true;
        break;

      case 'module':
        const modules = await loadModules();
        if (!modules.find((m) => String(m.id) === String(deletedItem.originalId))) {
          modules.push(deletedItem.item);
          await saveModules(modules);
          // H9 FIX: Update state after DB write
          updateState({ modules });
        }
        success = true;
        break;

      case 'routine':
        const routines = await routinesLoad();
        if (!routines.find((r) => String(r.id) === String(deletedItem.originalId))) {
          routines.push(deletedItem.item);
          await storeRoutines(routines);
          // H9 FIX: Update state after DB write
          updateState({ routines });
        }
        success = true;
        break;
      case 'body-metric':
        // Restore body metric to user state
        const state = getState();
        const existingMetrics = state.user?.bodyMetrics || [];
        const newItem = deletedItem.item;

        // Check if already exists by stable identity (date + weight + bodyFat);
        // array indices are reassigned on delete and are not reliable.
        const isSameMetric = (m) =>
          m &&
          newItem &&
          String(m.date) === String(newItem.date) &&
          Number(m.weight) === Number(newItem.weight) &&
          Number(m.bodyFat ?? 0) === Number(newItem.bodyFat ?? 0);
        if (!existingMetrics.some(isSameMetric)) {
          const updatedMetrics = [...existingMetrics, newItem].map((metric, i) => ({
            ...metric,
            index: i,
          }));

          updateState({ user: { ...state.user, bodyMetrics: updatedMetrics } });
        }
        success = true;
        break;

      case 'workout-history':
        // Restore workout to history and persist to IndexedDB
        const historyState = getState();
        const existingHistory = historyState.history || [];
        const newWorkout = deletedItem.item;

        // Check if already exists (by id, normalized)
        if (
          !existingHistory.some((w) => w && newWorkout && String(w.id) === String(newWorkout.id))
        ) {
          const updatedHistory = [...existingHistory, newWorkout];
          updateState({ history: updatedHistory });
          // H9 FIX: Persist to IndexedDB
          try {
            const { storeWorkout } = await import('./database.js');
            await storeWorkout(newWorkout);
          } catch (err) {
            logger.warn('Failed to persist restored workout to IndexedDB:', err);
          }
        }
        success = true;
        break;
    }
    if (success) {
      // Delete from deleted items store
      await deleteDeletedItem(deletedItem.id);
      return true;
    } else {
      // H9 FIX: Use localized message
      show(t('undo_service.restore_failed') || 'Restore failed - item may already exist', 'error');
      return false;
    }
  } catch (error) {
    logger.error('Failed to restore item:', error);
    // H9 FIX: Use localized message
    show(t('undo_service.restore_error') || 'Failed to restore item', 'error');
    return false;
  }
}
/**
 * Clean up expired deleted items
 */
async function cleanupExpiredItems() {
  try {
    await clearExpiredDeletedItems(UNDO_RETENTION_MS);
  } catch (error) {
    logger.error('Error cleaning up expired items:', error);
  } finally {
    // Always reset flag and schedule next cleanup, even on error
    cleanupScheduled = false;
    // H9 FIX: Clear existing timer before scheduling new one
    if (cleanupTimerHandle) {
      clearTimeout(cleanupTimerHandle);
    }
    cleanupTimerHandle = setTimeout(() => {
      cleanupExpiredItems();
    }, UNDO_CLEANUP_INTERVAL_MS);
  }
}
/**
 * Initialize the undo service - starts periodic cleanup
 */
export function initUndoService() {
  // Start initial cleanup
  // H9 FIX: Clear existing timer before scheduling new one
  if (cleanupTimerHandle) {
    clearTimeout(cleanupTimerHandle);
  }
  cleanupTimerHandle = setTimeout(cleanupExpiredItems, CLEANUP_INITIAL_DELAY_MS); // First cleanup after 5 seconds
}

/**
 * H9 FIX: Dispose cleanup timer (for testing/cleanup)
 */
export function disposeUndoService() {
  if (cleanupTimerHandle) {
    clearTimeout(cleanupTimerHandle);
    cleanupTimerHandle = null;
  }
  cleanupScheduled = false;
}
