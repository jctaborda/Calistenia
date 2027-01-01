import { getState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { formatDate } from '../utils/date-formatter.js';
import { show } from '../services/toast-service.js';
import { formatDuration } from '../utils/formatters.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';

export function renderWorkoutDetailView(workoutIndex) {
  const main = document.getElementById('app');
  const state = getState();
  const { history = [] } = state;
  const weightUnit = state.settings?.units === 'imperial' ? 'lbs' : 'kg';
  const workout = history[workoutIndex];

  if (!workout) {
    main.innerHTML =
      renderHeader() + '<div class="card"><p>' + t('workout_detail.not_found') + '</p></div>';
    return;
  }

  // Calculate detailed statistics
  const stats = calculateWorkoutStatistics(workout);

  // Group exercises by phase (warmup, main, cooldown) if available
  const exercisesList = workout.exercises || [];

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
      <div class="workout-detail-header">
        <h1>${escapeHtml(workout.routine?.name || t('summary.custom_workout'))}</h1>
        <p class="workout-date">${formatDate(workout.date)}</p>
      </div>

      <!-- Statistics Overview -->
      <div class="stats-overview">
        <h2>${t('workout_detail.stats_title')}</h2>
        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-value">${stats.totalSets}</span>
            <span class="stat-label">${t('workout_detail.sets_completed')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">${stats.totalReps}</span>
            <span class="stat-label">${t('workout_detail.total_reps')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">${formatDuration(stats.totalDuration)}</span>
            <span class="stat-label">${t('workout_detail.total_duration')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">${formatDuration(stats.avgRestTime)}</span>
            <span class="stat-label">${t('workout_detail.avg_rest')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">${formatDuration(stats.avgSetTime)}</span>
            <span class="stat-label">${t('workout_detail.avg_set')}</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">${exercisesList.length}</span>
            <span class="stat-label">${t('workout_detail.exercises_count')}</span>
          </div>
        </div>
      </div>

      <!-- Exercise Details -->
      <div class="exercise-details">
        <h2>${t('workout_detail.exercise_details')}</h2>
        ${exercisesList
          .map(
            (exercise, exIndex) => `
          <div class="exercise-card">
            <h3>${escapeHtml(exercise.exerciseName)}</h3>
            <p class="exercise-target"><strong>${t('completion.target', { sets: exercise.targetSets, reps: exercise.targetReps })}</strong></p>
            
            <div class="sets-table">
              <table>
                <thead>
                  <tr>
                    <th>${t('workout_detail.table_set')}</th>
                    <th>${t('workout_detail.table_reps')}</th>
                    ${(() => {
                      // R-12 FIX: Check if ANY set in this exercise has weight data
                      const hasWeightData = (exercise.actualRepsWithWeight || []).some(
                        (w) => w && w.weight > 0
                      );
                      return hasWeightData ? `<th>${t('workout_detail.table_weight')}</th>` : '';
                    })()}
                    <th>${t('workout_detail.table_set_time')}</th>
                    <th>${t('workout_detail.table_rest_time')}</th>
                  </tr>
                </thead>
                <tbody>
                  ${(exercise.actualReps || [])
                    .map((reps, setIndex) => {
                      const setDetail = stats.setDetails[exIndex]?.[setIndex];
                      const setTime = setDetail?.setTime ?? 0;
                      const restTime = setDetail?.restTime ?? 0;
                      const weight = exercise.actualRepsWithWeight?.[setIndex]?.weight || 0;

                      // Don't show rest time for the last set
                      const isLastSet = (exercise.actualReps || []).length - 1 === setIndex;
                      const displayRestTime = isLastSet ? 0 : restTime;

                      return `
                    <tr>
                      <td>${setIndex + 1}</td>
                      <td><strong>${reps}</strong></td>
                      ${(() => {
                        // R-12 FIX: Only render weight cell if header exists (hasWeightData)
                        const hasWeightData = (exercise.actualRepsWithWeight || []).some(
                          (w) => w && w.weight > 0
                        );
                        if (!hasWeightData) return '';
                        return weight > 0
                          ? `<td><strong>${weight}</strong> ${weightUnit}</td>`
                          : '<td>-</td>';
                      })()}
                      <td>${setTime > 0 ? formatDuration(setTime) : '-'}</td>
                      <td>${displayRestTime > 0 ? formatDuration(displayRestTime) : '-'}</td>
                    </tr>
                  `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <!-- Action Buttons -->
      <div class="workout-actions">
        <button id="copy-workout-btn" class="btn btn-primary">${t('workout_detail.copy_memory')}</button>
        <button id="share-workout-btn" class="btn btn-secondary">${t('workout_detail.share')}</button>
        <button id="back-btn" class="btn btn-secondary">${t('workout_detail.back_profile')}</button>
      </div>
    </div>
  `;

  // Wire up event handlers
  const copyBtn = main.querySelector('#copy-workout-btn');
  if (copyBtn) {
    const handler = () => copyWorkoutToMemory(workout, exercisesList);
    copyBtn.addEventListener('click', handler);
    main._handleCopyWorkout = handler;
  }

  const shareBtn = main.querySelector('#share-workout-btn');
  if (shareBtn) {
    const handler = () => shareWorkout(workout, exercisesList, stats);
    shareBtn.addEventListener('click', handler);
    main._handleShareWorkout = handler;
  }

  const backBtn = main.querySelector('#back-btn');
  if (backBtn) {
    const handler = () => {
      window.location.hash = '#profile';
    };
    backBtn.addEventListener('click', handler);
    main._handleBackToProfile = handler;
  }

  // Clean up view-local listeners on navigation away
  main._currentViewCleanup = () => {
    const copy = document.getElementById('copy-workout-btn');
    if (copy && main._handleCopyWorkout) copy.removeEventListener('click', main._handleCopyWorkout);
    const share = document.getElementById('share-workout-btn');
    if (share && main._handleShareWorkout)
      share.removeEventListener('click', main._handleShareWorkout);
    const back = document.getElementById('back-btn');
    if (back && main._handleBackToProfile)
      back.removeEventListener('click', main._handleBackToProfile);
    delete main._handleCopyWorkout;
    delete main._handleShareWorkout;
    delete main._handleBackToProfile;
  };
}

/**
 * Calculate comprehensive statistics for a workout
 */
function calculateWorkoutStatistics(workout) {
  const exercises = workout.exercises || [];
  const setHistory = workout.setHistory || [];

  // Initialize setDetails structure
  const setDetails = {};
  exercises.forEach((_, exIndex) => {
    setDetails[exIndex] = [];
  });

  // Calculate from setHistory if available (from active workout tracking)
  let totalSets = 0;
  let totalReps = 0;
  let totalWorkTime = 0;
  let totalRestTime = 0;

  exercises.forEach((exercise, exIndex) => {
    const actualReps = exercise.actualReps || [];
    totalSets += actualReps.length;
    totalReps += actualReps.reduce((sum, reps) => sum + reps, 0);
  });

  // If we have setHistory from active workout tracking
  if (setHistory.length > 0) {
    setHistory.forEach((setEntry) => {
      totalWorkTime += setEntry.duration || 0;
      totalRestTime += setEntry.actualRestTime || 0;

      const exIndex = setEntry.exerciseIndex;
      const setIndex = setEntry.setIndex;

      if (setDetails[exIndex]) {
        setDetails[exIndex][setIndex] = {
          setTime: setEntry.duration || 0,
          restTime: setEntry.actualRestTime || 0,
        };
      }
    });
  }

  const totalDuration = totalWorkTime + totalRestTime;
  const avgRestTime = totalSets > 0 ? totalRestTime / totalSets : 0;
  const avgSetTime = totalSets > 0 ? totalWorkTime / totalSets : 0;

  return {
    totalSets,
    totalReps,
    totalDuration,
    totalWorkTime,
    totalRestTime,
    avgRestTime,
    avgSetTime,
    setDetails,
  };
}

/**
 * Copy workout to memory (clipboard)
 */
function copyWorkoutToMemory(workout, exercises) {
  const stats = calculateWorkoutStatistics(workout);
  const weightUnit = getState().settings?.units === 'imperial' ? 'lbs' : 'kg';

  // Create a formatted text summary
  let summary = `${t('workout_detail.copy_title', { name: workout.routine?.name || t('summary.custom_workout') })}\n`;
  summary += `${t('workout_detail.copy_date', { date: formatDate(workout.date) })}\n\n`;

  summary += `${t('workout_detail.copy_stats')}\n`;
  summary += `${t('workout_detail.copy_sets', { count: stats.totalSets })}\n`;
  summary += `${t('workout_detail.copy_reps', { count: stats.totalReps })}\n`;
  summary += `${t('workout_detail.copy_duration', { duration: formatDuration(stats.totalDuration) })}\n`;
  summary += `${t('workout_detail.copy_avg_rest', { duration: formatDuration(stats.avgRestTime) })}\n`;
  summary += `${t('workout_detail.copy_avg_set', { duration: formatDuration(stats.avgSetTime) })}\n\n`;

  summary += `${t('workout_detail.copy_exercises')}\n`;
  exercises.forEach((exercise, exIndex) => {
    summary += `\n**${exercise.exerciseName}**\n`;
    summary += `${t('workout_detail.copy_target', { sets: exercise.targetSets, reps: exercise.targetReps })}\n`;
    summary += `${t('workout_detail.copy_sets_label')}\n`;

    // Fix: Guard against missing actualReps array
    const actualReps = exercise.actualReps || [];
    actualReps.forEach((reps, setIndex) => {
      const setTime = stats.setDetails[exIndex]?.[setIndex]?.setTime || 0;
      const restTime = stats.setDetails[exIndex]?.[setIndex]?.restTime || 0;

      // R-12 FIX: Include weight in copy summary with proper unit
      const weight = exercise.actualRepsWithWeight?.[setIndex]?.weight || 0;
      let weightText = '';
      if (weight > 0) {
        // Convert kg to lbs if imperial units
        const displayWeight =
          getState().settings?.units === 'imperial' ? Math.round(weight * 2.20462) : weight;
        weightText = ` | ${displayWeight}${weightUnit}`;
      }

      summary += `  ${t('workout_detail.copy_set_line', { number: setIndex + 1, reps })}`;
      if (setTime > 0) summary += ` (${formatDuration(setTime)})`;
      if (restTime > 0 && setIndex < actualReps.length - 1) {
        summary += `${t('workout_detail.copy_rest', { duration: formatDuration(restTime) })}`;
      }
      if (weightText) summary += weightText;
      summary += '\n';
    });
  });

  // Copy to clipboard
  navigator.clipboard
    .writeText(summary)
    .then(() => {
      show(t('workout_detail.copy_success'), 'success');
    })
    .catch((err) => {
      show(t('workout_detail.copy_failed'), 'error');
      logger.error('Copy error:', err);
    });
}

/**
 * Share workout (open share dialog or create shareable link)
 */
function shareWorkout(workout, exercises, stats) {
  // For now, just copy to clipboard with a share-friendly format
  copyWorkoutToMemory(workout, exercises);
  show(t('workout_detail.share_copied'), 'info');
}

// Export for router usage

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderWorkoutDetailView };
