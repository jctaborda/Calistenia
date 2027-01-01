// JSON export operations
import { routinesLoad, modulesLoad } from '../../database.js';
import { getState } from '../../state.js';
import { logger } from '../../../utils/logger.js';
import { loadWorkouts } from '../../database/workouts-db.js';
import { EXPORT_VERSION } from '../config.js';
import { normalizeModulesForTransfer, normalizeId } from '../utils.js';

/**
 * Load the combined workout history: IndexedDB workouts plus any
 * localStorage-backed state.history entries not yet migrated to IDB.
 */
async function getCombinedWorkouts() {
  const idbWorkouts = (await loadWorkouts()) || [];
  const state = getState() || {};
  const stateHistory = Array.isArray(state.history) ? state.history : [];
  const seen = new Set();
  const combined = [];

  const pushWorkout = (workout, index) => {
    if (!workout || typeof workout !== 'object') return;
    const normalized = { ...workout };
    if (normalized.id === undefined || normalized.id === null || normalized.id === '') {
      const base = normalized.date ? String(normalized.date) : `workout-${index}`;
      normalized.id = `legacy-${base}-${index}`;
    }
    const key = normalizeId(normalized.id);
    if (seen.has(key)) return;
    seen.add(key);
    combined.push(normalized);
  };

  idbWorkouts.forEach((workout, index) => pushWorkout(workout, index));
  stateHistory.forEach((workout, index) => pushWorkout(workout, idbWorkouts.length + index));

  return combined;
}

async function loadCustomExercises() {
  try {
    const db = await import('../../database.js');
    if (typeof db.exercisesLoad !== 'function') return [];
    const exercises = (await db.exercisesLoad()) || [];
    return exercises.filter((ex) => ex && ex.isCustom === true);
  } catch {
    return [];
  }
}

/**
 * Export all user data to JSON format
 * Includes: workouts/history, routines, skill modules, profile, settings,
 * schedules, custom exercises, and user preferences.
 */
export async function exportUserData() {
  try {
    const [workouts, routines, modules, customExercises] = await Promise.all([
      getCombinedWorkouts(),
      routinesLoad(),
      modulesLoad(),
      loadCustomExercises(),
    ]);

    const normalizedModules = normalizeModulesForTransfer(modules);
    const state = getState() || {};

    let scheduledWorkouts = [];
    try {
      const raw = localStorage.getItem('scheduledWorkouts');
      if (raw) scheduledWorkouts = JSON.parse(raw) || [];
    } catch {
      scheduledWorkouts = [];
    }

    const exportData = {
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: 'Calisthenics Mastery v1.0',
      workouts: workouts,
      routines: routines,
      skillModules: {
        en: normalizedModules.en,
        es: normalizedModules.es,
      },
      user: state.user || {},
      settings: state.settings || {},
      scheduledWorkouts: Array.isArray(scheduledWorkouts) ? scheduledWorkouts : [],
      customExercises: customExercises,
      // Include body metrics and other user-owned data
      bodyMetrics: state.user?.bodyMetrics || [],
      favoriteExerciseIds: state.user?.favoriteExerciseIds || [],
      unlockedAchievements: state.user?.unlockedAchievements || [],
    };

    return JSON.stringify(exportData, null, 2);
  } catch (error) {
    logger.error('Error exporting data:', error);
    throw new Error('Failed to export data');
  }
}

/**
 * Get export metadata without downloading
 */
export async function getExportMetadata() {
  try {
    // Load data directly instead of calling exportUserData to avoid double serialization
    const [workouts, routines, modules] = await Promise.all([
      getCombinedWorkouts(),
      routinesLoad(),
      modulesLoad(),
    ]);

    const normalizedModules = normalizeModulesForTransfer(modules);

    return {
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      workoutCount: workouts.length,
      routineCount: routines.length,
      moduleCount: normalizedModules.en.length + normalizedModules.es.length,
      fileSize: 0, // Will be calculated when actually downloading
    };
  } catch (error) {
    logger.error('Error getting export metadata:', error);
    throw new Error('Failed to get export information');
  }
}
