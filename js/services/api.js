// PWA Offline Data Loading with i18n support - loads locale-specific data files
// No server endpoints needed - works offline as a progressive web app
// Uses data.json for English, data-es.json for Spanish
import {
  loadAllExercises,
  loadAllCategories,
  loadAllEquipment,
  loadAllMuscles,
  loadAllDifficulties,
  loadAllRoutines,
} from './data-cache.js';
import { deleteRoutine as dbDeleteRoutine } from './database.js';
import { handleError } from './error-handler.js';
import { logger } from '../utils/logger.js';

export async function fetchExercises() {
  try {
    // Use data-cache.js which loads from IndexedDB or data.json
    return await loadAllExercises();
  } catch (error) {
    handleError(error, 'error.load_exercises_failed', 'fetchExercises');
    throw error;
  }
}

export async function fetchRoutines() {
  try {
    // Use data-cache.js which loads from IndexedDB or data.json
    return await loadAllRoutines();
  } catch (error) {
    handleError(error, 'error.load_routines_failed', 'fetchRoutines');
    throw error;
  }
}

export async function fetchMuscles() {
  try {
    // Use data-cache.js which loads from IndexedDB or data.json
    return await loadAllMuscles();
  } catch (error) {
    handleError(error, 'error.load_muscles_failed', 'fetchMuscles');
    throw error;
  }
}

export async function fetchCategories() {
  try {
    // Use data-cache.js which loads from IndexedDB or data.json
    return await loadAllCategories();
  } catch (error) {
    handleError(error, 'error.load_categories_failed', 'fetchCategories');
    throw error;
  }
}

export async function fetchEquipment() {
  try {
    // Use data-cache.js which loads from IndexedDB or data.json
    return await loadAllEquipment();
  } catch (error) {
    handleError(error, 'error.load_equipment_failed', 'fetchEquipment');
    throw error;
  }
}

export async function fetchDifficulties() {
  try {
    // Use data-cache.js which loads from IndexedDB or data.json
    return await loadAllDifficulties();
  } catch (error) {
    handleError(error, 'error.load_difficulties_failed', 'fetchDifficulties');
    throw error;
  }
}

// Skill Modules API
export async function fetchSkillModules() {
  try {
    const modulesService = await import('./modules-service.js');
    return modulesService.loadModules();
  } catch (error) {
    handleError(error, 'error.load_modules_failed', 'fetchSkillModules');
    throw error;
  }
}

export async function saveSkillModules(modules) {
  try {
    const modulesService = await import('./modules-service.js');
    return modulesService.saveModules(modules);
  } catch (error) {
    handleError(error, 'error.save_failed', 'saveSkillModules');
    throw error;
  }
}

// NOTE: addSkillModule, updateSkillModule removed as unused exports (M-04 cleanup)
// Use modules-service.js directly if needed

/**
 * Delete a skill module
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export async function deleteSkillModule(id) {
  try {
    const modulesService = await import('./modules-service.js');
    return modulesService.deleteModule(id);
  } catch (error) {
    handleError(error, 'error.delete_failed', 'deleteSkillModule');
    throw error;
  }
}

// AI Config API
export async function fetchAIConfigs() {
  try {
    const aiConfigService = await import('./ai-config-service.js');
    return aiConfigService.loadAIConfigs();
  } catch (error) {
    logger.error('Error fetching AI configs:', error);
    return [];
  }
}

// Re-export ModuleStore for convenience
export { ModuleStore } from './modules-service.js';

// Routine CRUD operations
// NOTE: updateRoutineInDatabase removed as unused export (M-04 cleanup)
// Use database.updateRoutines() directly if needed

export async function deleteRoutineFromDatabase(routineId) {
  try {
    return await dbDeleteRoutine(routineId);
  } catch (error) {
    handleError(error, 'error.delete_failed', 'deleteRoutineFromDatabase');
    throw error;
  }
}
