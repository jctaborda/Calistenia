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
 * Check if a module is completed based on workout history
 * @param {Array} exercises - Array of exercise IDs in the module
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

  // Get all exercise IDs from the module
  const moduleExerciseIds = exercises.map((ex) => String(ex.exerciseId));

  // Collect all exercise IDs completed across every workout
  const completedExerciseIds = new Set();
  for (const workout of history) {
    if (!workout.progress) continue;
    for (const id of Object.keys(workout.progress)) {
      completedExerciseIds.add(String(id));
    }
  }

  return moduleExerciseIds.every((exId) => completedExerciseIds.has(exId));
}

/**
 * Check if an exercise has been completed in workout history
 * @param {number|string} exerciseId - Exercise ID to check
 * @param {Array} history - Array of completed workouts
 * @returns {boolean} True if the exercise has been completed at least once
 */
export function isExerciseCompleted(exerciseId, history) {
  if (!exerciseId || !Array.isArray(history) || history.length === 0) {
    return false;
  }

  // Normalize exerciseId to string for consistent comparison
  const normalizedId = String(exerciseId);

  for (const workout of history) {
    if (!workout.progress) continue;

    // Check if this exercise was completed in this workout
    const completedExerciseIds = Object.keys(workout.progress).map((id) => String(id));
    if (completedExerciseIds.includes(normalizedId)) {
      return true;
    }
  }

  return false;
}
