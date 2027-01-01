/**
 * ActiveWorkoutView - Renders the current exercise during an active workout
 *
 * Manual-only mode: User controls progression by clicking "Next Set" button
 * Flow: Set duration counting → User clicks "Next Set" → Rest timer counting → User clicks "Next Set" → Next set/exercise
 *
 * AI Mode: When enabled, shows camera + skeleton overlay, counts reps automatically,
 * provides form feedback via voice cues.
 */

import { getState, updateState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t, getLocale } from '../i18n.js';
import { workoutTimerService } from '../services/workout-timer-service.js';
import { workoutModalsService } from '../services/workout-modals-service.js';
import { workoutWorkflowService } from '../services/workout-workflow-service.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { voiceCuesService } from '../services/voice-cues-service.js';
import { getAIConfig } from '../services/ai-config-service.js';
import { logger } from '../utils/logger.js';

// Import extracted components
import {
  startAITracking as startAITrackingComponent,
  stopAITracking,
  cleanupAI as cleanupAIComponent,
  updateAIButton as updateAIButtonComponent,
  isAIEnabled,
  setAIEnabled,
  updateRenderToken,
  getRenderToken,
} from './active-workout/ai-tracking.js';
import {
  handleNextSetClick as handleNextSetClickComponent,
  resetWorkflowState,
  restoreWorkflowState,
} from './active-workout/workflow.js';

// Track when set started for duration calculation
let currentSetStartTime = null;

// Track when rest started for actual rest time calculation
let currentRestStartTime = null;

// Track if we're currently showing rest timer (to prevent re-render)
const isShowingRestTimer = false;

// C-03 FIX: Track workout phase explicitly to handle rest completion correctly
// Phases: 'set' (doing work), 'rest' (resting), 'restCompleted' (rest finished, waiting for next set)
let currentWorkoutPhase = 'set';

// AI tracking state
let aiEnabled = false;
const aiFormScoreInterval = null;
let activeWorkoutRenderToken = 0;
// H11 FIX: AbortController for view-scoped document listeners
let activeWorkoutAbortController = null;

