/**
 * ProgressTrackingService - Handles progress tracking, analytics, and 1RM calculations
 */

import { getState } from './state.js';
import { t, getLocale } from '../i18n.js';
import { calculateVolumeMetrics, calculateExerciseVolume } from '../utils/volume-calculator.js';

// Match the app's locale (getLocale returns 'en'|'es') to an Intl locale tag
function intlLocale() {
  return getLocale() === 'es' ? 'es-ES' : 'en-US';
}

export class ProgressTrackingService {
  constructor() {
    // M11 FIX: Remove unused history field
  }

  /**
   * Get workout history from state
   * Note: Made synchronous since getState() is synchronous - eliminates unnecessary async overhead
   */
  getHistory() {
    const state = getState();
    return [...(state.history || [])];
  }

  /**
   * Calculate 1RM (One Rep Max) using the Epley formula
   * 1RM = weight * (1 + reps/30)
   * @param {number} weight - Weight lifted in kg
   * @param {number} reps - Number of reps completed
   * @returns {number} Estimated 1RM
   */
  calculate1RM(weight, reps) {
    if (reps < 1 || reps > 20) {
      // Epley formula is most accurate for 1-20 reps
      return null;
    }
    return Math.round(weight * (1 + reps / 30));
  }

  /**
   * Normalize an exercise entry's sets into a consistent array of
   * { reps, weight } objects. Supports both actualRepsWithWeight and the
   * legacy actualReps numeric array.
   * @param {Object} exerciseEntry
   * @returns {Array<{reps:number, weight:number}>}
   */
  _normalizeSets(exerciseEntry) {
    if (!exerciseEntry || typeof exerciseEntry !== 'object') return [];
    if (
      Array.isArray(exerciseEntry.actualRepsWithWeight) &&
      exerciseEntry.actualRepsWithWeight.length > 0
    ) {
      return exerciseEntry.actualRepsWithWeight.map((set) => {
        if (set && typeof set === 'object') {
          return { reps: Number(set.reps) || 0, weight: Number(set.weight) || 0 };
        }
        return { reps: Number(set) || 0, weight: 0 };
      });
    }
    if (Array.isArray(exerciseEntry.actualReps) && exerciseEntry.actualReps.length > 0) {
      return exerciseEntry.actualReps.map((reps) => ({ reps: Number(reps) || 0, weight: 0 }));
    }
    return [];
  }

  /**
   * Extract max weight, total reps, and best single set from a set array
   * @param {Array} actualRepsWithWeight - Array of {reps, weight} per set
   * @param {Array} actualReps - Optional legacy numeric reps array
   * @returns {Object} { maxWeight, totalReps, totalSets, bestSetReps, bestSetWeight, best1RM }
   */
  _extractSetData(actualRepsWithWeight, actualReps) {
    const sets = this._normalizeSets({ actualRepsWithWeight, actualReps });
    if (sets.length === 0) {
      return {
        maxWeight: 0,
        totalReps: 0,
        totalSets: 0,
        bestSetReps: 0,
        bestSetWeight: 0,
        best1RM: 0,
      };
    }

    let maxWeight = 0;
    let totalReps = 0;
    let bestSetReps = 0;
    let bestSetWeight = 0;
    let best1RM = 0;

    sets.forEach(({ reps, weight }) => {
      if (weight > maxWeight) maxWeight = weight;
      totalReps += reps;
      const estimated = weight > 0 ? this.calculate1RM(weight, reps) : null;
      if (estimated && estimated > best1RM) {
        best1RM = estimated;
        bestSetReps = reps;
        bestSetWeight = weight;
      }
    });

    // For bodyweight work (no weighted set), track the best single-set reps.
    if (best1RM === 0) {
      sets.forEach(({ reps }) => {
        if (reps > bestSetReps) {
          bestSetReps = reps;
          bestSetWeight = 0;
        }
      });
    }

    return {
      maxWeight,
      totalReps,
      totalSets: sets.length,
      bestSetReps,
      bestSetWeight,
      best1RM,
    };
  }

  /**
   * Calculate volume for an exercise entry using unified volume calculator
   * Supports separate tracking of weighted and bodyweight volume
   * @param {Object} exerciseEntry - Workout exercise entry
   * @param {Object} options - Calculation options
   * @param {boolean} options.includeBodyweight - Include bodyweight exercises (default: true)
   * @param {boolean} options.separateMetrics - Return separate metrics (default: false for backward compat)
   * @returns {number|Object} Volume or volume metrics object
   */
  _calculateExerciseVolume(exerciseEntry, options = {}) {
    const metrics = calculateExerciseVolume(exerciseEntry, options);

    if (options.separateMetrics) {
      return metrics;
    }

    // Backward compatibility - return total volume
    return metrics.totalVolume;
  }

  /**
   * Get exercise history from workout history
   * @param {number} exerciseId - Exercise ID
   * @returns {Array} Array of workout entries for this exercise
   */
  getExerciseHistory(exerciseId) {
    const history = this.getHistory();
    const exerciseHistory = [];

    history.forEach((workout) => {
      (workout.exercises || []).forEach((ex) => {
        if (String(ex.exerciseId) === String(exerciseId)) {
          const setData = this._extractSetData(ex.actualRepsWithWeight, ex.actualReps);
          exerciseHistory.push({
            date: workout.date,
            sets: setData.totalSets,
            reps: setData.totalReps,
            bestSetReps: setData.bestSetReps,
            weight: setData.maxWeight,
            best1RM: setData.best1RM,
            workoutId: workout.id,
          });
        }
      });
    });

    // Sort by date descending
    return exerciseHistory.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  /**
   * Get 1RM estimate for an exercise based on history
   * @param {number} exerciseId - Exercise ID
   * @returns {Object} 1RM stats
   */
  getExercise1RM(exerciseId) {
    const history = this.getExerciseHistory(exerciseId);

    if (history.length === 0) {
      return {
        estimated1RM: null,
        maxWeight: null,
        maxReps: null,
        best1RM: null,
        attempts: 0,
      };
    }

    let maxWeight = 0;
    let maxReps = 0;
    let best1RM = 0;
    let best1RMData = null;

    history.forEach((entry) => {
      const weight = parseFloat(entry.weight) || 0;
      const reps = parseInt(entry.bestSetReps ?? entry.reps) || 0;

      if (weight > maxWeight) maxWeight = weight;
      if (reps > maxReps) maxReps = reps;

      // Prefer per-set estimate computed from each set's own reps/weight.
      const estimated1RM = entry.best1RM || this.calculate1RM(weight, reps);
      if (estimated1RM && estimated1RM > best1RM) {
        best1RM = estimated1RM;
        best1RMData = { weight, reps, date: entry.date };
      }
    });

    return {
      estimated1RM: best1RM > 0 ? best1RM : null,
      maxWeight: maxWeight > 0 ? maxWeight : null,
      maxReps: maxReps > 0 ? maxReps : null,
      best1RM: best1RM > 0 ? best1RM : null,
      best1RMData: best1RMData,
      attempts: history.length,
    };
  }

  /**
   * Get progression data for an exercise (last 10 entries)
   * @param {number} exerciseId - Exercise ID
   * @returns {Array} Progression data points
   */
  getExerciseProgression(exerciseId) {
    const history = this.getExerciseHistory(exerciseId);

    // Get last 10 entries sorted by date ascending
    const last10 = history.slice(0, 10).sort((a, b) => new Date(a.date) - new Date(b.date));

    // M11 FIX: Use calculateVolumeMetrics for consistent volume calculation
    return last10.map((entry) => {
      const weight = parseFloat(entry.weight) || 0;
      const reps = parseInt(entry.reps) || 0;
      const volume = weight * reps;

      return {
        date: entry.date,
        weight,
        reps,
        volume,
      };
    });
  }

  /**
   * Check if user should progress an exercise
   * Suggests progression when user can do 3+ reps over target in last 2 workouts
   * @param {number} exerciseId - Exercise ID
   * @param {number} targetReps - Target rep range per set (e.g., 8-12)
   * @returns {Object} Progression recommendation
   */
  shouldProgressExercise(exerciseId, targetReps = 10) {
    const history = this.getExerciseHistory(exerciseId);

    if (history.length < 2) {
      return { shouldProgress: false, reason: t('progress.not_enough_data') };
    }

    // Get last 2 workouts — use bestSetReps (per-set) not totalReps
    const last2 = history.slice(0, 2);
    const avgReps = last2.reduce((sum, entry) => sum + (entry.bestSetReps || 0), 0) / last2.length;

    if (avgReps >= targetReps + 2) {
      return {
        shouldProgress: true,
        reason: t('progress.progression_reason', { reps: Math.round(avgReps) }),
        avgReps: Math.round(avgReps),
      };
    }

    return { shouldProgress: false, reason: t('progress.keep_training') };
  }

  /**
   * Calculate weekly volume (separate metrics for weighted and bodyweight)
   * @param {number} weeks - Number of weeks to look back (default: 4)
   * @param {Object} options - Calculation options
   * @param {boolean} options.separateMetrics - Return separate weighted/bodyweight metrics (default: true)
   * @returns {Array} Weekly volume data points
   */
  getWeeklyVolume(weeks = 4, options = {}) {
    const { separateMetrics = true } = options;
    const history = this.getHistory();
    const now = new Date();
    const weeklyData = [];

    for (let i = 0; i < weeks; i++) {
      // M11 FIX: Use local date normalization to avoid UTC shift issues
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - i * 7);
      weekStart.setHours(0, 0, 0, 0);

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      // Use local date string for comparison to avoid timezone issues
      const weekStartLocal = new Date(
        weekStart.getFullYear(),
        weekStart.getMonth(),
        weekStart.getDate()
      );
      const weekEndLocal = new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate());

      let weightedVolume = 0;
      let bodyweightVolume = 0;
      let totalVolume = 0;
      let totalWorkouts = 0;

      history.forEach((workout) => {
        const workoutDate = new Date(workout.date);
        const workoutDateLocal = new Date(
          workoutDate.getFullYear(),
          workoutDate.getMonth(),
          workoutDate.getDate()
        );

        if (workoutDateLocal >= weekStartLocal && workoutDateLocal < weekEndLocal) {
          const metrics = calculateVolumeMetrics(workout, { separateMetrics: true });
          weightedVolume += metrics.weightedVolume;
          bodyweightVolume += metrics.bodyweightVolume;
          totalVolume += metrics.totalVolume;
          totalWorkouts++;
        }
      });

      const weekData = {
        weekStart: weekStartLocal.toISOString().split('T')[0],
        weekEnd: weekEndLocal.toISOString().split('T')[0],
      };

      if (separateMetrics) {
        weekData.weightedVolume = weightedVolume;
        weekData.bodyweightVolume = bodyweightVolume;
        weekData.totalVolume = totalVolume;
      } else {
        // Backward compatibility
        weekData.volume = totalVolume;
      }

      weekData.workouts = totalWorkouts;
      weeklyData.unshift(weekData);
    }

    return weeklyData;
  }

  /**
   * Get workout duration trends
   * @param {number} limit - Number of recent workouts to analyze (default: 8)
   * @returns {Object} Duration statistics and trend data
   */
  getWorkoutDurationTrends(limit = 8) {
    const history = this.getHistory();

    if (history.length === 0) {
      return {
        avgDuration: 0,
        maxDuration: 0,
        minDuration: 0,
        workoutsCount: 0,
        trendData: [],
      };
    }

    // Get last N workouts sorted by date
    const sortedHistory = history
      .filter((w) => w.setHistory && w.setHistory.length > 0)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, limit);

    if (sortedHistory.length === 0) {
      return {
        avgDuration: 0,
        maxDuration: 0,
        minDuration: 0,
        workoutsCount: 0,
        trendData: [],
      };
    }

    // Calculate duration stats
    const durations = sortedHistory.map((workout) => {
      const totalWorkTime = (workout.setHistory || []).reduce(
        (sum, set) => sum + (set.duration || 0),
        0
      );
      const totalRestTime = (workout.setHistory || []).reduce(
        (sum, set) => sum + (set.actualRestTime || 0),
        0
      );
      return totalWorkTime + totalRestTime;
    });

    const avgDuration = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    const maxDuration = Math.max(...durations);
    const minDuration = Math.min(...durations);

    // Create trend data (sorted ascending by date for chart)
    const trendData = sortedHistory
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((workout) => {
        const totalWorkTime = (workout.setHistory || []).reduce(
          (sum, set) => sum + (set.duration || 0),
          0
        );
        const totalRestTime = (workout.setHistory || []).reduce(
          (sum, set) => sum + (set.actualRestTime || 0),
          0
        );
        return {
          date: workout.date,
          duration: totalWorkTime + totalRestTime,
        };
      });

    return {
      avgDuration,
      maxDuration,
      minDuration,
      workoutsCount: durations.length,
      trendData,
    };
  }

  /**
   * Calculate exercise PRs (Personal Records)
   * Now tracks separate PRs for weighted and bodyweight exercises
   * @returns {Array} All exercise PRs
   */
  getExercisePRs() {
    const state = getState();
    const exercises = state.exercises || [];
    const history = this.getHistory();

    const prs = [];

    exercises.forEach((exercise) => {
      let bestWeight = 0;
      let bestReps = 0;
      let bestVolume = 0;
      let bestWorkout = null;
      let isBodyweightPR = false;

      history.forEach((workout) => {
        (workout.exercises || []).forEach((exEntry) => {
          if (String(exEntry.exerciseId) === String(exercise.id)) {
            const sets = this._normalizeSets(exEntry);
            const metrics = calculateExerciseVolume(exEntry, { separateMetrics: true });
            if (sets.length === 0) return;

            // Best weighted set: highest weight, then most reps at that weight.
            sets.forEach((set) => {
              if (set.weight > bestWeight) {
                bestWeight = set.weight;
                bestReps = set.reps;
                bestVolume = metrics.weightedVolume;
                bestWorkout = {
                  date: workout.date,
                  sets: sets.length,
                  reps: set.reps,
                  weight: set.weight,
                };
                isBodyweightPR = false;
              } else if (set.weight === bestWeight && set.weight > 0 && set.reps > bestReps) {
                bestReps = set.reps;
                bestVolume = metrics.weightedVolume;
                bestWorkout = {
                  date: workout.date,
                  sets: sets.length,
                  reps: set.reps,
                  weight: set.weight,
                };
                isBodyweightPR = false;
              }
            });

            // Bodyweight exercises: PR is max single-set reps.
            if (bestWeight === 0 && metrics.isBodyweight) {
              const maxSetReps = Math.max(...sets.map((s) => s.reps));
              const totalReps = sets.reduce((sum, s) => sum + s.reps, 0);
              if (maxSetReps > bestReps) {
                bestReps = maxSetReps;
                bestVolume = metrics.bodyweightVolume;
                bestWorkout = {
                  date: workout.date,
                  sets: sets.length,
                  reps: maxSetReps,
                  weight: 0,
                };
                isBodyweightPR = true;
              } else if (bestWorkout === null && totalReps > 0) {
                bestReps = maxSetReps;
                bestVolume = metrics.bodyweightVolume;
                bestWorkout = {
                  date: workout.date,
                  sets: sets.length,
                  reps: maxSetReps,
                  weight: 0,
                };
                isBodyweightPR = true;
              }
            }
          }
        });
      });

      if (bestWorkout) {
        const estimated1RM = bestWeight > 0 ? this.calculate1RM(bestWeight, bestReps) : null;
        prs.push({
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          maxWeight: bestWeight,
          maxReps: bestReps,
          maxVolume: bestVolume,
          estimated1RM: estimated1RM,
          date: bestWorkout.date,
          isBodyweight: isBodyweightPR,
        });
      }
    });

    // Sort by estimated 1RM descending (bodyweight exercises without 1RM go last)
    return prs.sort((a, b) => (b.estimated1RM || 0) - (a.estimated1RM || 0));
  }

  /**
   * Calculate muscle group balance
   * Now tracks separate volume metrics for weighted and bodyweight exercises
   * @param {Object} options - Calculation options
   * @param {boolean} options.separateMetrics - Return separate weighted/bodyweight metrics (default: true)
   * @returns {Object} Muscle group stats
   */
  getMuscleGroupBalance(options = {}) {
    const { separateMetrics = true } = options;
    const state = getState();
    const muscles = state.muscles || [];
    const history = this.getHistory();

    const muscleStats = {};
    muscles.forEach((m) => {
      muscleStats[m.id] = {
        name: m.name,
        weightedVolume: 0,
        bodyweightVolume: 0,
        totalVolume: 0,
        workouts: 0,
      };
    });

    history.forEach((workout) => {
      (workout.exercises || []).forEach((exEntry) => {
        // Get exercise details
        const exercise = state.exercises?.find((e) => String(e.id) === String(exEntry.exerciseId));
        if (exercise && exercise.muscles) {
          const metrics = calculateExerciseVolume(exEntry, { separateMetrics: true });

          exercise.muscles.forEach((muscleId) => {
            if (muscleStats[muscleId]) {
              muscleStats[muscleId].weightedVolume += metrics.weightedVolume;
              muscleStats[muscleId].bodyweightVolume += metrics.bodyweightVolume;
              muscleStats[muscleId].totalVolume += metrics.totalVolume;
              muscleStats[muscleId].workouts += 1;
            }
          });
        }
      });
    });

    // Calculate percentages
    const totalWeightedVolume = Object.values(muscleStats).reduce(
      (sum, m) => sum + m.weightedVolume,
      0
    );
    const totalBodyweightVolume = Object.values(muscleStats).reduce(
      (sum, m) => sum + m.bodyweightVolume,
      0
    );
    const totalVolume = Object.values(muscleStats).reduce((sum, m) => sum + m.totalVolume, 0);

    const muscleBalance = {};

    Object.keys(muscleStats).forEach((id) => {
      const muscle = muscleStats[id];
      const stats = {
        ...muscle,
        weightedPercentage:
          totalWeightedVolume > 0
            ? Math.round((muscle.weightedVolume / totalWeightedVolume) * 100)
            : 0,
        bodyweightPercentage:
          totalBodyweightVolume > 0
            ? Math.round((muscle.bodyweightVolume / totalBodyweightVolume) * 100)
            : 0,
        percentage: totalVolume > 0 ? Math.round((muscle.totalVolume / totalVolume) * 100) : 0,
      };

      if (!separateMetrics) {
        // Backward compatibility - only include percentage and volume
        delete stats.weightedVolume;
        delete stats.bodyweightVolume;
        delete stats.weightedPercentage;
        delete stats.bodyweightPercentage;
        stats.volume = muscle.totalVolume;
      }

      muscleBalance[id] = stats;
    });

    return muscleBalance;
  }

  /**
   * Get streak data from history
   * @returns {Object} Streak statistics
   */
  getStreakData() {
    const history = this.getHistory();

    if (history.length === 0) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        lastWorkoutDate: null,
        totalWorkouts: 0,
      };
    }

    // Sort by date descending
    const sortedHistory = history.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Calculate current streak (consecutive days from most recent workout)
    let currentStreak = 0;
    let longestStreak = 0;
    let lastWorkoutDate = null;

    // Collect unique workout day timestamps, sorted ascending
    const dates = sortedHistory.map((w) => new Date(w.date).getTime());
    const streakDays = new Set();
    dates.forEach((timestamp) => {
      const dayKey = new Date(timestamp).toDateString();
      streakDays.add(dayKey);
    });

    // Calculate longest consecutive streak
    const sortedDays = [...streakDays].map((d) => new Date(d).getTime()).sort((a, b) => a - b);

    let currentRun = 1;
    longestStreak = sortedDays.length > 0 ? 1 : 0;
    for (let i = 1; i < sortedDays.length; i++) {
      const diffDays = Math.round((sortedDays[i] - sortedDays[i - 1]) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        currentRun++;
      } else {
        currentRun = 1;
      }
      if (currentRun > longestStreak) {
        longestStreak = currentRun;
      }
    }

    // Current streak. A streak stays active until the current day ends, so
    // when there is no workout today start counting from yesterday.
    const now = new Date();
    let dayIndex = 0;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (!streakDays.has(today.toDateString())) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      if (streakDays.has(yesterday.toDateString())) {
        dayIndex = 1;
      }
    }

    while (true) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - dayIndex);
      const checkKey = checkDate.toDateString();

      if (streakDays.has(checkKey)) {
        currentStreak++;
        dayIndex++;
      } else {
        break;
      }
    }

    lastWorkoutDate = sortedHistory[0].date;

    return {
      currentStreak,
      longestStreak,
      lastWorkoutDate,
      totalWorkouts: history.length,
    };
  }

  /**
   * Generate chart data for progress tracking
   * @param {string} chartType - Type of chart: 'weekly-volume', 'exercise-pr', 'muscle-balance'
   * @param {number} exerciseId - Optional exercise ID for exercise-specific charts
   * @returns {Object} Chart data
   */
  getChartData(chartType, exerciseId = null) {
    switch (chartType) {
      case 'weekly-volume': {
        // C12 FIX: Use separateMetrics: false to get 'volume' field instead of 'totalVolume'
        const weeklyVolume = this.getWeeklyVolume(4, { separateMetrics: false });
        return {
          type: 'line',
          title: t('progress.chart.weekly_volume.title'),
          labels: weeklyVolume.map((w) =>
            t('progress.chart.weekly_volume.label', { week: w.weekStart.slice(5) })
          ),
          datasets: [
            {
              label: t('progress.chart.weekly_volume.dataset'),
              data: weeklyVolume.map((w) => w.volume),
              borderColor: 'rgba(76, 175, 80, 1)',
              backgroundColor: 'rgba(76, 175, 80, 0.1)',
              tension: 0.4,
            },
          ],
        };
      }

      case 'exercise-pr': {
        const prs = this.getExercisePRs();
        const topPRs = prs.slice(0, 10);
        return {
          type: 'bar',
          title: t('progress.chart.exercise_pr.title'),
          labels: topPRs.map((pr) => pr.exerciseName),
          datasets: [
            {
              label: t('progress.chart.exercise_pr.dataset'),
              data: topPRs.map((pr) => pr.estimated1RM || 0),
              backgroundColor: 'rgba(33, 150, 243, 0.6)',
            },
          ],
        };
      }

      case 'muscle-balance': {
        // C12 FIX: Use separateMetrics: false to get 'volume' field instead of 'totalVolume'
        const muscleBalance = this.getMuscleGroupBalance({ separateMetrics: false });
        const muscleData = Object.values(muscleBalance)
          .filter((m) => m.volume > 0)
          .sort((a, b) => b.volume - a.volume);
        return {
          type: 'doughnut',
          title: t('progress.chart.muscle_balance.title'),
          labels: muscleData.map((m) => m.name),
          datasets: [
            {
              data: muscleData.map((m) => m.percentage),
              backgroundColor: [
                'rgba(255, 99, 132, 0.8)',
                'rgba(54, 162, 235, 0.8)',
                'rgba(255, 206, 86, 0.8)',
                'rgba(75, 192, 192, 0.8)',
                'rgba(153, 102, 255, 0.8)',
                'rgba(255, 159, 64, 0.8)',
                'rgba(199, 199, 199, 0.8)',
                'rgba(83, 102, 255, 0.8)',
              ],
            },
          ],
        };
      }

      case 'duration-trends': {
        const durationTrends = this.getWorkoutDurationTrends(8);
        const durationLabels = durationTrends.trendData.map((d) => {
          const date = new Date(d.date);
          return date.toLocaleDateString(intlLocale(), { month: 'short', day: 'numeric' });
        });
        return {
          type: 'line',
          title: t('progress.chart.duration_trends.title'),
          labels: durationLabels,
          datasets: [
            {
              label: t('progress.chart.duration_trends.dataset'),
              data: durationTrends.trendData.map((d) => Math.round(d.duration / 60)),
              borderColor: 'rgba(156, 39, 176, 1)',
              backgroundColor: 'rgba(156, 39, 176, 0.1)',
              tension: 0.1,
            },
          ],
        };
      }

      case 'exercise-progression': {
        if (!exerciseId) {
          return { error: t('progress.chart.exercise_progression.error') };
        }
        const progression = this.getExerciseProgression(exerciseId);
        return {
          type: 'line',
          title: t('progress.chart.exercise_progression.title', {
            name: this.getExerciseName(exerciseId),
          }),
          labels: progression.map((p) => new Date(p.date).toLocaleDateString(intlLocale())),
          datasets: [
            {
              label: t('progress.chart.exercise_progression.weight'),
              data: progression.map((p) => p.weight),
              borderColor: 'rgba(76, 175, 80, 1)',
              tension: 0.1,
            },
            {
              label: t('progress.chart.exercise_progression.volume'),
              data: progression.map((p) => p.volume),
              borderColor: 'rgba(33, 150, 243, 1)',
              tension: 0.1,
            },
          ],
        };
      }

      default:
        return { error: t('progress.chart.unknown_type') };
    }
  }

  /**
   * Get exercise name by ID (helper)
   * @param {number|string} exerciseId - Exercise ID
   * @returns {string} Exercise name or fallback
   */
  getExerciseName(exerciseId) {
    const state = getState();
    const exercise = state.exercises?.find((e) => String(e.id) === String(exerciseId));
    return exercise?.name || t('progress.unknown_exercise');
  }
}

// Export singleton instance
export const progressTrackingService = new ProgressTrackingService();
