// js/utils/workout-stats.js - Shared workout statistics calculation utility
// Eliminates duplication between workout-completion-view and workout-summary-view

import { calculateVolumeMetrics } from './volume-calculator.js';
import { PUSH_UP_EXERCISE_IDS } from '../constants.js';
import { isPushUpExercise } from './exercise-id-utils.js';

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
 * Now uses unified volume calculator with separate metrics support
 * @param {Object} workout - Workout object
 * @param {Object} options - Calculation options
 * @param {boolean} options.separateMetrics - Return separate weighted/bodyweight metrics (default: false for backward compat)
 * @returns {number|Object} Total volume or volume metrics object
 */
export function calculateTotalVolume(workout, options = {}) {
  const metrics = calculateVolumeMetrics(workout, options);

  if (options.separateMetrics) {
    return metrics;
  }

  // Backward compatibility - return single volume value
  return metrics.totalVolume;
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

/**
 * Format number with K suffix for thousands
 * @param {number} num - Number to format
 * @returns {string} Formatted number string
 */
export function formatNumber(num) {
  if (!num || num === 0) return '0';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return num.toString();
}

/**
 * Calculate total reps from workout progress array
 * @param {Array} progress - Array of progress entries
 * @returns {number} Total reps
 */
export function getTotalReps(progress) {
  if (!progress || !Array.isArray(progress)) return 0;
  return progress.reduce((total, set) => {
    const reps = parseInt(set.reps) || 0;
    const sets = parseInt(set.sets) || 0;
    return total + reps * sets;
  }, 0);
}

/**
 * Calculate total reps from workout exercises array
 * @param {Array} exercises - Array of exercises
 * @returns {number} Total reps
 */
export function getTotalRepsFromExercises(exercises) {
  if (!exercises || !Array.isArray(exercises)) return 0;
  return exercises.reduce((total, exercise) => {
    const actualReps = exercise.actualReps || [];
    actualReps.forEach((reps) => {
      if (reps) total += reps;
    });
    return total;
  }, 0);
}

/**
 * Get total reps from workout (checks both progress and exercises arrays)
 * @param {Object} workout - Workout object
 * @returns {number} Total reps
 */
export function getWorkoutTotalReps(workout) {
  // First try progress array
  if (workout.progress && Array.isArray(workout.progress)) {
    const reps = getTotalReps(workout.progress);
    if (reps > 0) return reps;
  }
  // Then try exercises array with actualReps
  if (workout.exercises && Array.isArray(workout.exercises)) {
    const reps = getTotalRepsFromExercises(workout.exercises);
    if (reps > 0) return reps;
  }
  return 0;
}

/**
 * Calculate total push-ups from workout history
 * Uses multiple heuristics to identify push-up exercises
 * @param {Array} history - Array of workout history
 * @returns {number} Total push-ups
 */
export function calculateTotalPushUps(history) {
  if (!history || !Array.isArray(history)) return 0;

  let total = 0;
  history.forEach((workout) => {
    // Check progress array
    if (workout.progress && Array.isArray(workout.progress)) {
      workout.progress.forEach((set) => {
        const exerciseName = (set.exercise?.name || set.exercise?.id || '').toLowerCase();
        const exerciseSkill = (set.exercise?.skill || '').toLowerCase();

        // Heuristic 1: Name contains "pushup" or "push-up"
        const nameMatch = exerciseName.includes('pushup') || exerciseName.includes('push-up');

        // Heuristic 2: Skill category contains "push-up"
        const skillMatch = exerciseSkill.includes('push-up');

        // Heuristic 3: Exercise ID in push-up set (using centralized helper)
        // M-7 FIX: Use isPushUpExercise helper that handles string IDs properly
        const idMatch = set.exercise?.id && isPushUpExercise(set.exercise.id);

        if (nameMatch || skillMatch || idMatch) {
          const reps = parseInt(set.reps) || 0;
          const sets = parseInt(set.sets) || 0;
          total += reps * sets;
        }
      });
    }
  });

  return total;
}

/**
 * Calculate current streak in days
 * @param {Array} history - Array of workout history
 * @returns {number} Current streak in days
 */
export function calculateCurrentStreak(history) {
  if (!history || !Array.isArray(history) || history.length === 0) return 0;

  // Get unique workout dates sorted descending
  const dates = [...new Set(history.map((w) => new Date(w.date).toDateString()))]
    .map((dateStr) => new Date(dateStr))
    .sort((a, b) => b - a);

  if (dates.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Check if most recent workout is today or yesterday
  const mostRecent = dates[0];
  const todayStr = today.toDateString();
  const yesterdayStr = yesterday.toDateString();

  if (mostRecent.toDateString() !== todayStr && mostRecent.toDateString() !== yesterdayStr) {
    return 0; // No recent activity
  }

  let streak = 1;
  let currentDate = mostRecent;

  for (let i = 1; i < dates.length; i++) {
    const prevDate = new Date(currentDate);
    prevDate.setDate(prevDate.getDate() - 1);

    if (dates[i].toDateString() === prevDate.toDateString()) {
      streak++;
      currentDate = dates[i];
    } else {
      break; // Streak broken
    }
  }

  return streak;
}
