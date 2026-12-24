// js/utils/workout-summary.js - Shared workout summary formatting and chart helpers
import { getLocale, t } from '../i18n.js';

// Match the app's locale (getLocale returns 'en'|'es') to an Intl locale tag
function intlLocale() {
  return getLocale() === 'es' ? 'es-ES' : 'en-US';
}

/**
 * Format workout data for social media / clipboard sharing
 * @param {Object} workout - Workout object with routine and exercises
 * @returns {string} Formatted summary string
 */
export function formatWorkoutSummary(workout) {
  const routine = workout?.routine;
  const date = new Date(workout?.date || Date.now()).toLocaleDateString(intlLocale());

  let summary = `💪 *${t('summary.sharing.workout_complete')}*\n`;
  summary += '------------------------------------------------------------\n\n';
  summary += `📅 *${t('summary.sharing.date', { date })}*\n`;
  summary += `🏋 *${t('summary.sharing.routine', { name: routine?.name || t('summary.custom_workout') })}*\n\n`;
  summary += `🔥 *${t('summary.sharing.exercises')}*: \n`;

  const exercises = workout?.exercises || [];
  exercises.forEach((exercise, index) => {
    summary += `\n${index + 1}. *${exercise.exerciseName}*\n`;
    summary += `   ${t('summary.sharing.target', { sets: exercise.targetSets ?? '?', reps: exercise.targetReps ?? '?' })}\n`;
    summary += `   ${t('summary.sharing.set')}: ${(exercise.actualReps || []).join(' ✕ ')} ${t('summary.sharing.reps')}`;
  });

  summary += '\n\n------------------------------------------------------------\n';
  summary += 'Great job! Keep pushing your limits! 💯\n';

  return summary;
}

/**
 * Get exercise progress data for chart visualization
 * @param {number} exerciseId - ID of the exercise
 * @param {Array} history - Workout history array
 * @returns {Array} Array of {date, totalReps, totalVolume} objects
 */
export function getExerciseProgressData(exerciseId, history) {
  return (history || [])
    .filter((w) => w.progress && Array.isArray(w.progress[exerciseId]))
    .map((w) => {
      const repsArray = w.progress[exerciseId];
      const totalReps = repsArray.reduce((sum, reps) => sum + reps, 0);

      // Calculate volume if weight data available
      let totalVolume = 0;
      if (w.exercises) {
        const exercise = w.exercises.find((ex) => ex.exerciseId === exerciseId);
        if (exercise && Array.isArray(exercise.actualRepsWithWeight)) {
          exercise.actualRepsWithWeight.forEach((set) => {
            const reps = typeof set === 'object' ? set.reps : set;
            const weight = typeof set === 'object' ? set.weight || 0 : 0;
            totalVolume += reps * weight;
          });
        }
      }

      return {
        date: w.date,
        totalReps,
        totalVolume,
      };
    });
}
