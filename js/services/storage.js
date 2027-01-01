// PWA Offline Storage - Uses IndexedDB for large data (exercises, workouts)
// localStorage only stores small state values to avoid quota limits
// Loads locale-specific data files for reference data
//
// Return shape contract:
// - Loaders resolve to arrays/values (empty array / null when absent).
// - Mutations resolve to `{ success: true, ... }` and reject on failure
//   (e.g. ExerciseStore.update/delete throw when the exercise does not exist).
// - Writes to exercises update the shared data-cache snapshot so storage.js
//   and data-cache.js never diverge.

import {
  putExercise,
  exercisesLoad,
  getExerciseById,
  storeWorkout,
  loadWorkouts,
  deleteWorkout,
  attachTransactionError,
} from './database.js';
import { generateNextId } from '../utils/id-utils.js';
import {
  loadAllExercises,
  initializeDataCache,
  refreshCachedExercises,
  upsertCachedExercise,
} from './data-cache.js';
import { logger } from '../utils/logger.js';

export async function loadExercises() {
  try {
    // Delegate to the shared data cache (IndexedDB first, network fallback).
    let exercises = await loadAllExercises();
    if (!Array.isArray(exercises) || exercises.length === 0) {
      await initializeDataCache();
      exercises = await loadAllExercises();
    }
    return Array.isArray(exercises) ? exercises : [];
  } catch (error) {
    logger.error('Error loading exercises:', error);
    return [];
  }
}

export async function saveExercises(exercises) {
  try {
    // Persist raw user data: views escape values when rendering, so encoding
    // here would corrupt data and double-escape it on every edit.
    if (!Array.isArray(exercises)) {
      await putExercise(exercises);
      // D-3 FIX: Upsert single exercise into cache instead of replacing entire list
      upsertCachedExercise(exercises);
      return { success: true, message: 'Saved to IndexedDB' };
    }

    // M3 FIX: Use single transaction for atomic batch operation
    // D-1 FIX: Load existing exercises BEFORE creating readwrite transaction to avoid TransactionInactiveError
    const existing = await exercisesLoad();
    const existingById = new Map(existing.map((ex) => [String(ex.id), ex]));
    const nextIds = new Set(exercises.map((ex) => String(ex.id)));

    const toPut = exercises.filter((ex) => {
      const previous = existingById.get(String(ex.id));
      return !previous || JSON.stringify(previous) !== JSON.stringify(ex);
    });
    const toDelete = existing.filter((ex) => !nextIds.has(String(ex.id))).map((ex) => ex.id);

    // D-1 FIX: Create transaction AFTER loading existing data, then issue all requests synchronously
    const database = await import('./database.js');
    const db = await database.openDatabase();
    const transaction = db.transaction([database.STORES.EXERCISES], 'readwrite');
    attachTransactionError(transaction);
    const store = transaction.objectStore(database.STORES.EXERCISES);

    // Issue all requests immediately within the active transaction
    const promises = [
      ...toPut.map((ex) => {
        return new Promise((resolve, reject) => {
          const request = store.put(ex);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
      }),
      ...toDelete.map((id) => {
        return new Promise((resolve, reject) => {
          const request = store.delete(id);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
      }),
    ];

    await Promise.all(promises);

    // Wait for transaction to complete (handlers already attached via attachTransactionError)
    await new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });

    // Keep shared data-cache snapshot in sync (only after successful commit)
    refreshCachedExercises(exercises);

    return { success: true, message: 'Saved to IndexedDB' };
  } catch (error) {
    logger.error('Error saving exercises:', error);
    throw error;
  }
}

// Exercise CRUD operations using IndexedDB
export const ExerciseStore = {
  async getAll() {
    return loadExercises();
  },

  async getById(id) {
    return getExerciseById(id);
  },

  async add(exercise) {
    const exercises = await this.getAll();

    // Generate new ID using utility function
    exercise.id = generateNextId(exercises);

    exercises.push(exercise);
    await saveExercises(exercises);

    return { success: true, exercise };
  },

  async update(exercise) {
    const exercises = await this.getAll();
    const index = exercises.findIndex((e) => String(e.id) === String(exercise.id));

    if (index === -1) {
      throw new Error('Exercise not found');
    }

    exercises[index] = exercise;
    await saveExercises(exercises);

    return { success: true, exercise };
  },

  async delete(id) {
    const exercises = await this.getAll();
    const filtered = exercises.filter((e) => String(e.id) !== String(id));

    if (filtered.length === exercises.length) {
      throw new Error('Exercise not found');
    }

    await saveExercises(filtered);
    return { success: true, id };
  },
};

// Workout operations using IndexedDB
export const WorkoutStore = {
  /**
   * Get all workouts for a user
   * M5 FIX: Document that userId parameter is accepted for API consistency but currently unused
   * @param {string|number} userId - Optional user ID (currently ignored, all workouts returned)
   * @returns {Promise<Array>} Array of workouts
   */
  async getAll(userId = null) {
    // userId parameter is accepted for API consistency but loadWorkouts() returns all workouts
    return loadWorkouts(userId);
  },

  async add(workout) {
    await storeWorkout(workout);
    return { success: true, id: workout.id, workout };
  },

  async update(workout) {
    await storeWorkout(workout);
    return { success: true, workout };
  },

  async delete(id) {
    await deleteWorkout(id);
    return { success: true, id };
  },
};
