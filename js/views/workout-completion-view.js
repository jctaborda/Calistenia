import { getState, updateState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { checkAchievements } from '../services/achievements.js';
import { show } from '../services/toast-service.js';
import { formatDuration } from '../utils/formatters.js';
import { escapeHtml } from '../utils/html-helpers.js';

export async function renderWorkoutCompletionView() {
  const main = document.getElementById('app');
  const state = getState();
  const { activeWorkout, exercises = [], history = [] } = state;
  
  if (!activeWorkout || !activeWorkout.routine) {
    main.innerHTML = renderHeader() + '<div class="card"><p>No active workout to complete.</p></div>';
    return;
  }

  const routine = activeWorkout.routine;
  
  // Calculate workout statistics from setHistory
  const workoutStats = calculateWorkoutStats(activeWorkout);
  
  // Check for new achievements after workout completion
  const { newlyUnlocked: newlyUnlockedAchievements, newState } = checkAchievements();
  
  // Apply achievement state updates
  if (newState && Object.keys(newState).length > 0) {
    updateState(newState);
  }
  
  // Show toast notifications for newly unlocked achievements
  if (newlyUnlockedAchievements && newlyUnlockedAchievements.length > 0) {
    newlyUnlockedAchievements.forEach(ach => {
  show(`🎉 Achievement Unlocked: ${ach.name}! ${ach.description}`, 'success');
    });
  }

  main.innerHTML = renderHeader() + `
    <div class="card">
  <h1>${t('completion.title')}</h1>
  <h2>${escapeHtml(routine.name)}</h2>
  
  ${workoutStats.totalDuration ? `
  <div class="workout-stats">
    <h3>📊 Workout Statistics</h3>
    <p><strong>Total Duration:</strong> ${formatDuration(workoutStats.totalDuration)}</p>
    <p><strong>Total Sets Completed:</strong> ${workoutStats.totalSets}</p>
    <p><strong>Avg Rest Time:</strong> ${formatDuration(workoutStats.avgRestTime)}</p>
  </div>
  ` : ''}
  
  <p>Great job! Now let's log the reps you actually completed for each set.</p>
  
  ${newlyUnlockedAchievements.length > 0 ? `
  <div class="achievements-unlocked">
  <h3>🎉 Achievements Unlocked!</h3>
  ${newlyUnlockedAchievements.map(ach => `
  <div class="achievement-item">
  <span class="achievement-emoji">${ach.emoji}</span>
  <div class="achievement-details">
  <strong>${ach.name}</strong>
  <p>${ach.description}</p>
  </div>
  </div>
  `).join('')}
  </div>
  ` : ''}
  
  <form id="workout-completion-form">
  ${routine.exercises.map((exerciseData, exerciseIndex) => {
  const exercise = exercises.find(e => String(e.id) === String(exerciseData.exerciseId));
  return `
  <div class="card completion-exercise-card">
  <h3>${exercise ? escapeHtml(exercise.name) : t('completion.unknown_exercise')}</h3>
  <p><strong>Target:</strong> ${exerciseData.sets} sets ✕ ${exerciseData.reps} reps</p>
  
  ${Array.from({ length: exerciseData.sets }, (_, setIndex) => `
  <div class="set-input-row">
  <label>
  Set ${setIndex + 1} - Reps completed:
  <input type="number" 
  name="exercise-${exerciseIndex}-set-${setIndex}" 
  min="0" 
  max="100" 
  value="${exerciseData.reps}"
  class="reps-input">
  </label>
  <label class="weight-input-label">
  Weight (kg):
  <input type="number" 
  name="exercise-${exerciseIndex}-set-${setIndex}-weight" 
  min="0" 
  max="500" 
  step="0.5"
  value="${exerciseData.weight || 0}"
  class="weight-input"
  placeholder="0">
  kg
  </label>
  </div>
  `).join('')}
  </div>
  `;
  }).join('')}
  
  <div class="form-actions">
  <button type="submit" class="btn save-workout-btn">Save Workout Log</button>
  <button type="button" id="skip-logging-btn" class="btn skip-workout-btn">${t('completion.skip')}</button>
  </div>
  </form>
    </div>
  `;

  const form = main.querySelector('#workout-completion-form');
  if (form) {
    const handleCompletionSubmit = e => {
  e.preventDefault();
  
  // Collect all the rep data
   const workoutLog = {
     routine: routine,
     date: new Date().toISOString(),
     exercises: routine.exercises.map((exerciseData, exerciseIndex) => {
  const exercise = exercises.find(e => String(e.id) === String(exerciseData.exerciseId));
  const sets = Array.from({ length: exerciseData.sets }, (_, setIndex) => {
  const input = form.querySelector(`input[name="exercise-${exerciseIndex}-set-${setIndex}"]`);
  const reps = parseInt(input.value) || 0;
  
  // Collect weight data
   const weightInput = form.querySelector(`input[name="exercise-${exerciseIndex}-set-${setIndex}-weight"]`);
   const weight = weightInput ? (parseFloat(weightInput.value) || 0) : (exerciseData.weight || 0);
  
  return { reps, weight };
  });
  
  return {
  exerciseId: exerciseData.exerciseId,
  exerciseName: exercise ? exercise.name : t('completion.unknown_exercise'),
  targetSets: exerciseData.sets,
  targetReps: exerciseData.reps,
  actualReps: sets.map(s => s.reps), // Keep backward compatibility
  actualRepsWithWeight: sets // New structure with weight data
  };
  }),
  // Include setHistory for detailed timing statistics
  setHistory: activeWorkout.setHistory || []
  };
  
  // Save to history
  const state = getState();
  const history = state.history || [];
  updateState({
    history: [...history, workoutLog],
    activeWorkout: null
  });
  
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
    totalRestTime
  };
}

// Export for router usage


// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderWorkoutCompletionView };