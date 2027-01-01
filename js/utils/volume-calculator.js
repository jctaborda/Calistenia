// js/utils/volume-calculator.js - Unified volume calculation utility
// Provides separate metrics for weighted and bodyweight exercises
import { getState } from '../services/state.js';
import { t } from '../i18n.js';

/**
 * Calculate volume metrics for a workout, separating weighted and bodyweight exercises
 * @param {Object} workout - Workout object with exercises array
 * @param {Object} options - Calculation options
 * @param {boolean} options.includeBodyweight - Include bodyweight exercises (default: true)
 * @param {boolean} options.separateMetrics - Return separate weighted/bodyweight metrics (default: true)
 * @returns {Object} Volume metrics object
 */
export function calculateVolumeMetrics(workout, options = {}) {
  const { includeBodyweight = true, separateMetrics = true } = options;

  let weightedVolume = 0;
  let bodyweightVolume = 0;
  let totalVolume = 0;
  let weightedSets = 0;
  let bodyweightSets = 0;

  (workout?.exercises || []).forEach((exercise) => {
    const sets = normalizeSets(exercise);

    if (sets.length === 0) return;

    const hasWeight = sets.some((s) => s.weight > 0);

    if (hasWeight) {
      // Weighted exercise
      const exerciseVolume = sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
      weightedVolume += exerciseVolume;
      weightedSets += sets.length;
      totalVolume += exerciseVolume;
    } else if (includeBodyweight) {
      // Bodyweight exercise - use total reps as volume
      const exerciseVolume = sets.reduce((sum, s) => sum + s.reps, 0);
      bodyweightVolume += exerciseVolume;
      bodyweightSets += sets.length;
      totalVolume += exerciseVolume;
    }
  });

  if (separateMetrics) {
    return {
      weightedVolume,
      bodyweightVolume,
      totalVolume,
      weightedSets,
      bodyweightSets,
      totalSets: weightedSets + bodyweightSets,
    };
  }

  // Backward compatibility - return single volume value
  return totalVolume;
}

/**
 * Normalize exercise sets to consistent format
 * @param {Object} exerciseEntry - Exercise entry from workout
 * @returns {Array<{reps:number, weight:number}>} Normalized sets
 */
function normalizeSets(exerciseEntry) {
  if (!exerciseEntry || typeof exerciseEntry !== 'object') return [];

  // Support actualRepsWithWeight format
  if (
    Array.isArray(exerciseEntry.actualRepsWithWeight) &&
    exerciseEntry.actualRepsWithWeight.length > 0
  ) {
    return exerciseEntry.actualRepsWithWeight.map((set) => {
      if (set && typeof set === 'object') {
        return {
          reps: Number(set.reps) || 0,
          weight: Number(set.weight) || 0,
        };
      }
      // Handle legacy numeric format
      return { reps: Number(set) || 0, weight: 0 };
    });
  }

  // Support legacy actualReps format
  if (Array.isArray(exerciseEntry.actualReps) && exerciseEntry.actualReps.length > 0) {
    return exerciseEntry.actualReps.map((reps) => ({
      reps: Number(reps) || 0,
      weight: 0,
    }));
  }

  return [];
}

/**
 * Calculate volume for a single exercise entry
 * @param {Object} exerciseEntry - Exercise entry from workout
 * @param {Object} options - Calculation options
 * @returns {Object} Exercise volume metrics
 */
export function calculateExerciseVolume(exerciseEntry, options = {}) {
  const { includeBodyweight = true } = options;
  const sets = normalizeSets(exerciseEntry);

  if (sets.length === 0) {
    return {
      weightedVolume: 0,
      bodyweightVolume: 0,
      totalVolume: 0,
      isBodyweight: false,
      sets: 0,
    };
  }

  const hasWeight = sets.some((s) => s.weight > 0);
  const totalReps = sets.reduce((sum, s) => sum + s.reps, 0);

  if (hasWeight) {
    const weightedVolume = sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
    return {
      weightedVolume,
      bodyweightVolume: 0,
      totalVolume: weightedVolume,
      isBodyweight: false,
      sets: sets.length,
    };
  }

  if (includeBodyweight) {
    return {
      weightedVolume: 0,
      bodyweightVolume: totalReps,
      totalVolume: totalReps,
      isBodyweight: true,
      sets: sets.length,
    };
  }

  return {
    weightedVolume: 0,
    bodyweightVolume: 0,
    totalVolume: 0,
    isBodyweight: true,
    sets: sets.length,
  };
}

/**
 * Aggregate volume metrics across multiple workouts
 * @param {Array} workouts - Array of workout objects
 * @param {Object} options - Calculation options
 * @returns {Object} Aggregated volume metrics
 */
export function aggregateVolumeMetrics(workouts, options = {}) {
  const totals = {
    weightedVolume: 0,
    bodyweightVolume: 0,
    totalVolume: 0,
    weightedSets: 0,
    bodyweightSets: 0,
    totalSets: 0,
    workoutCount: workouts.length,
  };

  (workouts || []).forEach((workout) => {
    const metrics = calculateVolumeMetrics(workout, { ...options, separateMetrics: true });
    totals.weightedVolume += metrics.weightedVolume;
    totals.bodyweightVolume += metrics.bodyweightVolume;
    totals.totalVolume += metrics.totalVolume;
    totals.weightedSets += metrics.weightedSets;
    totals.bodyweightSets += metrics.bodyweightSets;
    totals.totalSets += metrics.totalSets;
  });

  return totals;
}

/**
 * Get the weight unit label based on the user's unit preference
 * @returns {string} 'lbs' for imperial users, 'kg' otherwise
 */
function getWeightUnit() {
  const state = getState();
  return state?.settings?.units === 'imperial' ? 'lbs' : 'kg';
}

/**
 * Format volume with appropriate units
 * @param {number} volume - Volume value
 * @param {boolean} isBodyweight - Whether this is bodyweight volume
 * @returns {string} Formatted volume string
 */
export function formatVolume(volume, isBodyweight = false) {
  if (volume === 0) return '0';

  if (isBodyweight) {
    return `${volume} ${t('volume.reps')}`;
  }

  const unit = getWeightUnit();

  // Format weighted volume with K suffix for thousands
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1).replace(/\.0$/, '')}K ${unit}`;
  }

  return `${volume} ${unit}`;
}
