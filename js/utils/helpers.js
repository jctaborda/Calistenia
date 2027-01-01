// js/utils/helpers.js - Shared utility functions to eliminate duplicate code patterns

/**
 * Debounce a function - delays execution until after `wait` milliseconds
 * have elapsed since the last time the function was invoked.
 * @param {Function} func - Function to debounce
 * @param {number} wait - Milliseconds to wait
 * @param {boolean} immediate - Execute on leading edge instead of trailing
 * @returns {Function} Debounced function
 */
export function debounce(func, wait, immediate = false) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      timeout = null;
      if (!immediate) func(...args);
    };
    const callNow = immediate && !timeout;
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func(...args);
  };
}

/**
 * Throttle a function - ensures the function is called at most once per `wait` milliseconds
 * @param {Function} func - Function to throttle
 * @param {number} wait - Milliseconds to throttle
 * @returns {Function} Throttled function
 */
export function throttle(func, wait) {
  let inThrottle;
  return function executedFunction(...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), wait);
    }
  };
}

/**
 * Get CSS class name for difficulty level
 * @param {string|number|Array} difficulty - Difficulty value (string, numeric ID, or array)
 * @returns {string} Difficulty class for CSS styling
 */
export function getDifficultyColor(difficulty) {
  const difficultyMap = {
    1: 'beginner',
    2: 'intermediate',
    3: 'advanced',
    beginner: 'beginner',
    intermediate: 'intermediate',
    advanced: 'advanced',
  };

  let value = difficulty;
  if (Array.isArray(value) && value.length > 0) {
    value = value[0];
  }
  if (typeof value === 'string') {
    value = value.toLowerCase();
  }

  return difficultyMap[value] || '';
}

/**
 * Get difficulty class for an exercise based on its ID
 * @param {number|string} exerciseId - Exercise ID
 * @param {Array} exercises - Array of exercise objects
 * @returns {string} Difficulty class for CSS styling
 */
export function getDifficultyClass(exerciseId, exercises) {
  if (!exerciseId || !exercises || !Array.isArray(exercises)) {
    return '';
  }

  const exercise = exercises.find((e) => String(e.id) === String(exerciseId));
  if (!exercise || !exercise.difficulty) {
    return '';
  }

  return getDifficultyColor(exercise.difficulty);
}

/**
 * Determine if a single exercise entry inside a workout log has at least
 * one completed repetition. Supports both the legacy `progress` map shape
 * and the current workout-log shape (`exercises[].actualReps` /
 * `actualRepsWithWeight`).
 * NOTE: Not exported - internal helper for isExerciseCompleted()
 * @param {Object} workout
 * @param {number|string} exerciseId
 * @returns {boolean}
 */
function isExerciseCompletedInWorkout(workout, exerciseId) {
  if (!workout || typeof workout !== 'object') return false;
  const normalizedId = String(exerciseId);

  // Legacy logs (and some in-flight workout objects) store a progress map.
  if (workout.progress && typeof workout.progress === 'object') {
    if (Object.prototype.hasOwnProperty.call(workout.progress, normalizedId)) {
      return true;
    }
    if (Object.keys(workout.progress).some((id) => String(id) === normalizedId)) {
      return true;
    }
  }

  // Current workout logs store the exercised sets under `exercises`.
  const entries = Array.isArray(workout.exercises) ? workout.exercises : [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    if (String(entry.exerciseId) !== normalizedId) continue;

    if (entry.completed === true) return true;

    if (Array.isArray(entry.actualRepsWithWeight)) {
      if (entry.actualRepsWithWeight.some((set) => (Number(set?.reps) || 0) > 0)) {
        return true;
      }
    }
    if (Array.isArray(entry.actualReps)) {
      if (entry.actualReps.some((reps) => (Number(reps) || 0) > 0)) {
        return true;
      }
    }
    if (Number(entry.reps) > 0) return true;
  }

  // Older completed-session summaries may list completed exercises directly.
  if (Array.isArray(workout.completedExercises)) {
    if (
      workout.completedExercises.some((entry) => {
        const id = entry && typeof entry === 'object' ? (entry.exerciseId ?? entry.id) : entry;
        return String(id) === normalizedId;
      })
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Normalize a module exercise entry (plain ID or { exerciseId } object).
 * NOTE: Not exported - internal helper for isModuleCompleted()
 * @param {*} exercise
 * @returns {string}
 */
function getModuleExerciseId(exercise) {
  if (exercise && typeof exercise === 'object') {
    return String(exercise.exerciseId ?? exercise.id);
  }
  return String(exercise);
}

/**
 * Check if a module is completed based on workout history
 * @param {Array} exercises - Array of exercise IDs or exercise objects in the module
 * @param {Array} history - Array of completed workouts
 * @returns {boolean} True if all exercises in the module have been completed
 */
export function isModuleCompleted(exercises, history) {
  if (!Array.isArray(exercises) || exercises.length === 0) {
    return false;
  }

  if (!Array.isArray(history) || history.length === 0) {
    return false;
  }

  const moduleExerciseIds = exercises.map((ex) => getModuleExerciseId(ex));

  return moduleExerciseIds.every((exId) => isExerciseCompleted(exId, history));
}

/**
 * Check if an exercise has been completed in workout history
 * @param {number|string} exerciseId - Exercise ID to check
 * @param {Array} history - Array of completed workouts
 * @returns {boolean} True if the exercise has been completed at least once
 */
export function isExerciseCompleted(exerciseId, history) {
  if (
    exerciseId === undefined ||
    exerciseId === null ||
    exerciseId === '' ||
    !Array.isArray(history) ||
    history.length === 0
  ) {
    return false;
  }

  return history.some((workout) => isExerciseCompletedInWorkout(workout, exerciseId));
}
