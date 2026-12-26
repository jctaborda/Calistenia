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
import { feedbackService } from '../services/feedback-service.js';
import { show } from '../services/toast-service.js';
import { aiFormService } from '../services/ai-form-service.js';
import { aiFeedbackOverlay } from '../components/ai-feedback-overlay.js';
import { getAIConfig } from '../services/ai-config-service.js';
import { logger } from '../utils/logger.js';

// Track when set started for duration calculation
let currentSetStartTime = null;

// Track when rest started for actual rest time calculation
let currentRestStartTime = null;

// Track if we're currently showing rest timer (to prevent re-render)
let isShowingRestTimer = false;

// C-03 FIX: Track workout phase explicitly to handle rest completion correctly
// Phases: 'set' (doing work), 'rest' (resting), 'restCompleted' (rest finished, waiting for next set)
let currentWorkoutPhase = 'set';

// AI tracking state
let aiEnabled = false;
let aiFormScoreInterval = null;
let activeWorkoutRenderToken = 0;
// H11 FIX: AbortController for view-scoped document listeners
let activeWorkoutAbortController = null;

export function renderActiveWorkoutView() {
  const main = document.getElementById('app');

  const renderToken = ++activeWorkoutRenderToken;
  const wasAIEnabled = aiEnabled;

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
  currentSetStartTime = restoredSetStartTime;
  currentRestStartTime = restoredRestStartTime;
  isShowingRestTimer = restoredIsShowingRestTimer;
  currentWorkoutPhase = restoredPhase; // C-03 FIX: Reset phase on render

  // Clean up any stale timers from previous render before starting new ones
  workoutTimerService.cleanup();

  // Clean up AI from previous render (re-started below if it was active)
  cleanupAI();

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
  if (resumeAI && renderToken === activeWorkoutRenderToken) {
    startAITracking(exercise.id, exerciseAIConfig).then(() => {
      if (renderToken === activeWorkoutRenderToken) updateAIButton(aiEnabled);
    });
  }

  // Bind state change event listener (with cleanup)
  const handleActiveWorkoutStateChange = () => {
    // Don't re-render if we're currently showing rest timer
    if (isShowingRestTimer) {
      return;
    }

    if (window.location.hash === '#active-workout') {
      renderActiveWorkoutView();
    } else {
      // Cleanup all timers when leaving active workout view
      workoutTimerService.cleanup();
      cleanupAI();
    }
  };

  // H11 FIX: Use AbortController signal for automatic cleanup on view exit
  document.addEventListener('stateChange', handleActiveWorkoutStateChange, { signal: viewSignal });

  // Register router-exit hook so timers and AI camera are stopped when navigating away
  main._currentViewCleanup = () => {
    activeWorkoutRenderToken++;
    // H11 FIX: Abort all view-scoped document listeners (stateChange, modal events)
    if (activeWorkoutAbortController) {
      activeWorkoutAbortController.abort();
      activeWorkoutAbortController = null;
    }
    workoutTimerService.cleanup();
    cleanupAI();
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

  // Track set start time when view renders
  currentSetStartTime = Date.now();

  // Adjust button - open modal to add/remove sets
  const adjustBtn = main.querySelector('#adjust-btn');
  if (adjustBtn) {
    adjustBtn.addEventListener('click', () =>
      handleAdjustSets({
        exerciseIndex: currentExerciseIndex,
        exerciseData: currentExerciseData,
        activeWorkout,
        routine,
      }),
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
      }),
    );
  }

  // AI toggle button
  if (canUseAI) {
    const aiToggleBtn = main.querySelector('#ai-toggle-btn');
    if (aiToggleBtn) {
      aiToggleBtn.addEventListener('click', async () => {
        const exercise = exercises.find(
          (e) => String(e.id) === String(currentExerciseData.exerciseId),
        );
        if (aiEnabled) {
          stopAITracking();
          updateAIButton(false);
        } else if (exerciseAIConfig && exercise) {
          aiToggleBtn.disabled = true;
          await startAITracking(exercise.id, exerciseAIConfig);
          if (aiEnabled) {
            updateAIButton(true);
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
          (e) => String(e.id) === String(currentExerciseData.exerciseId),
        );
        if (exerciseAIConfig && exercise) {
          startCameraBtn.disabled = true;
          startCameraBtn.textContent = t('ai_initializing');
          await startAITracking(exercise.id, exerciseAIConfig);
          if (aiEnabled) {
            updateAIButton(true);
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
    nextSetBtn.addEventListener('click', () => handleNextSetClick());
  }
}

/**
 * Handle next set button click
 */
function handleNextSetClick() {
  const { activeWorkout, exercises } = getState();
  const currentExerciseIndex = activeWorkout.currentExerciseIndex || 0;
  const currentSetIndex = activeWorkout.currentSetIndex || 0;
  const routine = activeWorkout.routine;

  const { phase, localIndex } = workoutWorkflowService.getPhaseInfo(currentExerciseIndex, routine);
  const currentExerciseData = workoutWorkflowService.getExerciseData(currentExerciseIndex, routine);

  if (!currentExerciseData) return;

  const main = document.getElementById('app');

  // C-03 FIX: Handle rest completed phase - advance to next set/exercise
  if (currentWorkoutPhase === 'restCompleted') {
    // Rest has completed naturally, now advance the workout
    currentWorkoutPhase = 'set'; // Reset phase before advancing
    isShowingRestTimer = false;
    currentRestStartTime = null;

    advanceWorkout(currentExerciseIndex, currentSetIndex, routine);
    return;
  }

  // Use explicit state (locale-independent) to detect the rest phase (H-02)
  if (isShowingRestTimer && currentWorkoutPhase === 'rest') {
    // User clicked during rest timer - save actual rest time and advance
    const actualRestTime = currentRestStartTime
      ? Math.floor((Date.now() - currentRestStartTime) / 1000)
      : 0;

    const setDuration = currentSetStartTime
      ? Math.floor((Date.now() - currentSetStartTime) / 1000)
      : 0;

    // H-06 FIX: Persist phase and timing data in activeWorkout for resume support
    const updatedActiveWorkout = {
      ...activeWorkout,
      phase: 'set', // Reset to set phase after rest
      restStartedAt: null,
      setStartedAt: Date.now(), // Mark new set start time
      setHistory: [
        ...(activeWorkout.setHistory || []),
        {
          exerciseIndex: currentExerciseIndex,
          setIndex: currentSetIndex,
          completedAt: Date.now(),
          duration: setDuration,
          restTime: currentExerciseData.restTime || 60,
          actualRestTime: actualRestTime,
        },
      ],
    };

    updateState({ activeWorkout: updatedActiveWorkout }, { silent: true });
    currentRestStartTime = null;
    isShowingRestTimer = false;
    currentWorkoutPhase = 'set'; // C-03 FIX: Reset phase

    advanceWorkout(currentExerciseIndex, currentSetIndex, routine);
  } else {
    // User clicked after set duration
    const totalExercises =
      (routine.warmup?.length || 0) + routine.exercises.length + (routine.cooldown?.length || 0);
    const isLastExercise = currentExerciseIndex >= totalExercises - 1;
    const isLastSet = currentSetIndex >= currentExerciseData.sets - 1;

    if (isLastExercise && isLastSet) {
      const setDuration = currentSetStartTime
        ? Math.floor((Date.now() - currentSetStartTime) / 1000)
        : 0;

      const updatedActiveWorkout = {
        ...activeWorkout,
        setHistory: [
          ...(activeWorkout.setHistory || []),
          {
            exerciseIndex: currentExerciseIndex,
            setIndex: currentSetIndex,
            completedAt: Date.now(),
            duration: setDuration,
            restTime: 0,
            actualRestTime: 0,
          },
        ],
      };

      updateState({ activeWorkout: updatedActiveWorkout }, { silent: true });
      cleanupAI();
      window.location.hash = '#workout-completion';
    } else {
      // Show rest timer
      const restTime = currentExerciseData.restTime || 60;

      const setDurationDisplay = main.querySelector('#set-timer-display');
      if (setDurationDisplay) {
        setDurationDisplay.style.display = 'none';
      }

      const currExEl = main.querySelector('.current-exercise-card');
      if (currExEl) {
        currExEl.style.display = 'none';
      }

      // Pause AI during rest
      if (aiEnabled) {
        stopAITracking();
      }

      const restEl = main.querySelector('#rest-timer');
      if (restEl) {
        currentRestStartTime = Date.now();
        isShowingRestTimer = true;
        currentWorkoutPhase = 'rest'; // C-03 FIX: Set phase to 'rest'

        // H-06 FIX: Persist rest phase and start time for resume support
        const updatedActiveWorkout = {
          ...activeWorkout,
          phase: 'rest',
          restStartedAt: currentRestStartTime,
        };
        updateState({ activeWorkout: updatedActiveWorkout }, { silent: true });

        workoutTimerService.displayRestTimer(restTime, restEl, () => {
          feedbackService.playRestComplete();
          // C-03 FIX: Rest has elapsed naturally - mark phase as completed
          // The next click will advance the workout instead of restarting rest
          isShowingRestTimer = false;
          currentRestStartTime = null;
          currentSetStartTime = Date.now();
          currentWorkoutPhase = 'restCompleted'; // C-03 FIX: Mark rest as completed

          // H-06 FIX: Update persisted state when rest completes
          const { activeWorkout: currentWorkout } = getState();
          if (currentWorkout) {
            updateState(
              {
                activeWorkout: {
                  ...currentWorkout,
                  phase: 'restCompleted',
                  restStartedAt: null,
                  setStartedAt: Date.now(),
                },
              },
              { silent: true },
            );
          }
        });
      }

    }
  }
}

/**
 * Return a new setHistory array with the last entry's actualRestTime updated.
 */
function withActualRestTime(activeWorkout, actualRestTime) {
  const setHistory = [...(activeWorkout.setHistory || [])];
  if (setHistory.length > 0) {
    const lastIndex = setHistory.length - 1;
    setHistory[lastIndex] = { ...setHistory[lastIndex], actualRestTime };
  }
  return setHistory;
}

/**
 * Advance workout to next set or exercise
 */
function advanceWorkout(currentExerciseIndex, currentSetIndex, routine) {
  const { exercises } = getState();
  const result = workoutWorkflowService.completeSet(
    getState().activeWorkout,
    currentExerciseIndex,
    currentSetIndex,
    workoutWorkflowService.getExerciseData(currentExerciseIndex, routine),
    routine,
  );

  const { activeWorkout } = getState();
  const actualRestTime = currentRestStartTime
    ? Math.floor((Date.now() - currentRestStartTime) / 1000)
    : 0;
  const updatedHistory = withActualRestTime(activeWorkout, actualRestTime);

  if (result.action === 'complete_workout') {
    updateState(
      { activeWorkout: { ...activeWorkout, setHistory: updatedHistory } },
      { silent: true },
    );
    currentRestStartTime = null;
    isShowingRestTimer = false;
    cleanupAI();
    window.location.hash = '#workout-completion';
  } else if (result.action === 'next_exercise') {
    updateState(
      { activeWorkout: { ...result.newState, setHistory: updatedHistory } },
      { silent: true },
    );
    currentRestStartTime = null;
    isShowingRestTimer = false;

    const nextExerciseData = workoutWorkflowService.getExerciseData(
      result.newState.currentExerciseIndex,
      routine,
    );
    if (nextExerciseData) {
      const nextExercise = exercises.find(
        (e) => String(e.id) === String(nextExerciseData.exerciseId),
      );
      if (nextExercise && voiceCuesService.isEnabled()) {
        voiceCuesService.announceNextExercise(nextExercise.name);
      }
    }

    // Re-render the workout UI (state was already updated silently above)
    document.dispatchEvent(new CustomEvent('stateChange'));
  } else {
    updateState(
      { activeWorkout: { ...result.newState, setHistory: updatedHistory } },
      { silent: true },
    );
    currentRestStartTime = null;
    isShowingRestTimer = false;

    // Re-render the workout UI (state was already updated silently above)
    document.dispatchEvent(new CustomEvent('stateChange'));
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

  // H11 FIX: Register with view-scoped signal so the listener is removed on
  // view exit regardless of whether the modal's onClose fires.
  document.addEventListener('workoutSetsAdjusted', handler, {
    signal: getActiveWorkoutViewSignal(),
  });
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

  // H11 FIX: Register with view-scoped signal so the listener is removed on
  // view exit regardless of whether the modal's onClose fires.
  document.addEventListener('workoutExerciseSwapped', handler, {
    signal: getActiveWorkoutViewSignal(),
  });
  workoutModalsService.showSwapExerciseModal(
    currentExerciseIndex,
    exerciseId,
    activeWorkout,
    routine,
    exercises,
    currentDifficulty,
    {},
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

// ==================== AI TRACKING ====================

/**
 * Start AI tracking for the current exercise
 */
async function startAITracking(exerciseId, aiConfig) {
  const startToken = activeWorkoutRenderToken;
  const container = document.getElementById('ai-workout-container');
  const promptEl = document.getElementById('ai-permission-prompt');

  // Replace permission prompt with loading spinner
  if (promptEl) {
    promptEl.outerHTML = `
      <div class="ai-loading" id="ai-loading">
        <div class="spinner"></div>
        <span>${t('ai_initializing')}</span>
      </div>`;
  }

  try {
    const loadingEl = document.getElementById('ai-loading');
    if (loadingEl) loadingEl.style.display = 'flex';

    await aiFeedbackOverlay.init('ai-workout-container');

    const { video } = await aiFormService.start({
      exerciseId: String(exerciseId),
      aiConfig,
      mode: 'reps',
      facingMode: 'user',
      resolution: { width: 320, height: 240 },
    });

    // Cancelled by navigation/re-render while camera was initializing
    if (startToken !== activeWorkoutRenderToken) {
      aiFormService.stop();
      aiFeedbackOverlay.destroy();
      return;
    }

    aiFeedbackOverlay.setVideo(video);
    aiEnabled = true;

    // Hide loading
    if (loadingEl) loadingEl.style.display = 'none';

    // Pose callback
    aiFormService.setPoseCallback((data) => {
      aiFeedbackOverlay.setPoseData(data);
      const statusDot = document.getElementById('ai-status-dot');
      const statusText = document.getElementById('ai-status-text');
      if (statusDot && statusText) {
        if (data.isValid) {
          statusDot.className = 'ai-status-dot ai-status-active';
          statusText.textContent = t('ai_tracking_active');
        } else {
          statusDot.className = 'ai-status-dot ai-status-lost';
          statusText.textContent = t('ai_tracking_lost');
        }
      }
    });

    // Rep callback (H-06: auto-advance at most once per set)
    let lastAutoAdvancedSetKey = null;
    aiFormService.setRepCallback((count, meta) => {
      const repEl = document.getElementById('ai-rep-count');
      if (repEl) repEl.textContent = count;

      // Voice cues for rep announcements
      const voiceEvery = aiConfig?.voiceCues?.announceEvery || 5;
      if (aiConfig?.voiceCues?.announceReps && count > 0 && count % voiceEvery === 0) {
        voiceCuesService.speak(t('ai_rep_count', { count }));
      }

      // Check if target reps reached
      const { activeWorkout } = getState();
      if (!activeWorkout) return;
      const currentExerciseIndex = activeWorkout.currentExerciseIndex || 0;
      const currentSetIndex = activeWorkout.currentSetIndex || 0;
      const routine = activeWorkout.routine;
      const exerciseData = workoutWorkflowService.getExerciseData(currentExerciseIndex, routine);
      if (exerciseData && count >= exerciseData.reps) {
        const setKey = `${currentExerciseIndex}:${currentSetIndex}`;
        if (lastAutoAdvancedSetKey === setKey) return;
        lastAutoAdvancedSetKey = setKey;
        show(t('ai_target_reached', { count }), 'success');
        // Auto-advance: trigger the next set click
        const nextBtn = document.getElementById('next-set-btn');
        if (nextBtn) nextBtn.click();
      }
    });

    // Form callback
    aiFormService.setFormCallback((violation) => {
      // M-26 FIX: Use getLocale() helper instead of direct localStorage access
      const locale = getLocale();
      const msg = violation[`message_${locale}`] || violation.message_en || violation.message || '';
      show(msg, 'warning');

      if (aiConfig?.voiceCues?.announceForm) {
        voiceCuesService.speak(msg);
      }

      aiFeedbackOverlay.setViolations([violation]);
    });

    // Form score polling
    aiFormScoreInterval = setInterval(() => {
      const stats = aiFormService.getStats();
      const scoreEl = document.getElementById('ai-form-score');
      if (scoreEl) {
        scoreEl.textContent = stats.avgFormScore > 0 ? `${stats.avgFormScore}%` : '-';
      }
      aiFeedbackOverlay.setFormScore(stats.avgFormScore);
    }, 500);
  } catch (error) {
    logger.error('[ActiveWorkout] AI tracking failed:', error);
    aiEnabled = false;

    // Determine user-friendly error message based on error type
    let errorMsg = t('ai_camera_error');
    const msg = error.message || '';
    if (error.name === 'NotAllowedError' || msg.includes('permission') || msg.includes('denied')) {
      errorMsg = t('ai_camera_not_allowed');
    } else if (error.name === 'NotFoundError' || msg.includes('No video devices')) {
      errorMsg = t('ai_camera_not_found');
    } else if (error.name === 'NotReadableError' || msg.includes('in use')) {
      errorMsg = t('ai_camera_in_use');
    } else if (error.name === 'MediaPipeError') {
      errorMsg = t('ai_model_load_error');
    }

    show(errorMsg, 'error');

    // Replace loading/error with a retry prompt
    if (container) {
      container.innerHTML = `
        <div class="ai-camera-error" id="ai-camera-error">
          <p>${escapeHtml(errorMsg)}</p>
          <button class="btn btn-primary" id="ai-retry-camera-btn">${t('ai_try_again')}</button>
        </div>`;

      document.getElementById('ai-retry-camera-btn').addEventListener('click', async () => {
        await startAITracking(exerciseId, aiConfig);
        if (aiEnabled) {
          updateAIButton(true);
        }
      });
    }
  }
}

/**
 * Stop AI tracking
 */
function stopAITracking() {
  if (aiFormScoreInterval) {
    clearInterval(aiFormScoreInterval);
    aiFormScoreInterval = null;
  }
  aiFormService.stop();
  aiFeedbackOverlay.destroy();
  aiEnabled = false;
}

/**
 * Clean up all AI resources
 */
function cleanupAI() {
  stopAITracking();
}

/**
 * Update the AI toggle button text
 */
function updateAIButton(isEnabled) {
  const btn = document.getElementById('ai-toggle-btn');
  if (btn) {
    btn.textContent = isEnabled ? '⏹ ' + t('ai_stop_tracking') : '📷 ' + t('ai_start_tracking');
  }
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderActiveWorkoutView };
