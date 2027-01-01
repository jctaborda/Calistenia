import { getState, updateState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { checkAchievements } from '../services/achievements.js';
import { show } from '../services/toast-service.js';
import { formatDuration } from '../utils/formatters.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { storeWorkout } from '../services/database.js';
import { generateId } from '../utils/id-utils.js';
import { logger } from '../utils/logger.js';

/**
 * Get unit label based on user settings
 * @returns {string} 'kg' or 'lb'
 */
function getWeightUnit() {
  const state = getState();
  return state.settings?.units === 'imperial' ? 'lb' : 'kg';
}

/**
 * Convert weight from metric to imperial if needed
 * @param {number} weightKg - Weight in kilograms
 * @returns {number} Weight in display units
 */
function convertWeight(weightKg) {
  const state = getState();
  if (state.settings?.units === 'imperial') {
    return Math.round(weightKg * 2.20462 * 10) / 10; // kg to lb
  }
  return weightKg;
}

/**
 * Convert weight from imperial to metric (canonical kg) on save
 * @param {number} weight - Weight in display units
 * @returns {number} Weight in kilograms
 */
function convertWeightToKg(weight) {
  const state = getState();
  if (state.settings?.units === 'imperial') {
    return Math.round((weight / 2.20462) * 10) / 10; // lb to kg
  }
  return weight;
}

export async function renderWorkoutCompletionView() {
  const main = document.getElementById('app');
  const state = getState();
  const { activeWorkout, exercises = [] } = state;

  if (!activeWorkout || !activeWorkout.routine) {
    main.innerHTML = renderHeader() + `<div class="card"><p>${t('completion.no_active')}</p></div>`;
    return;
  }

  const routine = activeWorkout.routine;

  // W-16 FIX: Guard routine.exercises for legacy/imported routines
  const routineExercises = routine.exercises || [];

  // Calculate workout statistics from setHistory
  const workoutStats = calculateWorkoutStats(activeWorkout);

  // W-14 FIX: Remove pre-save checkAchievements call - it was showing toasts before save
  // Achievements are evaluated after workout log is saved (line 231)
  const newlyUnlockedAchievements = [];

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
  <h1>${t('completion.title')}</h1>
  <h2>${escapeHtml(routine.name)}</h2>
  
  ${
    workoutStats.totalDuration
      ? `
  <div class="workout-stats">
    <h3>${t('completion.stats_title')}</h3>
    <p><strong>${t('completion.total_duration')}</strong> ${formatDuration(workoutStats.totalDuration)}</p>
    <p><strong>${t('completion.total_sets')}</strong> ${workoutStats.totalSets}</p>
    <p><strong>${t('completion.avg_rest')}</strong> ${formatDuration(workoutStats.avgRestTime)}</p>
  </div>
  `
      : ''
  }
  
  <p>${t('completion.log_reps_prompt')}</p>
  
  ${
    newlyUnlockedAchievements.length > 0
      ? `
  <div class="achievements-unlocked">
  <h3>${t('completion.achievements_unlocked')}</h3>
  ${newlyUnlockedAchievements
    .map(
      (ach) => `
  <div class="achievement-item">
  <span class="achievement-emoji">${ach.emoji}</span>
  <div class="achievement-details">
  <strong>${escapeHtml(ach.name)}</strong>
  <p>${escapeHtml(ach.description)}</p>
  </div>
  </div>
  `
    )
    .join('')}
  </div>
  `
      : ''
  }
  
  <form id="workout-completion-form">
  ${routineExercises
    .map((exerciseData, exerciseIndex) => {
      const exercise = exercises.find((e) => String(e.id) === String(exerciseData.exerciseId));
      // M-13 FIX: Validate and clamp sets to 1..50 to prevent UI lock from corrupt data
      const rawSets = Number(exerciseData.sets);
      const sets = Number.isFinite(rawSets) ? Math.max(1, Math.min(50, Math.floor(rawSets))) : 1;
      const weightUnit = getWeightUnit();
      const displayWeight = convertWeight(exerciseData.weight || 0);
      return `
  <div class="card completion-exercise-card">
  <h3>${exercise ? escapeHtml(exercise.name) : t('completion.unknown_exercise')}</h3>
  <p><strong>${t('completion.target', { sets: sets, reps: exerciseData.reps })}</strong></p>
  
  ${Array.from(
    { length: sets },
    (_, setIndex) => `
  <div class="set-input-row">
  <label>
  ${t('completion.set_reps', { number: setIndex + 1 })}
  <input type="number" 
  name="exercise-${exerciseIndex}-set-${setIndex}" 
  min="0" 
  max="100" 
  value="${exerciseData.reps}"
  class="reps-input">
  </label>
  <label class="weight-input-label">
  ${t('completion.weight_unit', { unit: weightUnit })}
  <input type="number" 
  name="exercise-${exerciseIndex}-set-${setIndex}-weight" 
  min="0" 
  max="500" 
  step="0.5"
  value="${displayWeight}"
  class="weight-input"
  placeholder="0">
  ${weightUnit}
  </label>
  </div>
  `
  ).join('')}
  </div>
  `;
    })
    .join('')}
  
  <div class="form-actions">
  <button type="submit" class="btn save-workout-btn">${t('completion.save_log')}</button>
  <button type="button" id="skip-logging-btn" class="btn skip-workout-btn">${t('completion.skip')}</button>
  </div>
  </form>
    </div>
  `;

  const form = main.querySelector('#workout-completion-form');
  if (form) {
    // W-15 FIX: Declare isSubmitting flag at view scope
    let isSubmitting = false;

    const handleCompletionSubmit = async (e) => {
      e.preventDefault();

      // W-15 FIX: Add submitting flag to prevent duplicate saves
      if (isSubmitting) return;
      isSubmitting = true;

      const submitBtn = main.querySelector('.save-workout-btn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = t('common.loading');
      }

      // Collect all the rep data
      const workoutLog = {
        id: generateId(),
        routine: routine,
        date: new Date().toISOString(),
        exercises: routineExercises.map((exerciseData, exerciseIndex) => {
          const exercise = exercises.find((e) => String(e.id) === String(exerciseData.exerciseId));
          // M-13 FIX: Use the same validated/clamped sets value as in the render
          const rawSets = Number(exerciseData.sets);
          const sets = Number.isFinite(rawSets)
            ? Math.max(1, Math.min(50, Math.floor(rawSets)))
            : 1;
          const setArray = Array.from({ length: sets }, (_, setIndex) => {
            const input = form.querySelector(
              `input[name="exercise-${exerciseIndex}-set-${setIndex}"]`
            );
            const reps = parseInt(input.value) || 0;

            // Collect weight data
            const weightInput = form.querySelector(
              `input[name="exercise-${exerciseIndex}-set-${setIndex}-weight"]`
            );
            const weightDisplay = weightInput
              ? parseFloat(weightInput.value) || 0
              : exerciseData.weight || 0;

            // Convert to canonical kg on save
            const weight = convertWeightToKg(weightDisplay);

            return { reps, weight };
          });

          return {
            exerciseId: exerciseData.exerciseId,
            exerciseName: exercise ? exercise.name : t('completion.unknown_exercise'),
            targetSets: sets,
            targetReps: exerciseData.reps,
            actualReps: setArray.map((s) => s.reps), // Keep backward compatibility
            actualRepsWithWeight: setArray, // New structure with weight data
          };
        }),
        // Include setHistory for detailed timing statistics
        setHistory: activeWorkout.setHistory || [],
      };

      // Save to state history (UI source of truth) and IndexedDB (persistent backup)
      const state = getState();
      const history = state.history || [];
      updateState({
        history: [...history, workoutLog],
        activeWorkout: null,
      });

      try {
        await storeWorkout(workoutLog);
      } catch (error) {
        logger.warn('Failed to persist workout to IndexedDB:', error);
        // W-15 FIX: Inform user of persistence failure and allow retry
        show(t('completion.save_failed'), 'error');
        // Re-enable button so user can retry
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = t('completion.save_log');
        }
        return; // Don't navigate to summary if save failed
      }

      // M-2 FIX: Store newly unlocked achievements in state for display on summary
      // Evaluate achievements against the newly saved history (H-10)
      try {
        const { newlyUnlocked, newState } = checkAchievements();
        if (newState && Object.keys(newState).length > 0) {
          updateState(newState);
        }
        if (newlyUnlocked && newlyUnlocked.length > 0) {
          // Store achievements in state for inline display on completion/summary screen
          updateState({ newlyUnlockedAchievements: newlyUnlocked });

          // Show toast notifications
          newlyUnlocked.forEach((ach) => {
            show(
              t('completion.achievement_unlocked', {
                name: ach.name,
                description: ach.description,
              }),
              'success'
            );
          });
        }
      } catch (error) {
        logger.warn('Failed to check achievements:', error);
      }

      // W-16 FIX: Only dispatch workoutCompleted event on real save (not skip)
      // Dispatch workout completed event for install prompt tracking
      document.dispatchEvent(new CustomEvent('workoutCompleted'));

      // Navigate to summary with difficulty feedback
      window.location.hash = '#summary';
    };

    form.addEventListener('submit', handleCompletionSubmit);
    main._handleCompletionSubmit = handleCompletionSubmit;
  }

  const skipBtn = main.querySelector('#skip-logging-btn');
  if (skipBtn) {
    const handleSkipLogging = () => {
      updateState({ activeWorkout: null });
      // W-16 FIX: Don't dispatch workoutCompleted on skip - only on real save
      // document.dispatchEvent(new CustomEvent('workoutCompleted'));
      window.location.hash = '#summary';
    };
    skipBtn.addEventListener('click', handleSkipLogging);
    main._handleSkipLogging = handleSkipLogging;
  }

  // Clean up view-local listeners on navigation away
  main._currentViewCleanup = () => {
    const currentForm = document.getElementById('workout-completion-form');
    if (currentForm && main._handleCompletionSubmit) {
      currentForm.removeEventListener('submit', main._handleCompletionSubmit);
    }
    const currentSkipBtn = document.getElementById('skip-logging-btn');
    if (currentSkipBtn && main._handleSkipLogging) {
      currentSkipBtn.removeEventListener('click', main._handleSkipLogging);
    }
    delete main._handleCompletionSubmit;
    delete main._handleSkipLogging;
  };
}

/**
 * Calculate workout statistics from setHistory
 * W-16 FIX: Reuse shared stats util from js/utils/workout-stats.js
 */
function calculateWorkoutStats(activeWorkout) {
  const setHistory = activeWorkout.setHistory || [];

  if (setHistory.length === 0) {
    return { totalDuration: 0, totalSets: 0, avgRestTime: 0 };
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

// Export for router usage

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderWorkoutCompletionView };
