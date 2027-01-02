// Workout workflow component for active workout view
// Handles set progression, rest timers, and workout advancement

import { getState, updateState } from '../../services/state.js';
import { workoutTimerService } from '../../services/workout-timer-service.js';
import { workoutWorkflowService } from '../../services/workout-workflow-service.js';
import { voiceCuesService } from '../../services/voice-cues-service.js';
import { feedbackService } from '../../services/feedback-service.js';
import { t } from '../../i18n.js';
import { cleanupAI } from './ai-tracking.js';

// Track when set started for duration calculation
let currentSetStartTime = null;

// Track when rest started for actual rest time calculation
let currentRestStartTime = null;

// Track if we're currently showing rest timer (to prevent re-render)
let isShowingRestTimer = false;

// C-03 FIX: Track workout phase explicitly to handle rest completion correctly
// Phases: 'set' (doing work), 'rest' (resting), 'restCompleted' (rest finished, waiting for next set)
let currentWorkoutPhase = 'set';

/**
 * Handle next set button click
 */
export async function handleNextSetClick() {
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
    // W-2 FIX: Append current set history before advancing (restCompleted branch)
    const actualRestTime = currentRestStartTime
      ? Math.floor((Date.now() - currentRestStartTime) / 1000)
      : 0;
    const setDuration = currentSetStartTime
      ? Math.floor((Date.now() - currentSetStartTime) / 1000)
      : 0;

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
    currentWorkoutPhase = 'set'; // Reset phase before advancing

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
    currentWorkoutPhase = 'set'; // C-03 FIX: Reset phase
    isShowingRestTimer = false;

    // W-3 FIX: Clear timing AFTER advanceWorkout(), not before
    advanceWorkout(currentExerciseIndex, currentSetIndex, routine);
    currentRestStartTime = null;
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
      const { isAIEnabled, stopAITracking } = await import('./ai-tracking.js');
      if (isAIEnabled()) {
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
          // W-7 FIX: Don't set setStartedAt at rest end - set it when next set actually starts
          const { activeWorkout: currentWorkout } = getState();
          if (currentWorkout) {
            updateState(
              {
                activeWorkout: {
                  ...currentWorkout,
                  phase: 'restCompleted',
                  restStartedAt: null,
                  // Remove setStartedAt - it will be set when user clicks Next Set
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
 * Reset workflow state (for fresh renders)
 */
export function resetWorkflowState() {
  currentSetStartTime = Date.now();
  currentRestStartTime = null;
  isShowingRestTimer = false;
  currentWorkoutPhase = 'set';
}

/**
 * Restore workflow state from activeWorkout (for resume support)
 */
export function restoreWorkflowState(activeWorkout) {
  if (activeWorkout) {
    currentSetStartTime = activeWorkout.setStartedAt || null;
    currentRestStartTime = activeWorkout.restStartedAt || null;
    // W-1 FIX: Don't restore terminal 'restCompleted' as active phase
    const phase = activeWorkout.phase || 'set';
    currentWorkoutPhase = phase === 'restCompleted' ? 'set' : phase;
    isShowingRestTimer = currentWorkoutPhase === 'rest';
  } else {
    resetWorkflowState();
  }
}

/**
 * Get current workflow phase
 * @deprecated This function is only used internally by workflow.js. Kept for potential external use.
 */
export function getWorkflowPhase() {
  return currentWorkoutPhase;
}

/**
 * Check if showing rest timer
 * @deprecated This function is only used internally by workflow.js and active-workout-view.js. Kept for potential external use.
 */
export function isShowingRestTimerState() {
  return isShowingRestTimer;
}