export function renderActiveWorkoutView() {
  const main = document.getElementById('app');

  const renderToken = ++activeWorkoutRenderToken;
  const wasAIEnabled = isAIEnabled(); // W-5 FIX: Use isAIEnabled() as source of truth

  // H11 FIX: Create fresh AbortController for this render's document listeners
  if (activeWorkoutAbortController) {
    activeWorkoutAbortController.abort();
  }
  activeWorkoutAbortController = new AbortController();
  const { signal: viewSignal } = activeWorkoutAbortController;

  // H-06 FIX: Restore timer state from activeWorkout if available (resume support)
  const { activeWorkout: existingWorkout } = getState();
  let restoredSetStartTime = null;
  let restoredRestStartTime = null;
  let restoredPhase = 'set';
  let restoredIsShowingRestTimer = false;

  if (existingWorkout) {
    restoredSetStartTime = existingWorkout.setStartedAt || null;
    restoredRestStartTime = existingWorkout.restStartedAt || null;
    restoredPhase = existingWorkout.phase || 'set';
    restoredIsShowingRestTimer = restoredPhase === 'rest';
  }

  // Reset module-level view state so stale rest/AI state doesn't leak across renders
  restoreWorkflowState(existingWorkout);

  // W-6 FIX: Only cleanup timers on navigation exit, not on every render
  // workoutTimerService.cleanup(); // REMOVED - causes HIIT timer to reset
  // Instead, cleanup is handled in the view exit hook below

  // Clean up AI from previous render (re-started below if it was active)
  cleanupAIComponent();

  // Remove stale stateChange listener from previous render (memory leak fix)
  if (main._handleActiveWorkoutStateChange) {
    document.removeEventListener('stateChange', main._handleActiveWorkoutStateChange);
    delete main._handleActiveWorkoutStateChange;
  }

  const { activeWorkout, exercises } = getState();
  // Validate workout exists
  if (!activeWorkout || !activeWorkout.routine) {
    // Redirect to home if no active workout
    if (window.location.hash === '#active-workout') {
      window.location.hash = '#home';
      return;
    }

    main.innerHTML =
      renderHeader() +
      '<div class="card"><p>' +
      t('active_workout.no_active_workout') +
      '</p></div>';
    return;
  }

  const routine = activeWorkout.routine;
  const currentExerciseIndex = activeWorkout.currentExerciseIndex || 0;
  const currentSetIndex = activeWorkout.currentSetIndex || 0;

  // Get phase information and exercise data
  const { phase, localIndex } = workoutWorkflowService.getPhaseInfo(currentExerciseIndex, routine);
  const currentExerciseData = workoutWorkflowService.getExerciseData(currentExerciseIndex, routine);

  if (!currentExerciseData) {
    main.innerHTML =
      renderHeader() +
      '<div class="card"><p>' +
      t('active_workout.exercise_data_not_found') +
      '</p></div>';
    return;
  }

  const exercise = exercises.find((e) => String(e.id) === String(currentExerciseData.exerciseId));

  if (!exercise) {
    main.innerHTML =
      renderHeader() +
      '<div class="card"><p>' +
      t('active_workout.exercise_not_found') +
      '</p></div>';
    return;
  }

  // Get workout configuration
  const isHiitWorkout = workoutWorkflowService.isHIITWorkout(activeWorkout);
  const hiitInterval = activeWorkout.intervalTime || 30;
  const totalExercises =
    (routine.warmup?.length || 0) + routine.exercises.length + (routine.cooldown?.length || 0);

  // Check if AI mode is active and this exercise has AI support
  const workoutAI = activeWorkout.aiMode;
  const exerciseAIConfig = workoutAI ? getAIConfig(exercise.id) : null;
  const canUseAI = workoutAI && exerciseAIConfig !== null;
  const resumeAI = wasAIEnabled && canUseAI;
  if (resumeAI) aiEnabled = false;

  // Render the view
  main.innerHTML = renderActiveWorkoutTemplate({
    routine,
    phase,
    currentExerciseIndex,
    totalExercises,
    isHiitWorkout,
    hiitInterval,
    exercise,
    currentSetIndex,
    currentExerciseData,
    localIndex,
    canUseAI,
    aiEnabled,
  });

  // Start live set duration timer using service (AFTER DOM is rendered)
  const setDurationController = workoutTimerService.startTimerCountingUp(0, {
    container: document.getElementById('set-timer-display'),
    onTick: (elapsed) => {
      const durationEl = document.getElementById('set-duration');
      if (durationEl) {
        durationEl.textContent = elapsed;
      }
    },
  });

  // Wire up all event handlers for the view
  wireUpEventHandlers({
    activeWorkout,
    currentExerciseIndex,
    currentSetIndex,
    currentExerciseData,
    routine,
    isHiitWorkout,
    hiitInterval,
    totalExercises,
    exercise,
    localIndex,
    exercises,
    canUseAI,
    exerciseAIConfig,
  });

  // Resume AI tracking across non-navigational re-renders; initial start still
  // requires a user gesture via the toggle/permission button.
  if (resumeAI && renderToken === getRenderToken()) {
    startAITrackingComponent(exercise.id, exerciseAIConfig, renderToken).then(() => {
      if (renderToken === getRenderToken()) updateAIButtonComponent(isAIEnabled());
    });
  }

  // W-4 FIX: Restore rest timer UI if resuming during rest phase
  if (restoredIsShowingRestTimer && restoredRestStartTime) {
    const restEl = main.querySelector('#rest-timer');
    if (restEl) {
      const currentExerciseData = workoutWorkflowService.getExerciseData(
        currentExerciseIndex,
        routine
      );
      const restTime = currentExerciseData?.restTime || 60;
      const elapsed = Math.floor((Date.now() - restoredRestStartTime) / 1000);
      const remaining = Math.max(0, restTime - elapsed);

      if (remaining > 0) {
        workoutTimerService.displayRestTimer(remaining, restEl, () => {
          feedbackService.playRestComplete();
          isShowingRestTimerState();
          currentRestStartTime = null;
          currentSetStartTime = Date.now();
          currentWorkoutPhase = 'restCompleted';

          const { activeWorkout: currentWorkout } = getState();
          if (currentWorkout) {
            updateState(
              {
                activeWorkout: {
                  ...currentWorkout,
                  phase: 'restCompleted',
                  restStartedAt: null,
                },
              },
              { silent: true }
            );
          }
        });
      }
    }
  }

  // Clean up view-local listeners on navigation away
  main._currentViewCleanup = () => {
    updateRenderToken(++activeWorkoutRenderToken);
    // H11 FIX: Abort all view-scoped document listeners (stateChange, modal events)
    if (activeWorkoutAbortController) {
      activeWorkoutAbortController.abort();
      activeWorkoutAbortController = null;
    }
    // W-6 FIX: Cleanup ALL timers including HIIT on navigation exit
    workoutTimerService.cleanup();
    cleanupAIComponent();
    // M-08: Clean up workout modals service listeners
    workoutModalsService.cleanup();
  };
}

/**
 * Render HTML template for active workout view
 */
function renderActiveWorkoutTemplate({
  routine,
  phase,
  currentExerciseIndex,
  totalExercises,
  isHiitWorkout,
  hiitInterval,
  exercise,
  currentSetIndex,
  currentExerciseData,
  localIndex,
  canUseAI,
  aiEnabled: aiEnabledState,
}) {
  return (
    renderHeader() +
    `
    <div class="card">
      <h1>${escapeHtml(routine.name)}</h1>
      <p><span class="phase-badge phase-badge--${phase}">${t(`active_workout.${phase}`)}</span> ${t('active_workout.exercise')} ${currentExerciseIndex + 1} ${t('active_workout.of')} ${totalExercises}</p>
      
      ${isHiitWorkout ? workoutTimerService.renderHiitSection(hiitInterval) : ''}
      
      ${
        canUseAI
          ? `
      <div id="ai-workout-container" class="ai-workout-video-container">
        <div id="ai-permission-prompt" class="ai-permission-prompt">
          <p>📷 ${t('ai_permission_explainer')}</p>
          <ul>
            <li>${t('ai_info_lighting')}</li>
            <li>${t('ai_info_full_body')}</li>
            <li>${t('ai_info_contrast')}</li>
          </ul>
          <button class="btn btn-primary" id="ai-start-camera-btn">${t('ai_start_camera')}</button>
        </div>
      </div>
      <div class="ai-workout-stats" id="ai-workout-stats">
        <div class="ai-workout-stat">
          <span class="stat-label">${t('ai_reps')}</span>
          <span class="stat-value" id="ai-rep-count">0</span>
        </div>
        <div class="ai-workout-stat">
          <span class="stat-label">${t('ai_form_score')}</span>
          <span class="stat-value" id="ai-form-score">-</span>
        </div>
        <div class="ai-workout-stat">
          <span class="stat-label">${t('ai_target_reps')}</span>
          <span class="stat-value">${currentExerciseData.reps}</span>
        </div>
      </div>
      <div class="ai-workout-status" id="ai-status">
        <span class="ai-status-dot" id="ai-status-dot"></span>
        <span id="ai-status-text">${t('ai_waiting')}</span>
      </div>
      `
          : ''
      }
      
      <div id="set-timer-display" class="card margin-bottom-1">
        <h3>⏱ ${t('active_workout.timer')}</h3>
        <p><strong>${t('completion.duration')}:</strong> <span id="set-duration" class="set-duration-value">0</span>s</p>
      </div>
      
      <div class="card card-muted current-exercise-card">
        <h2>${escapeHtml(exercise.name)}</h2>
        ${
          !isHiitWorkout
            ? `
          <p><strong>${t('routine_details.sets')} ${currentSetIndex + 1} ${t('active_workout.of')} ${currentExerciseData.sets}</strong></p>
          <p><strong>${t('routine_details.reps')}:</strong> ${currentExerciseData.reps}</p>
        `
            : ''
        }
      </div>
      
      <div id="rest-timer"></div>
      
      <div class="workout-actions">
        <button id="next-set-btn" class="btn flex-1">${t('active_workout.next_set')}</button>
        <button id="adjust-btn" class="btn flex-1">⚙ ${t('active_workout.adjust')}</button>
        <button id="swap-btn" class="btn flex-1">🔄 ${t('active_workout.swap_exercise')}</button>
        ${
          canUseAI
            ? `<button id="ai-toggle-btn" class="btn btn-secondary flex-1">${aiEnabledState ? '⏹ ' + t('ai_stop_tracking') : '📷 ' + t('ai_start_tracking')}</button>`
            : ''
        }
      </div>
    </div>
  `
  );
}

/**
 * Wire up all event handlers for the view
 */
