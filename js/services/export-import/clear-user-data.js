// Clear user data operations
import {
  loadWorkouts,
  deleteWorkout,
  routinesLoad,
  storeRoutines,
  modulesLoad,
  storeModules,
} from '../database.js';
import { getState, updateState } from '../state.js';
import { logger } from '../../utils/logger.js';
import { normalizeModulesForTransfer } from './utils.js';

/**
 * Delete all user data (workouts, custom routines, modules, preferences)
 * Keeps app reference data intact but removes user-specific content
 */
export async function clearUserData() {
  try {
    // Delete all workouts from IndexedDB
    const workouts = (await loadWorkouts()) || [];
    for (const workout of workouts) {
      await deleteWorkout(workout.id);
    }

    // Remove only user-created routines/modules; always keep built-in
    // reference data (routines/modules whose ID/flag marks them as default).
    // C10 FIX: Use explicit isCustom flag instead of heuristic
    const routines = (await routinesLoad()) || [];
    const customRoutines = routines.filter((r) => r && r.isCustom === true);
    const remainingRoutines = routines.filter((r) => !customRoutines.includes(r));

    const modules = normalizeModulesForTransfer(await modulesLoad());
    const isCustomModule = (m) =>
      m &&
      (m.isCustom === true || (typeof m.id === 'string' && String(m.id).startsWith('module-')));
    const remainingEn = modules.en.filter((m) => !isCustomModule(m));
    const remainingEs = modules.es.filter((m) => !isCustomModule(m));
    const removedModuleCount =
      modules.en.length - remainingEn.length + (modules.es.length - remainingEs.length);

    if (customRoutines.length > 0) {
      await storeRoutines(remainingRoutines);
    }
    if (removedModuleCount > 0) {
      await storeModules({
        en: { modules: remainingEn },
        es: { modules: remainingEs },
      });
    }

    // Remove custom exercises marked as user-created.
    let removedExerciseCount = 0;
    try {
      const db = await import('../database.js');
      if (typeof db.exercisesLoad === 'function') {
        const allExercises = (await db.exercisesLoad()) || [];
        const customExercises = allExercises.filter((ex) => ex && ex.isCustom === true);
        if (customExercises.length > 0) {
          const remainingExercises = allExercises.filter((ex) => !ex.isCustom);
          if (typeof db.storeExercises === 'function') {
            await db.storeExercises(remainingExercises);
          }
          removedExerciseCount = customExercises.length;
        }
      }
    } catch (error) {
      logger.warn('Failed to clear custom exercises:', error);
    }

    // C-02 FIX: Clear additional user stores for privacy compliance
    // H-07 FIX: Clear ALL user-owned stores including shared_comments, shared_workouts, deleted_items
    try {
      const db = await import('../database.js');
      if (db.STORES && db.openDatabase) {
        const database = await db.openDatabase();
        if (database && database.objectStoreNames) {
          // Clear shared_comments store
          if (database.objectStoreNames.contains(db.STORES.SHARED_COMMENTS)) {
            await new Promise((resolve, reject) => {
              const tx = database.transaction([db.STORES.SHARED_COMMENTS], 'readwrite');
              tx.objectStore(db.STORES.SHARED_COMMENTS).clear();
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
              tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
            });
          }

          // Clear shared_workouts store
          if (database.objectStoreNames.contains(db.STORES.SHARED_WORKOUTS)) {
            await new Promise((resolve, reject) => {
              const tx = database.transaction([db.STORES.SHARED_WORKOUTS], 'readwrite');
              tx.objectStore(db.STORES.SHARED_WORKOUTS).clear();
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
              tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
            });
          }

          // Clear deleted_items store (undo history)
          if (database.objectStoreNames.contains(db.STORES.DELETED_ITEMS)) {
            await new Promise((resolve, reject) => {
              const tx = database.transaction([db.STORES.DELETED_ITEMS], 'readwrite');
              tx.objectStore(db.STORES.DELETED_ITEMS).clear();
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
              tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
            });
          }
        }
      }
    } catch (error) {
      logger.warn('Failed to clear additional user stores:', error);
    }

    // H-07 FIX: Clear custom theme/locale and notification state from localStorage
    const userStorageKeys = [
      'theme',
      'locale',
      'notifications',
      'voiceCues',
      'timerFeedback',
      'fontSize',
    ];
    userStorageKeys.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore storage restrictions
      }
    });

    // H-07 FIX: Apply theme reset immediately to DOM
    try {
      document.documentElement.setAttribute('data-theme', 'light');
    } catch (error) {
      logger.warn('Failed to reset theme:', error);
    }

    // Clear scheduled workouts stored in localStorage
    let scheduleCount = 0;
    try {
      const rawSchedules = localStorage.getItem('scheduledWorkouts');
      if (rawSchedules) {
        const parsed = JSON.parse(rawSchedules);
        if (Array.isArray(parsed)) scheduleCount = parsed.length;
      }
    } catch {
      scheduleCount = 0;
    }
    try {
      localStorage.removeItem('scheduledWorkouts');
    } catch {
      // ignore storage restrictions
    }

    // C-02 FIX: Cancel any scheduled notification reminders
    try {
      const { routineSchedulingService } = await import('../routine-scheduling-service.js');
      if (routineSchedulingService) {
        // Stop periodic reminder checks and clear all schedules
        if (typeof routineSchedulingService.stopReminderCheck === 'function') {
          routineSchedulingService.stopReminderCheck();
        }
        // Clear all scheduled workouts from memory and localStorage
        if (Array.isArray(routineSchedulingService.scheduledWorkouts)) {
          routineSchedulingService.scheduledWorkouts = [];
          if (typeof routineSchedulingService.saveScheduledWorkouts === 'function') {
            routineSchedulingService.saveScheduledWorkouts();
          }
        }
      }
    } catch (error) {
      logger.warn('Failed to cancel scheduled notifications:', error);
    }

    // C10 FIX: Update state for exercises after removing custom ones
    const state = getState() || {};
    let remainingExercises = [];
    try {
      const db = await import('../database.js');
      if (typeof db.exercisesLoad === 'function') {
        const allExercises = (await db.exercisesLoad()) || [];
        remainingExercises = allExercises.filter((ex) => !ex.isCustom);
      }
    } catch (error) {
      logger.warn('Failed to load exercises for state update:', error);
    }

    // Get modules for current locale
    const { getLocale } = await import('../../i18n.js');
    const currentLocale = getLocale();
    const modulesForLocale = currentLocale === 'es' ? remainingEs : remainingEn;

    // Keep the in-memory state in sync (reset user-owned data, preserve
    // onboarding completion so the user is not forced through onboarding).
    const defaultUser = {
      name: 'User',
      email: null,
      onboardingCompleted: state.user?.onboardingCompleted ?? false,
      autoAdvanceAfterRest: true,
      restTimerColorMode: 'both',
      bodyMetrics: [],
      favoriteExerciseIds: [],
      unlockedAchievements: [],
      lastDifficultyRating: null,
    };
    const defaultSettings = {
      units: 'metric',
      notifications: { enabled: true, workoutReminders: true, achievements: true },
      appearance: { theme: 'light', fontSize: 'medium' },
      voiceCues: { enabled: true },
      timerFeedback: { sound: true, vibration: true, enabled: true },
    };
    updateState({
      history: [],
      activeWorkout: null,
      user: defaultUser,
      settings: defaultSettings,
      routines: remainingRoutines,
      modules: modulesForLocale,
      exercises: remainingExercises,
    });

    return {
      success: true,
      deleted: {
        workouts: workouts.length,
        routines: customRoutines.length,
        modules: removedModuleCount,
        exercises: removedExerciseCount,
        schedules: scheduleCount,
      },
    };
  } catch (error) {
    logger.error('Error clearing user data:', error);
    throw new Error('Failed to clear user data');
  }
}
