// JSON import operations
import { loadWorkouts, storeWorkouts, routinesLoad, storeRoutines, modulesLoad, storeModules, getDatabaseSize } from '../../database.js';
import { getState, updateState } from '../../state.js';
import { logger } from '../../../utils/logger.js';
import { normalizeId, sanitizeImportedStrings, normalizeModulesForTransfer, normalizeImportedSkillModules, migrateImportData } from '../utils.js';
import { validateImportData } from './validators.js';

/**
 * Import user data from JSON backup file
 * Returns object with import statistics and potential conflicts
 */
export async function importUserData(jsonData) {
  try {
    const rawImportData = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;

    // H-07 FIX: Apply version migration before validation
    const migratedData = migrateImportData(rawImportData);

    // Validate import data against schema
    const validation = validateImportData(migratedData);

    if (!validation.success) {
      const errorMsg = validation.errors.join('\n');
      logger.error('Import validation failed:', validation.errors);
      return {
        success: false,
        error: 'Invalid import file: ' + errorMsg,
        validationErrors: validation.errors,
        stats: null,
      };
    }

    const importData = sanitizeImportedStrings(migratedData);

    const stats = {
      workouts: { imported: 0, skipped: 0 },
      routines: { imported: 0, skipped: 0 },
      skillModules: { imported: 0, skipped: 0 },
      customExercises: { imported: 0, skipped: 0 },
      errors: [],
    };

    // Import workouts (avoid duplicate IDs, normalized string comparison),
    // and mirror them into state.history so the current app UI sees them.
    const existingWorkouts = (await loadWorkouts()) || [];
    const existingWorkoutIds = new Set(existingWorkouts.map((w) => normalizeId(w.id)));

    const workoutsToImport = [];
    for (const workout of importData.workouts) {
      const key = normalizeId(workout.id);
      if (existingWorkoutIds.has(key)) {
        stats.workouts.skipped++;
      } else {
        existingWorkoutIds.add(key);
        workoutsToImport.push(workout);
      }
    }

    if (workoutsToImport.length > 0) {
      try {
        await storeWorkouts(workoutsToImport);
        stats.workouts.imported = workoutsToImport.length;
      } catch (error) {
        const errorMsg = `Failed to import ${workoutsToImport.length} workouts: ${error.message}`;
        stats.errors.push(errorMsg);
        logger.error(errorMsg, error);
      }
    }

    // Merge imported workouts into in-memory/localStorage history as well.
    try {
      const state = getState() || {};
      const stateHistory = Array.isArray(state.history) ? state.history : [];
      const historyIds = new Set(
        stateHistory.filter((w) => w && w.id !== undefined).map((w) => normalizeId(w.id)),
      );
      const historyToAdd = [];
      for (const workout of importData.workouts) {
        const key = normalizeId(workout.id);
        if (historyIds.has(key)) {
          // Already represented by ID; still skip to avoid duplicates.
          continue;
        }
        historyIds.add(key);
        historyToAdd.push(workout);
      }
      if (historyToAdd.length > 0) {
        updateState({ history: [...stateHistory, ...historyToAdd] });
      }
    } catch (error) {
      logger.warn('Failed to sync imported workouts into state history:', error);
    }

    // Import routines
    if (importData.routines && Array.isArray(importData.routines)) {
      const existingRoutines = (await routinesLoad()) || [];
      const existingRoutinesIds = new Set(existingRoutines.map((p) => normalizeId(p.id)));

      const routinesToImport = [];
      for (const routine of importData.routines) {
        const key = normalizeId(routine.id);
        if (existingRoutinesIds.has(key)) {
          stats.routines.skipped++; // FIX: Only increment once per duplicate
        } else {
          existingRoutinesIds.add(key);
          routinesToImport.push(routine);
        }
      }

      if (routinesToImport.length > 0) {
        try {
          await storeRoutines([...existingRoutines, ...routinesToImport]);
          stats.routines.imported = routinesToImport.length;
        } catch (error) {
          const errorMsg = `Failed to import routines: ${error.message}`;
          stats.errors.push(errorMsg);
          logger.error(errorMsg, error);
        }
      }
    }

    // Import skill modules (legacy array or bilingual { en, es } object)
    if (importData.skillModules !== undefined) {
      const importedModules = normalizeImportedSkillModules(importData.skillModules);

      if (importedModules.en.length > 0 || importedModules.es.length > 0) {
        try {
          const existingModulesData = await modulesLoad();
          const existingModules = normalizeModulesForTransfer(existingModulesData);

          const mergeLocale = (existing, incoming) => {
            const existingIds = new Set(existing.map((module) => normalizeId(module.id)));
            const merged = [...existing];
            let imported = 0;

            incoming.forEach((module) => {
              if (existingIds.has(normalizeId(module.id))) {
                stats.skillModules.skipped++;
                return;
              }
              existingIds.add(normalizeId(module.id));
              merged.push(module);
              imported++;
            });

            return { merged, imported };
          };

          const enResult = mergeLocale(existingModules.en, importedModules.en);
          const esResult = mergeLocale(existingModules.es, importedModules.es);

          if (enResult.imported > 0 || esResult.imported > 0) {
            await storeModules({
              en: { modules: enResult.merged },
              es: { modules: esResult.merged },
            });
            stats.skillModules.imported = enResult.imported + esResult.imported;
          }
        } catch (error) {
          const errorMsg = `Failed to import modules: ${error.message}`;
          stats.errors.push(errorMsg);
          logger.error(errorMsg, error);
        }
      }
    }

    // Import custom exercises (optional in legacy exports)
    if (Array.isArray(importData.customExercises) && importData.customExercises.length > 0) {
      try {
        const db = await import('../../database.js');
        if (typeof db.exercisesLoad === 'function' && typeof db.storeExercises === 'function') {
          const existingExercises = (await db.exercisesLoad()) || [];
          const existingIds = new Set(existingExercises.map((ex) => normalizeId(ex.id)));
          const toAdd = [];
          for (const exercise of importData.customExercises) {
            const key = normalizeId(exercise.id);
            if (existingIds.has(key)) {
              stats.customExercises.skipped++;
            } else {
              existingIds.add(key);
              toAdd.push({ ...exercise, isCustom: true });
            }
          }
          if (toAdd.length > 0) {
            await db.storeExercises([...existingExercises, ...toAdd]);
            stats.customExercises.imported = toAdd.length;
            // C11 FIX: Refresh state exercises after import
            const refreshedExercises = await db.exercisesLoad();
            const state = getState() || {};
            updateState({ exercises: refreshedExercises });
          }
        }
      } catch (error) {
        stats.errors.push(`Failed to import custom exercises: ${error.message}`);
        logger.error(error);
      }
    }

    // Import profile and settings (merged over existing defaults)
    try {
      const state = getState() || {};
      const stateUpdates = {};
      if (importData.user && typeof importData.user === 'object') {
        stateUpdates.user = { ...(state.user || {}), ...importData.user };
      }
      if (importData.settings && typeof importData.settings === 'object') {
        stateUpdates.settings = { ...(state.settings || {}), ...importData.settings };
      }
      if (Object.keys(stateUpdates).length > 0) {
        updateState(stateUpdates);
      }
    } catch (error) {
      logger.warn('Failed to import user/settings:', error);
    }

    // Import scheduled workouts merged by normalized id
    if (Array.isArray(importData.scheduledWorkouts) && importData.scheduledWorkouts.length > 0) {
      try {
        const raw = localStorage.getItem('scheduledWorkouts');
        const existingSchedules = raw ? JSON.parse(raw) || [] : [];
        const ids = new Set(existingSchedules.map((s) => normalizeId(s.id)));
        const mergedSchedules = [...existingSchedules];
        importData.scheduledWorkouts.forEach((schedule) => {
          if (!schedule || schedule.id === undefined) return;
          const key = normalizeId(schedule.id);
          if (ids.has(key)) return;
          ids.add(key);
          mergedSchedules.push(schedule);
        });
        localStorage.setItem('scheduledWorkouts', JSON.stringify(mergedSchedules));
      } catch (error) {
        stats.errors.push(`Failed to import schedules: ${error.message}`);
      }
    }

    // Check for data size warning (use count, not size which is undefined)
    const dbSize = await getDatabaseSize();
    if (dbSize.stores?.workouts?.count > 1000) {
      stats.warning = 'Large database: Consider clearing old workouts';
    }

    // M10 FIX: Return partial success if there were errors during import
    const hasErrors = stats.errors.length > 0;
    return {
      success: !hasErrors,
      partial: hasErrors,
      stats: stats,
    };
  } catch (error) {
    logger.error('Error importing data:', error);

    // Check if it's a JSON parse error
    if (error instanceof SyntaxError) {
      return {
        success: false,
        error: 'Invalid JSON format: ' + error.message,
        validationErrors: [`JSON parse error: ${error.message}`],
        stats: null,
      };
    }

    return {
      success: false,
      error: error.message || 'Failed to import data',
      validationErrors: [],
      stats: null,
    };
  }
}