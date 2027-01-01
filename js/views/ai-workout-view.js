// AI Workout View - Camera feed with real-time pose detection and form feedback
import { aiFormService } from '../services/ai-form-service.js';
import { aiFeedbackOverlay } from '../components/ai-feedback-overlay.js';
import { show } from '../services/toast-service.js';
import { voiceCuesService } from '../services/voice-cues-service.js';
import { t, getLocale } from '../i18n.js';
import { getState } from '../services/state.js';
import { getAIConfig } from '../services/ai-config-service.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';

let aiViewCleanup = null;
let aiRepCallback = null;
let aiViewToken = 0;
let isRestarting = false; // W-18 FIX: Track restart-in-flight state

/**
 * W-18 FIX: Extract camera error mapping to shared function
 */
function getCameraErrorMessage(error) {
  const msg = error.message || '';
  if (error.name === 'NotAllowedError' || msg.includes('permission') || msg.includes('denied')) {
    return t('ai_camera_not_allowed');
  } else if (error.name === 'NotFoundError' || msg.includes('No video devices')) {
    return t('ai_camera_not_found');
  } else if (error.name === 'NotReadableError' || msg.includes('in use')) {
    return t('ai_camera_in_use');
  } else if (error.name === 'MediaPipeError') {
    return t('ai_model_load_error');
  }
  return t('ai_camera_error');
}

/**
 * Render AI workout view
 */
async function render(exerciseId) {
  const viewToken = ++aiViewToken;

  // Cleanup previous instance
  if (aiViewCleanup) {
    aiViewCleanup();
    aiViewCleanup = null;
  }

  // M-07/M-15: ensure voice cues are initialized on mount (guarded for tests)
  if (typeof voiceCuesService.initialize === 'function') {
    voiceCuesService.initialize();
  }

  // Check browser support
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    logger.warn('[AIWorkoutView] Camera not supported');
    // W-18 FIX: Render explicit unsupported state instead of just toast
    app.innerHTML = `
      <div class="view view-ai-workout">
        <div class="view-header">
          <h2>${t('ai_form_tracking')}</h2>
        </div>
        <div class="ai-camera-error">
          <p>${t('ai_not_supported')}</p>
          <a href="#home" class="btn btn-primary">${t('common.back')}</a>
        </div>
      </div>
    `;
    // Register cleanup for navigation
    app._currentViewCleanup = () => {
      aiViewToken++;
    };
    return;
  }

  // Get exercises from state for dropdown
  const { exercises } = getState();

  // Create view container
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="view view-ai-workout">
      <div class="view-header">
        <h2>${t('ai_form_tracking')}</h2>
        <button class="btn btn-secondary btn-small" id="ai-stop-btn">${t('ai_stop')}</button>
      </div>
      
      <div class="ai-workout-content">
        <div class="ai-exercise-selector">
          <label for="exercise-select">${t('ai_select_exercise')}:</label>
          <select id="exercise-select" class="form-select">
            <option value="">${t('ai_select_exercise_prompt')}</option>
            ${exercises.map((ex) => `<option value="${escapeHtml(String(ex.id))}">${escapeHtml(ex.name)}</option>`).join('')}
          </select>
        </div>
        
        <div id="ai-workout-container" class="ai-video-container">
          <div class="ai-permission-prompt" id="ai-permission-prompt">
            <p>📷 ${t('ai_permission_explainer')}</p>
            <ul>
              <li>${t('ai_info_lighting')}</li>
              <li>${t('ai_info_full_body')}</li>
              <li>${t('ai_info_contrast')}</li>
            </ul>
            <button class="btn btn-primary" id="ai-start-camera-btn">${t('ai_start_camera')}</button>
          </div>
        </div>
        
        <div class="ai-controls">
          <div class="ai-stats">
            <div class="stat">
              <span class="stat-label">${t('ai_reps')}</span>
              <span class="stat-value" id="ai-rep-count">0</span>
            </div>
            <div class="stat">
              <span class="stat-label">${t('ai_form_score')}</span>
              <span class="stat-value" id="ai-form-score">-</span>
            </div>
            <div class="stat">
              <span class="stat-label">${t('ai_target_reps')}</span>
              <span class="stat-value" id="ai-target-reps">-</span>
            </div>
          </div>
          
          <div class="ai-status">
            <span id="ai-status-text" class="status-indicator">${t('ai_waiting')}</span>
          </div>
          
          <div class="ai-auto-advance">
            <label class="checkbox-label">
              <input type="checkbox" id="ai-auto-advance-toggle">
              <span>${t('ai_auto_advance_enabled')}</span>
            </label>
          </div>
          
          <div class="ai-info">
            <p>${t('ai_info')}</p>
            <ul>
              <li>${t('ai_info_lighting')}</li>
              <li>${t('ai_info_full_body')}</li>
              <li>${t('ai_info_contrast')}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;

  // Register router-exit hook so camera/pose tracking stops when navigating away
  app._currentViewCleanup = () => {
    aiViewToken++;
    stopAITracking();
  };

  // Initialize exercise selector
  const exerciseSelect = document.getElementById('exercise-select');
  if (exerciseSelect) {
    // If exerciseId was passed, select it
    if (exerciseId) {
      exerciseSelect.value = exerciseId;
    }

    // Listen for exercise selection changes
    exerciseSelect.addEventListener('change', async (e) => {
      const selectedExerciseId = e.target.value;
      if (selectedExerciseId) {
        if (aiViewCleanup) {
          // Camera is already running — restart with new exercise
          // W-18 FIX: Track restart-in-flight state to prevent races
          if (isRestarting) {
            return; // Ignore change while restart is in flight
          }
          isRestarting = true;
          try {
            await restartAIWithExercise(selectedExerciseId);
          } finally {
            isRestarting = false;
          }
        } else {
          // Camera was not started — just update the target reps display
          const { exercises: allExercises } = getState();
          const exercise = allExercises.find((ex) => String(ex.id) === String(selectedExerciseId));
          const targetRepsEl = document.getElementById('ai-target-reps');
          if (targetRepsEl) {
            targetRepsEl.textContent = exercise?.reps || '-';
          }
        }
      }
    });
  }

  // Initialize overlay - wait for container to exist
  try {
    // The container needs to exist before we can initialize the overlay
    const container = document.getElementById('ai-workout-container');
    if (!container) {
      throw new Error('AI workout container not found in DOM');
    }

    aiFeedbackOverlay.init(container.id);
  } catch (overlayError) {
    logger.error('[AIWorkoutView] Overlay init failed:', overlayError);
    show(t('ai_overlay_init_failed', { error: overlayError.message }));
    return;
  }

  // Set up stop button handler
  const stopBtn = document.getElementById('ai-stop-btn');
  stopBtn.addEventListener('click', () => {
    stopAITracking();
  });

  // "Start Camera" button — requires user gesture for mobile browsers
  const startCameraBtn = document.getElementById('ai-start-camera-btn');
  if (startCameraBtn) {
    startCameraBtn.addEventListener('click', async () => {
      // W-17 FIX: Prefer current select value over route/arg exerciseId
      const exerciseToUse = exerciseSelect?.value || exerciseId;
      if (!exerciseToUse) {
        show(t('ai_select_exercise_prompt'));
        return;
      }

      const aiConfig = getAIConfig(exerciseToUse);
      if (!aiConfig) {
        show(t('ai_config_unavailable'), 'error');
        return;
      }

      startCameraBtn.disabled = true;
      startCameraBtn.textContent = t('ai_initializing');

      try {
        await startAITracking(exerciseToUse, aiConfig, viewToken);
        if (viewToken !== aiViewToken) return;
        // Remove permission prompt after successful start
        const promptEl = document.getElementById('ai-permission-prompt');
        if (promptEl) promptEl.remove();
      } catch (error) {
        logger.error('[AIWorkoutView] Failed to start:', error);

        // W-18 FIX: Extract error mapping to shared function
        const errorMsg = getCameraErrorMessage(error);
        show(errorMsg, 'error');

        const container = document.getElementById('ai-workout-container');
        if (container) {
          container.innerHTML = `
            <div class="ai-camera-error">
              <p>${errorMsg}</p>
              <button class="btn btn-primary" id="ai-retry-btn">${t('ai_try_again')}</button>
            </div>`;

          document.getElementById('ai-retry-btn').addEventListener('click', () => {
            // W-18 FIX: Use selected ID for retry, not original route exerciseId
            const selectedId = exerciseSelect?.value || exerciseId;
            render(selectedId);
          });
        }
      } finally {
        // W-18 FIX: Restore button state in finally
        startCameraBtn.disabled = false;
        startCameraBtn.textContent = t('ai_start_camera');
      }
    });
  }
}