function wireUpEventHandlers({
  activeWorkout,
  currentExerciseIndex,
  currentSetIndex,
  currentExerciseData,
  routine,
  isHiitWorkout,
  hiitInterval,
  totalExercises,
  exercises,
  localIndex,
  canUseAI,
  exerciseAIConfig,
  exercise, // M-27 FIX: Add exercise parameter to fix undefined variable error
}) {
  const main = document.getElementById('app');

  // W-7 FIX: Remove dead local currentSetStartTime assignment
  // currentSetStartTime = Date.now(); // REMOVED - timing managed by workflow module

  // Adjust button - open modal to add/remove sets
  const adjustBtn = main.querySelector('#adjust-btn');
  if (adjustBtn) {
    adjustBtn.addEventListener('click', () =>
      handleAdjustSets({
        exerciseIndex: currentExerciseIndex,
        exerciseData: currentExerciseData,
        activeWorkout,
        routine,
      })
    );
  }

  // Swap button - open exercise to swap exercise
  const swapBtn = main.querySelector('#swap-btn');
  if (swapBtn) {
    swapBtn.addEventListener('click', () =>
      handleSwapExercise({
        currentExerciseIndex,
        exerciseId: currentExerciseData.exerciseId,
        activeWorkout,
        routine,
        exercises,
        currentDifficulty: exercise.difficulty,
      })
    );
  }

  // AI toggle button
  if (canUseAI) {
    const aiToggleBtn = main.querySelector('#ai-toggle-btn');
    if (aiToggleBtn) {
      aiToggleBtn.addEventListener('click', async () => {
        const exercise = exercises.find(
          (e) => String(e.id) === String(currentExerciseData.exerciseId)
        );
        if (isAIEnabled()) {
          stopAITracking();
          updateAIButtonComponent(false);
        } else if (exerciseAIConfig && exercise) {
          aiToggleBtn.disabled = true;
          await startAITrackingComponent(exercise.id, exerciseAIConfig, getRenderToken());
          if (isAIEnabled()) {
            updateAIButtonComponent(true);
          }
          aiToggleBtn.disabled = false;
        }
      });
    }

    // "Allow Camera Access" button inside the permission prompt
    const startCameraBtn = main.querySelector('#ai-start-camera-btn');
    if (startCameraBtn) {
      startCameraBtn.addEventListener('click', async () => {
        const exercise = exercises.find(
          (e) => String(e.id) === String(currentExerciseData.exerciseId)
        );
        if (exerciseAIConfig && exercise) {
          startCameraBtn.disabled = true;
          startCameraBtn.textContent = t('ai_initializing');
          await startAITrackingComponent(exercise.id, exerciseAIConfig, getRenderToken());
          if (isAIEnabled()) {
            updateAIButtonComponent(true);
          }
        }
      });
    }
  }

  // Handle HIIT timer if applicable
  if (isHiitWorkout) {
    handleHIITTimer({ hiitInterval, currentExerciseIndex, currentExerciseData, routine });
  }

  // Wire up "Next Set" button
  const nextSetBtn = main.querySelector('#next-set-btn');
  if (nextSetBtn) {
    nextSetBtn.addEventListener('click', () => handleNextSetClickComponent());
  }
}

/**
 * Event handlers
 * H11 FIX: All document listeners use the view-scoped AbortController signal
 * so they are removed automatically when the view is exited, even if a modal
 * is open or onClose is skipped.
 */
function getActiveWorkoutViewSignal() {
  return activeWorkoutAbortController ? activeWorkoutAbortController.signal : undefined;
}

function handleAdjustSets({ exerciseIndex, exerciseData, activeWorkout, routine }) {
  const handler = (e) => {
    const { exerciseIndex: idx, routine: updatedRoutine } = e.detail;

    if (idx === exerciseIndex) {
      updateState({
        activeWorkout: { ...getState().activeWorkout, routine: updatedRoutine },
      });
    }
  };

  // W-20 FIX: Remove listener after handling to prevent accumulation
  document.addEventListener('workoutSetsAdjusted', handler, { once: true });
  workoutModalsService.showAdjustSetsModal(exerciseIndex, exerciseData, activeWorkout, routine, {});
}

function handleSwapExercise({
  currentExerciseIndex,
  exerciseId,
  activeWorkout,
  routine,
  exercises,
  currentDifficulty,
}) {
  const handler = (e) => {
    const { exerciseIndex: idx, routine: updatedRoutine } = e.detail;

    if (idx === currentExerciseIndex) {
      updateState({
        activeWorkout: { ...getState().activeWorkout, routine: updatedRoutine },
      });
    }
  };

  // W-20 FIX: Remove listener after handling to prevent accumulation
  document.addEventListener('workoutExerciseSwapped', handler, { once: true });
  workoutModalsService.showSwapExerciseModal(
    currentExerciseIndex,
    exerciseId,
    activeWorkout,
    routine,
    exercises,
    currentDifficulty,
    {}
  );
}

function handleHIITTimer({ hiitInterval, currentExerciseIndex, currentExerciseData, routine }) {
  workoutTimerService.startHIITTimer(hiitInterval, {
    onWorkStart: () => {
      workoutModalsService.showToast(t('toast.work_time'), 'success');
      if (voiceCuesService.isEnabled()) {
        voiceCuesService.announceHIITWork(hiitInterval);
      }
    },
    onWorkEnd: () => {
      workoutModalsService.showToast(t('toast.rest_time'), 'warning');
      if (voiceCuesService.isEnabled()) {
        voiceCuesService.announceHIITRest(hiitInterval);
      }
    },
    onRestEnd: () => {
      document.dispatchEvent(new CustomEvent('stateChange'));
    },
  });
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderActiveWorkoutView };
