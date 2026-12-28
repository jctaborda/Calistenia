// Export/Import Service - JSON backup and restore functionality
import {
  loadWorkouts,
  storeWorkouts,
  deleteWorkout,
  routinesLoad,
  storeRoutines,
  modulesLoad,
  storeModules,
  getDatabaseSize,
} from './database.js';
import { saveModules } from './modules-service.js';
import { getState, updateState } from './state.js';
import { logger } from '../utils/logger.js';

const EXPORT_VERSION = '1.0';

// H-07 FIX: Version migration system for backward/forward compatibility
const VERSION_MIGRATIONS = {
  '0.9': (data) => {
    // Migrate from 0.9 to 1.0: add missing fields
    data.version = '1.0';
    data.skillModules = data.skillModules || { en: [], es: [] };
    data.scheduledWorkouts = data.scheduledWorkouts || [];
    data.customExercises = data.customExercises || [];
    return data;
  },
  // Add more migrations as needed for future versions
};

/**
 * Migrate imported data from older/newer versions to current version
 * H-07 FIX: Provides compatibility path for version mismatches
 */
function migrateImportData(data) {
  const version = data.version || '0.1';

  if (version === EXPORT_VERSION) {
    return data; // Already current version
  }

  if (VERSION_MIGRATIONS[version]) {
    return VERSION_MIGRATIONS[version](data);
  }

  // No migration path available
  return data;
}

// Reject import files above this size to avoid blocking the main thread with a huge JSON.parse
const MAX_IMPORT_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

/**
 * JSON Schema definition for data export/import validation
 */
const MODULE_ITEM_SCHEMA = {
  type: 'object',
  fieldSchema: {
    id: { type: 'string|number', required: true },
    name: { type: 'string', required: true, maxLength: 200 },
    description: { type: 'string', required: false, maxLength: 1000 },
    difficulty: { type: 'string', required: false, maxLength: 50 },
    category: { type: 'string', required: false, maxLength: 100 },
    exercises: { type: 'array', required: false, maxItems: 200 },
  },
};

const DATA_SCHEMA = {
  type: 'object',
  required: true,
  fieldSchema: {
    version: {
      type: 'string',
      required: true,
      allowedValues: ['1.0'],
    },
    exportedAt: {
      type: 'string',
      required: true,
      format: 'iso-date',
    },
    appVersion: {
      type: 'string',
      required: false,
    },
    workouts: {
      type: 'array',
      required: true,
      maxItems: 10000, // Limit to 10k workouts
      itemSchema: {
        type: 'object',
        fieldSchema: {
          id: { type: 'string|number', required: true },
          routine: { type: 'object', required: true },
          date: { type: 'string', required: true, format: 'iso-date' },
          exercises: {
            type: 'array',
            required: true,
            maxItems: 100, // Limit exercises per workout
            itemSchema: {
              type: 'object',
              fieldSchema: {
                exerciseId: { type: 'string|number', required: true },
                exerciseName: { type: 'string', required: false, maxLength: 200 },
                targetSets: { type: 'number', required: false, min: 0 },
                targetReps: { type: 'number', required: false, min: 0 },
                actualReps: {
                  type: 'array',
                  required: false,
                  maxItems: 100,
                  itemSchema: { type: 'number', required: true, min: 0 },
                },
                actualRepsWithWeight: { type: 'array', required: false },
              },
            },
          },
          setHistory: { type: 'array', required: false },
        },
      },
    },
    routines: {
      type: 'array',
      required: false,
      maxItems: 1000, // Limit to 1k routines
      itemSchema: {
        type: 'object',
        fieldSchema: {
          id: { type: 'string|number', required: true },
          name: { type: 'string', required: true, maxLength: 200 },
          description: { type: 'string', required: false, maxLength: 2000 },
          exercises: {
            type: 'array',
            required: true,
            maxItems: 200,
            itemSchema: {
              type: 'object',
              fieldSchema: {
                exerciseId: { type: 'string|number', required: true },
                sets: { type: 'number', required: false, min: 0 },
                reps: { type: 'number', required: false, min: 0 },
                restTime: { type: 'number', required: false, min: 0 },
              },
            },
          },
          warmup: { type: 'array', required: false },
          cooldown: { type: 'array', required: false },
        },
      },
    },
    skillModules: {
      type: 'array|object',
      required: false,
      maxItems: 1000,
      itemSchema: MODULE_ITEM_SCHEMA,
    },
    user: { type: 'object', required: false },
    settings: { type: 'object', required: false },
    scheduledWorkouts: { type: 'array', required: false },
    customExercises: {
      type: 'array',
      required: false,
      maxItems: 1000,
      itemSchema: {
        type: 'object',
        fieldSchema: {
          id: { type: 'string|number', required: true },
          name: { type: 'string', required: true, maxLength: 200 },
        },
      },
    },
  },
};

/**
 * Validate data against JSON schema
 * @param {object} data - Data to validate
 * @param {object} schema - Schema definition
 * @param {string} path - Current path in data structure (for error messages)
 * @returns {object} Validation result with success flag and errors array
 */
function validateSchema(data, schema, path = 'root') {
  const errors = [];

  // Check required fields
  if (schema.required) {
    if (data === undefined || data === null) {
      errors.push(`${path}: Required field is missing`);
      return { success: false, errors };
    }
  }

  // Optional field is absent: nothing else to validate.
  if (data === undefined || data === null) {
    return { success: errors.length === 0, errors };
  }

  // Type checking
  if (schema.type) {
    const actualType = Array.isArray(data) ? 'array' : typeof data;

    if (schema.type.includes('|')) {
      // Multiple allowed types (e.g., 'string|number')
      const allowedTypes = schema.type.split('|');
      if (!allowedTypes.includes(actualType)) {
        errors.push(`${path}: Expected ${schema.type}, got ${actualType}`);
        return { success: false, errors };
      }
    } else {
      if (schema.type !== actualType) {
        errors.push(`${path}: Expected ${schema.type}, got ${actualType}`);
        return { success: false, errors };
      }
    }
  }

  // Format validation (e.g., ISO date)
  if (schema.format === 'iso-date') {
    const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
    if (!dateRegex.test(data)) {
      errors.push(`${path}: Invalid ISO date format`);
      return { success: false, errors };
    }
  }

  // Allowed values check
  if (schema.allowedValues && !schema.allowedValues.includes(data)) {
    errors.push(
      `${path}: Value '${data}' not in allowed list: [${schema.allowedValues.join(', ')}]`,
    );
    return { success: false, errors };
  }

  // Min value check for numbers
  if (schema.type === 'number' && schema.min !== undefined && data < schema.min) {
    errors.push(`${path}: Value ${data} is less than minimum ${schema.min}`);
    return { success: false, errors };
  }

  // Max length check for strings
  if (schema.type === 'string' && schema.maxLength !== undefined && data.length > schema.maxLength) {
    errors.push(`${path}: String length ${data.length} exceeds maximum ${schema.maxLength}`);
    return { success: false, errors };
  }

  // Array item validation (supports union types such as 'array|object')
  const allowedTypes = schema.type ? schema.type.split('|') : [];
  if (
    schema.itemSchema &&
    Array.isArray(data) &&
    (schema.type === 'array' || allowedTypes.includes('array'))
  ) {
    // Check array size limits
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push(`${path}: Array length ${data.length} exceeds maximum ${schema.maxItems}`);
      return { success: false, errors };
    }

    data.forEach((item, index) => {
      const itemPath = `${path}[${index}]`;
      const itemValidation = validateSchema(item, schema.itemSchema, itemPath);
      if (!itemValidation.success) {
        errors.push(...itemValidation.errors);
      }
    });
  }

  // Object field validation (supports union types such as 'array|object')
  if (
    schema.fieldSchema &&
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    (schema.type === 'object' || allowedTypes.includes('object') || !schema.type)
  ) {
    for (const [field, fieldSchema] of Object.entries(schema.fieldSchema)) {
      const fieldPath = `${path}.${field}`;
      const fieldValue = data[field];
      const fieldValidation = validateSchema(fieldValue, fieldSchema, fieldPath);
      if (!fieldValidation.success) {
        errors.push(...fieldValidation.errors);
      }
    }
  }

  return { success: errors.length === 0, errors };
}

/**
 * Validate import data against the schema
 * @param {object} importData - Data to validate
 * @returns {object} Validation result with success flag and detailed errors
 */
function validateImportData(importData) {
  const validation = validateSchema(importData, DATA_SCHEMA);

  // Additional custom validations
  if (validation.success) {
    // Check version compatibility
    if (importData.version !== EXPORT_VERSION) {
      validation.errors.push(
        `Version mismatch: File version '${importData.version}' not compatible with app version '${EXPORT_VERSION}'`,
      );
      validation.success = false;
    }

    // Validate workouts array is not empty if required
    if (importData.workouts && !Array.isArray(importData.workouts)) {
      validation.errors.push('workouts must be an array');
      validation.success = false;
    }

    // Validate routines array if present
    if (importData.routines !== undefined && !Array.isArray(importData.routines)) {
      validation.errors.push('routines must be an array');
      validation.success = false;
    }

    // Validate skillModules if present: legacy exports use an array (EN
    // only), while bilingual exports use { en: [...], es: [...] }.
    if (importData.skillModules !== undefined) {
      const skillModules = importData.skillModules;
      const isLegacyArray = Array.isArray(skillModules);
      const isBilingualObject =
        skillModules !== null &&
        typeof skillModules === 'object' &&
        !Array.isArray(skillModules) &&
        (skillModules.en === undefined || Array.isArray(skillModules.en)) &&
        (skillModules.es === undefined || Array.isArray(skillModules.es));

      if (!isLegacyArray && !isBilingualObject) {
        validation.errors.push('skillModules must be an array or an object with en/es arrays');
        validation.success = false;
      } else if (isBilingualObject) {
        // Validate modules inside each locale array.
        ['en', 'es'].forEach((locale) => {
          const modules = skillModules[locale];
          if (!Array.isArray(modules)) return;
          modules.forEach((mod, index) => {
            const result = validateSchema(mod, MODULE_ITEM_SCHEMA, `root.skillModules.${locale}[${index}]`);
            if (!result.success) validation.errors.push(...result.errors);
          });
        });
        if (validation.errors.length > 0) validation.success = false;
      }
    }

    // Validate optional zones if present
    if (importData.scheduledWorkouts !== undefined && !Array.isArray(importData.scheduledWorkouts)) {
      validation.errors.push('scheduledWorkouts must be an array');
      validation.success = false;
    }
  }

  return validation;
}

/**
 * Normalize a modulesLoad() result (new { en, es } or legacy asymmetric
 * shapes) into plain EN/ES arrays.
 */
function normalizeModulesForTransfer(modules) {
  if (!modules) return { en: [], es: [] };
  if (Array.isArray(modules)) return { en: [...modules], es: [] };

  const en = Array.isArray(modules.en)
    ? modules.en
    : Array.isArray(modules.modules)
      ? modules.modules
      : [];
  const es = Array.isArray(modules.es)
    ? modules.es
    : Array.isArray(modules.es?.modules)
      ? modules.es.modules
      : [];

  return { en: [...en], es: [...es] };
}

/**
 * Normalize imported skillModules (legacy array or bilingual object).
 */
function normalizeImportedSkillModules(skillModules) {
  if (Array.isArray(skillModules)) {
    return { en: skillModules, es: [] };
  }
  if (skillModules && typeof skillModules === 'object') {
    return {
      en: Array.isArray(skillModules.en) ? skillModules.en : [],
      es: Array.isArray(skillModules.es) ? skillModules.es : [],
    };
  }
  return { en: [], es: [] };
}

/**
 * Normalize IDs to strings for stable cross-store comparisons.
 */
function normalizeId(id) {
  return String(id);
}

/**
 * Recursively strip control characters from imported strings to prevent
 * injection attacks. Preserve quotes, apostrophes, and angle brackets since
 * HTML escaping should happen at render time, not at data import.
 * H-07 FIX: Sanitization without corrupting legitimate text
 */
function sanitizeImportedStrings(value) {
  if (typeof value === 'string') {
    // Strip only control characters (0x00-0x1F, 0x7F) - preserve quotes/brackets
    return value.replace(/[\x00-\x1F\x7F]/g, '');
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeImportedStrings(item));
  }
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = sanitizeImportedStrings(item);
    }
    return result;
  }
  return value;
}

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
    const db = await import('./database.js');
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
        const db = await import('./database.js');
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

/**
 * Create and download export file
 */
export async function downloadExport(filename = 'calisthenics-backup.json') {
  try {
    const jsonData = await exportUserData();

    // Create blob and download link
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // M-16: Clean up asynchronously with longer delay for slow mobile browsers
    // Some mobile browsers need more time to complete the download
    setTimeout(() => URL.revokeObjectURL(url), 10000); // Increased from 1s to 10s

    return { success: true };
  } catch (error) {
    logger.error('Error downloading export:', error);
    throw new Error('Failed to download backup file');
  }
}

/**
 * Read and parse uploaded file
 */
export async function readImportFile(file) {
  return new Promise((resolve, reject) => {
    if (file && file.size > MAX_IMPORT_FILE_SIZE) {
      reject(new Error('File is too large to import'));
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const jsonData = JSON.parse(event.target.result);
        resolve(jsonData);
      } catch (error) {
        reject(new Error('Invalid JSON file'));
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

/**
 * Import from uploaded file
 */
export async function importFromFile(file) {
  try {
    const jsonData = await readImportFile(file);
    return await importUserData(jsonData);
  } catch (error) {
    logger.error('Error reading import file:', error);
    throw new Error('Failed to read backup file');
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
      routineCount: routines.length, // Fixed: was programCount, view expects routineCount
      moduleCount: normalizedModules.en.length + normalizedModules.es.length,
      fileSize: 0, // Will be calculated when actually downloading
    };
  } catch (error) {
    logger.error('Error getting export metadata:', error);
    throw new Error('Failed to get export information');
  }
}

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
      m && (m.isCustom === true || (typeof m.id === 'string' && String(m.id).startsWith('module-')));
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
      const db = await import('./database.js');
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
      const db = await import('./database.js');
      if (db.STORES && db.openDatabase) {
        const database = await db.openDatabase();
        if (database && database.objectStoreNames) {
          // Clear shared_comments store
          if (database.objectStoreNames.contains(db.STORES.SHARED_COMMENTS)) {
            const tx = database.transaction([db.STORES.SHARED_COMMENTS], 'readwrite');
            tx.objectStore(db.STORES.SHARED_COMMENTS).clear();
          }

          // Clear shared_workouts store
          if (database.objectStoreNames.contains(db.STORES.SHARED_WORKOUTS)) {
            const tx = database.transaction([db.STORES.SHARED_WORKOUTS], 'readwrite');
            tx.objectStore(db.STORES.SHARED_WORKOUTS).clear();
          }

          // Clear deleted_items store (undo history)
          if (database.objectStoreNames.contains(db.STORES.DELETED_ITEMS)) {
            const tx = database.transaction([db.STORES.DELETED_ITEMS], 'readwrite');
            tx.objectStore(db.STORES.DELETED_ITEMS).clear();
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
    const rawSchedules = localStorage.getItem('scheduledWorkouts');
    let scheduleCount = 0;
    try {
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
      const { routineSchedulingService } = await import('../services/routine-scheduling-service.js');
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
      const db = await import('./database.js');
      if (typeof db.exercisesLoad === 'function') {
        const allExercises = (await db.exercisesLoad()) || [];
        remainingExercises = allExercises.filter((ex) => !ex.isCustom);
      }
    } catch (error) {
      logger.warn('Failed to load exercises for state update:', error);
    }

    // Get modules for current locale
    const { getLocale } = await import('../i18n.js');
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
