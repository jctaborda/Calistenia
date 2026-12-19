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
  deleteExercise,
  exercisesLoad,
  getExerciseById,
  storeWorkout,
  loadWorkouts,
  deleteWorkout,
} from './database.js';
import { generateNextId } from '../utils/array.js';
import { loadAllExercises, initializeDataCache, refreshCachedExercises } from './data-cache.js';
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
    // Import validation service for sanitization
    const validationService = await import('./validation.js');

    // Sanitize all user-generated content before saving to prevent XSS
    const sanitizedExercises = Array.isArray(exercises)
      ? exercises.map((exercise) => validationService.ValidationService.sanitizeExercise(exercise))
      : exercises;

    if (!Array.isArray(sanitizedExercises)) {
      await putExercise(sanitizedExercises);
      refreshCachedExercises([sanitizedExercises]);
      return { success: true, message: 'Saved to IndexedDB' };
    }

    // Persist only changed records (put) and deleted records (delete) instead
    // of clearing and rewriting the entire store on every edit.
    const existing = await exercisesLoad();
    const existingById = new Map(existing.map((ex) => [String(ex.id), ex]));
    const nextIds = new Set(sanitizedExercises.map((ex) => String(ex.id)));

    const toPut = sanitizedExercises.filter((ex) => {
      const previous = existingById.get(String(ex.id));
      return !previous || JSON.stringify(previous) !== JSON.stringify(ex);
    });
    const toDelete = existing.filter((ex) => !nextIds.has(String(ex.id))).map((ex) => ex.id);

    await Promise.all([
      ...toPut.map((ex) => putExercise(ex)),
      ...toDelete.map((id) => deleteExercise(id)),
    ]);

    // Keep shared data-cache snapshot in sync
    refreshCachedExercises(sanitizedExercises);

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
    const index = exercises.findIndex((e) => e.id === exercise.id);

    if (index === -1) {
      throw new Error('Exercise not found');
    }

    exercises[index] = exercise;
    await saveExercises(exercises);

    return { success: true, exercise };
  },

  async delete(id) {
    const exercises = await this.getAll();
    const filtered = exercises.filter((e) => e.id !== id);

    if (filtered.length === exercises.length) {
      throw new Error('Exercise not found');
    }

    await saveExercises(filtered);
    return { success: true, id };
  },
};

// Workout operations using IndexedDB
export const WorkoutStore = {
  async getAll(userId = null) {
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
