// js/utils/workout-stats.js - Shared workout statistics calculation utility
// Eliminates duplication between workout-completion-view and workout-summary-view

/**
 * Calculate workout statistics from setHistory
 * @param {Object} workout - Workout object with setHistory array
 * @returns {Object} Statistics object with totalDuration, totalSets, avgRestTime, totalWorkTime, totalRestTime
 */
export function calculateWorkoutStats(workout) {
  const setHistory = workout?.setHistory || [];

  if (setHistory.length === 0) {
    return {
      totalDuration: 0,
      totalSets: 0,
      avgRestTime: 0,
      totalWorkTime: 0,
      totalRestTime: 0,
    };
  }

  // Count only actual workout sets (exclude rest periods)
  // Each set entry represents one workout set, rest times are stored as actualRestTime
  const totalSets = setHistory.length;

  // Calculate total work time
  const totalWorkTime = setHistory.reduce((sum, set) => sum + (set.duration || 0), 0);

  // Calculate total rest time (only count actual rest times, not the rest after the last set)
  const totalRestTime = setHistory.reduce((sum, set) => {
    // Only count rest time if it's not zero (last set won't have rest)
    return sum + (set.actualRestTime || 0);
  }, 0);

  const avgRestTime = totalSets > 0 ? totalRestTime / totalSets : 0;

  // Calculate total workout duration (work time + rest time)
  const totalDuration = totalWorkTime + totalRestTime;

  return {
    totalDuration,
    totalSets,
    avgRestTime,
    totalWorkTime,
    totalRestTime,
  };
}

/**
 * Calculate total volume (reps × weight) for workout
 * @param {Object} workout - Workout object
 * @returns {number} Total volume in kg
 */
export function calculateTotalVolume(workout) {
  let totalVolume = 0;

  (workout?.exercises || []).forEach((exercise) => {
    const sets =
      exercise.actualRepsWithWeight ||
      (exercise.actualReps ? exercise.actualReps.map((reps) => ({ reps })) : []);

    sets.forEach((set) => {
      const reps = typeof set === 'object' ? set.reps : set;
      const weight = typeof set === 'object' ? set.weight || 0 : 0;

      if (weight > 0) {
        totalVolume += reps * weight;
      }
    });
  });

  return totalVolume;
}

/**
 * Get the most recent workout from history
 * @param {Array} history - Array of workout history
 * @returns {Object|null} Most recent workout or null
 */
export function getMostRecentWorkout(history) {
  if (!history || history.length === 0) return null;
  return history[history.length - 1];
}
