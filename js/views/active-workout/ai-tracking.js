// AI tracking component for active workout view
// Handles camera initialization, pose tracking, rep counting, and form feedback

import { t, getLocale } from '../../i18n.js';
import { aiFormService } from '../../services/ai-form-service.js';
import { aiFeedbackOverlay } from '../../components/ai-feedback-overlay.js';
import { voiceCuesService } from '../../services/voice-cues-service.js';
import { show } from '../../services/toast-service.js';
import { getState } from '../../services/state.js';
import { workoutWorkflowService } from '../../services/workout-workflow-service.js';
import { escapeHtml } from '../../utils/html-helpers.js';
import { logger } from '../../utils/logger.js';

// AI tracking state
let aiEnabled = false;
let aiFormScoreInterval = null;
let activeWorkoutRenderToken = 0;

/**
 * Start AI tracking for the current exercise
 */
export async function startAITracking(exerciseId, aiConfig, renderToken) {
  const startToken = renderToken || activeWorkoutRenderToken;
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
        await startAITracking(exerciseId, aiConfig, renderToken);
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
export function stopAITracking() {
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
export function cleanupAI() {
  stopAITracking();
}

/**
 * Update the AI toggle button text
 */
export function updateAIButton(isEnabled) {
  const btn = document.getElementById('ai-toggle-btn');
  if (btn) {
    btn.textContent = isEnabled ? '⏹ ' + t('ai_stop_tracking') : '📷 ' + t('ai_start_tracking');
  }
}

/**
 * Check if AI tracking is enabled
 */
export function isAIEnabled() {
  return aiEnabled;
}

/**
 * Set AI enabled state (for resume support)
 */
export function setAIEnabled(enabled) {
  aiEnabled = enabled;
}

/**
 * Update render token (for cancellation tracking)
 */
export function updateRenderToken(token) {
  activeWorkoutRenderToken = token;
}

/**
 * Get current render token
 */
export function getRenderToken() {
  return activeWorkoutRenderToken;
}