/**
 * Restart AI tracking with a new exercise
 */
async function restartAIWithExercise(exerciseId) {
  const viewToken = aiViewToken;

  // Cleanup current tracking
  if (aiViewCleanup) {
    aiViewCleanup();
    aiViewCleanup = null;
  }

  // Remove loading overlay if exists
  const loadingEl = document.querySelector('.ai-loading');
  if (loadingEl) {
    loadingEl.remove();
  }

  // Reset UI (elements may already be gone after navigation)
  const repCountReset = document.getElementById('ai-rep-count');
  if (repCountReset) repCountReset.textContent = '0';
  const formScoreReset = document.getElementById('ai-form-score');
  if (formScoreReset) formScoreReset.textContent = '-';
  const targetRepsReset = document.getElementById('ai-target-reps');
  if (targetRepsReset) targetRepsReset.textContent = '-';
  if (viewToken !== aiViewToken) return;

  const aiConfig = getAIConfig(exerciseId);
  if (!aiConfig) {
    show(t('ai_config_unavailable'), 'error');
    return;
  }

  // Start new tracking
  try {
    const cleanup = await startAITracking(exerciseId, aiConfig, viewToken);
    if (viewToken !== aiViewToken) {
      cleanup();
      return;
    }
    aiViewCleanup = cleanup;
  } catch (error) {
    logger.error('[AIWorkoutView] Failed to restart:', error);

    // W-18 FIX: Use shared error mapping function
    const errorMsg = getCameraErrorMessage(error);
    show(errorMsg, 'error');
  }
}

/**
 * Start AI pose tracking
 */
async function startAITracking(exerciseId, aiConfig = null, viewToken = aiViewToken) {
  const statusText = document.getElementById('ai-status-text');
  const repCountEl = document.getElementById('ai-rep-count');
  const formScoreEl = document.getElementById('ai-form-score');
  const targetRepsEl = document.getElementById('ai-target-reps');
  let autoAdvanceTimeout = null;
  let autoAdvanced = false;

  // Get exercise details to find target reps
  const { exercises } = getState();
  const exercise = exercises.find((e) => String(e.id) === String(exerciseId));

  // Set target reps from exercise definition
  if (targetRepsEl) {
    targetRepsEl.textContent = exercise && exercise.reps ? exercise.reps : '-';
  }

  // Start camera and pose detection
  const { video } = await aiFormService.start({
    exerciseId: exerciseId,
    aiConfig,
    mode: 'reps',
    facingMode: 'user',
    resolution: { width: 320, height: 240 },
  });

  // If the user navigated away while the camera was starting, stop it now.
  if (viewToken !== aiViewToken) {
    aiFormService.stop();
    aiFeedbackOverlay.destroy();
    return () => {};
  }

  // Update status immediately
  if (statusText) {
    statusText.textContent = t('ai_tracking_active');
    statusText.className = 'status-indicator active';
  }

  // Set up callbacks
  aiFeedbackOverlay.setVideo(video);
  aiFormService.setPoseCallback((data) => {
    aiFeedbackOverlay.setPoseData(data);

    if (statusText) {
      statusText.textContent = data.isValid ? t('ai_tracking_active') : t('ai_tracking_lost');
      statusText.className = data.isValid ? 'status-indicator active' : 'status-indicator lost';
    }
  });

  // Set up rep callback with auto-advance logic
  aiRepCallback = (count) => {
    if (repCountEl) repCountEl.textContent = count;
    // W-19 FIX: Call setRepCount to display rep count on canvas overlay
    aiFeedbackOverlay.setRepCount(count);

    // Check auto-advance setting
    const autoAdvanceToggle = document.getElementById('ai-auto-advance-toggle');
    const autoAdvanceEnabled = autoAdvanceToggle?.checked || false;

    // Voice cue for rep milestone
    if (count % 5 === 0 && count > 0) {
      voiceCuesService.speak(t('voice_cue.rep', { count }));
    }

    // Check if auto-advance is enabled and target reps reached
    const targetReps = targetRepsEl ? parseInt(targetRepsEl.textContent, 10) : NaN;
    if (
      autoAdvanceEnabled &&
      Number.isFinite(targetReps) &&
      targetReps > 0 &&
      count >= targetReps &&
      !autoAdvanced
    ) {
      autoAdvanced = true;
      show(t('toast.ai_reps_completed', { count: targetReps }));

      // Auto-navigate back to active workout to advance (tracked for cleanup)
      if (autoAdvanceTimeout) clearTimeout(autoAdvanceTimeout);
      autoAdvanceTimeout = setTimeout(() => {
        autoAdvanceTimeout = null;
        window.location.hash = '#active-workout';
      }, 1000);
    }
  };

  aiFormService.setRepCallback(aiRepCallback);

  aiFormService.setFormCallback((violation) => {
    // M-26 FIX: Use getLocale() helper instead of direct localStorage access
    const locale = getLocale();
    const message =
      violation[`message_${locale}`] || violation.message_en || violation.message || '';
    show(message);
    voiceCuesService.speak(message);

    aiFeedbackOverlay.setViolations([violation]);
    // W-19 FIX: Expire violations via timeout so skeleton doesn't stay red
    setTimeout(() => {
      aiFeedbackOverlay.setViolations([]);
    }, 2000);
  });

  // Update form score periodically
  const formScoreInterval = setInterval(() => {
    const stats = aiFormService.getStats();
    if (formScoreEl) {
      formScoreEl.textContent = stats.avgFormScore;
    }
    aiFeedbackOverlay.setFormScore(stats.avgFormScore);
  }, 500);

  // Cleanup on view exit
  const cleanup = () => {
    if (autoAdvanceTimeout) {
      clearTimeout(autoAdvanceTimeout);
      autoAdvanceTimeout = null;
    }
    clearInterval(formScoreInterval);
    aiFormService.stop();
    aiFeedbackOverlay.destroy();
    // W-18 FIX: Clear rep callback on cleanup
    aiRepCallback = null;
  };

  // Store cleanup so stop/navigation can always tear down the camera
  aiViewCleanup = cleanup;

  // Return cleanup function for use after loading overlay removal
  return cleanup;
}

/**
 * Stop AI tracking immediately
 */
function stopAITracking() {
  aiViewToken++;
  if (aiViewCleanup) {
    aiViewCleanup();
    aiViewCleanup = null;
  }
  aiRepCallback = null;
}

// Export in the pattern expected by ErrorBoundaryService.wrapView
export default {
  render,
  stopAITracking,
};
