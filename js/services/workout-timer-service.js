/**
 * WorkoutTimerService - Handles all timer-related functionality for active workouts
 * Separated from view logic to improve code organization and testability
 */

import { t } from '../i18n.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';

export class WorkoutTimerService {
  constructor() {
    this.timerInterval = null;
    this.activeTimer = null; // Uniform controller interface: {update, stop, getState}
    this._controllers = new Set();
    this._timeoutIds = new Set();
  }

  /**
   * Register a timer controller as active.
   */
  _registerController(controller) {
    this._controllers.add(controller);
    this.activeTimer = controller;
    return controller;
  }

  /**
   * Unregister a stopped timer controller and fall back to another live one.
   */
  _unregisterController(controller) {
    this._controllers.delete(controller);
    if (this.activeTimer === controller) {
      const remaining = [...this._controllers];
      this.activeTimer = remaining.length ? remaining[remaining.length - 1] : null;
    }
  }

  /**
   * Display rest timer in the DOM (counts UP from 0, not countdown)
   * @param {number} restTime - Rest time in seconds (target duration)
   * @param {HTMLElement} containerElement - Where to render the timer
   * @param {Function} onComplete - Callback when timer completes
   * @returns {object} Timer controller with update(), stop() and getState() methods
   */
  displayRestTimer(restTime, containerElement, onComplete = () => {}) {
    if (!containerElement || restTime <= 0) {
      // If no rest time, call onComplete immediately
      if (onComplete) onComplete();
      return null;
    }

    // Clear any existing content
    containerElement.innerHTML = this._renderTimerHTML();

    // Start timer counting UP from 0
    return this.startTimerCountingUp(restTime, {
      container: containerElement,
      onComplete,
      onTick: (elapsed, targetRestTime) => {
        // Update color based on time mode — W-21 FIX: toggle classes instead of inline color
        const colorElement = containerElement.querySelector('.timer-display');
        if (colorElement) {
          // Green while within rest time, red after rest time ends
          if (elapsed <= targetRestTime) {
            colorElement.classList.add('text-success');
            colorElement.classList.remove('text-danger');
          } else {
            colorElement.classList.add('text-danger');
            colorElement.classList.remove('text-success');
          }
        }
      },
    });
  }

  /**
   * Start a timer counting UP from 0 (for rest timer)
   * @param {number} targetDuration - Target duration in seconds (for color change)
   * @param {object} options - Timer configuration
   * @param {HTMLElement} options.container - Container element
   * @param {Function} options.onTick - Callback on each tick (elapsed, targetDuration)
   * @param {Function} options.onComplete - Callback when timer finishes (optional)
   * @returns {object} Controller with update(), stop() and getState() methods
   */
  startTimerCountingUp(targetDuration, options = {}) {
    const { container = null, onTick = () => {}, onComplete = () => {} } = options;
    const actualStartTime = Date.now();
    const duration = Number(targetDuration) || 0;
    let completed = false;
    let stopped = false;

    // Clear any existing count-up timer (do not disturb an independent HIIT timer)
    this.stopTimer();

    let visibilityHandler = null;
    const controller = {
      type: 'countup',
      targetDuration: duration,
      actualStartTime,
      update: () => {
        if (stopped) return;
        const now = Date.now();
        const elapsed = Math.floor((now - actualStartTime) / 1000);

        // Scope display updates to this timer's container when provided
        const secEl = container
          ? container.querySelector?.('#timer-seconds')
          : document.getElementById('timer-seconds');
        const progEl = container
          ? container.querySelector?.('#timer-progress')
          : document.getElementById('timer-progress');

        if (secEl) {
          secEl.textContent = elapsed;
        }

        if (progEl && duration > 0) {
          const pct = Math.min(100, Math.max(0, (elapsed / duration) * 100));
          progEl.style.width = pct + '%';
        }

        // Fire onComplete once when target is reached
        if (!completed && duration > 0 && elapsed >= duration) {
          completed = true;
          onComplete();
        }

        // Pass elapsed time to onTick callback
        onTick(elapsed, duration);
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        if (this.timerInterval) {
          clearInterval(this.timerInterval);
          this.timerInterval = null;
        }
        if (visibilityHandler) {
          document.removeEventListener('visibilitychange', visibilityHandler);
          if (this._onVisibilityChange === visibilityHandler) {
            this._onVisibilityChange = null;
          }
          visibilityHandler = null;
        }
        this._unregisterController(controller);
      },
      getState: () => {
        if (stopped) {
          return { elapsed: 0, targetDuration: 0 };
        }
        return {
          elapsed: Math.floor((Date.now() - actualStartTime) / 1000),
          targetDuration: duration,
        };
      },
    };

    this._registerController(controller);

    // Start interval (update every second)
    this.timerInterval = setInterval(controller.update, 1000);

    // Initial update
    controller.update();

    // Background tabs throttle setInterval to ~1/min, which stalls the
    // display and delays onComplete. Re-sync immediately when visible again.
    visibilityHandler = () => {
      if (document.visibilityState === 'visible') {
        controller.update();
      }
    };
    this._onVisibilityChange = visibilityHandler;
    document.addEventListener('visibilitychange', visibilityHandler);

    return controller;
  }

  /**
   * Stop the currently active count-up/rest timer (leaves HIIT timer intact).
   */
  stopTimer() {
    // Stop any registered count-up controllers via their unified stop()
    const countUps = [...this._controllers].filter((c) => c.type !== 'hiit');
    countUps.forEach((controller) => controller.stop());

    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this._onVisibilityChange) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      this._onVisibilityChange = null;
    }
    if (this.activeTimer && this.activeTimer.type !== 'hiit') {
      this.activeTimer = null;
    }
  }

  /**
   * Render HIIT interval timer display
   * @param {number} intervalTime - Work interval in seconds
   * @returns {string} HTML for HIIT timer section
   */
  renderHiitSection(intervalTime) {
    return `
      <div class="hiit-section">
        <h3>${t('workout.hiit_mode')}</h3>
        <p><strong>${t('workout.work_time')}:</strong> ${intervalTime}${t('workout.seconds')}</p>
        <div id="hiit-timer-display"></div>
        <button id="start-hiit-btn" class="btn">${t('workout.start_interval')}</button>
      </div>
    `;
  }

  /**
   * Start HIIT interval timer with proper work/rest countdown
   * @param {number} workTime - Work interval in seconds
   * @param {number} restTime - Rest interval in seconds (optional, defaults to workTime)
   * @param {object} options - Configuration
   * @param {Function} options.onWorkStart - Callback when work phase starts
   * @param {Function} options.onWorkEnd - Callback when work phase ends
   * @param {Function} options.onRestStart - Callback when rest phase starts
   * @param {Function} options.onRestEnd - Callback when rest phase ends
   * @param {number} options.rounds - Number of rounds (optional, null for continuous)
   * @returns {object|null} Unified timer controller, or null if DOM is missing
   */
  startHIITTimer(workTime, restTime = workTime, options = {}) {
    const {
      onWorkStart = () => {},
      onWorkEnd = () => {},
      onRestStart = () => {},
      onRestEnd = () => {},
      rounds = null,
    } = options;

    const normalizedWork = Math.max(0, Number(workTime) || 0);
    const normalizedRest = Math.max(
      0,
      restTime === undefined || restTime === null ? normalizedWork : Number(restTime) || 0
    );

    const timerContainer = document.getElementById('hiit-timer-display');
    const startBtn = document.getElementById('start-hiit-btn');

    if (!timerContainer || !startBtn) return null;

    // Stop any existing HIIT timer
    this.stopHIITTimer();

    let isWorking = true;
    let currentRound = 0;
    let timeLeft = normalizedWork;
    let running = false;
    let completed = false;
    let stopped = false;
    const timeoutIds = new Set();

    const setTrackedTimeout = (fn, delay) => {
      const id = setTimeout(() => {
        timeoutIds.delete(id);
        this._timeoutIds.delete(id);
        fn();
      }, delay);
      timeoutIds.add(id);
      this._timeoutIds.add(id);
      return id;
    };

    const clearTrackedTimeouts = () => {
      timeoutIds.forEach((id) => {
        clearTimeout(id);
        this._timeoutIds.delete(id);
      });
      timeoutIds.clear();
    };

    const updateDisplay = () => {
      const phaseClass = isWorking ? 'work' : 'rest';
      const phaseText = isWorking ? t('workout.phase_work') : t('workout.phase_rest');
      const roundDisplay =
        rounds !== null && rounds !== undefined && !completed
          ? t('workout.round', { current: currentRound + 1, total: rounds })
          : '';

      timerContainer.innerHTML = `
        <div class="hiit-timer-active">
          <span class="hiit-phase ${escapeHtml(phaseClass)}">${escapeHtml(phaseText)}</span>
          <span class="hiit-time">${escapeHtml(timeLeft)}${escapeHtml(t('workout.seconds'))}</span>
          ${roundDisplay ? `<span class="hiit-round">${escapeHtml(roundDisplay)}</span>` : ''}
        </div>
      `;
    };

    const renderReady = () => {
      timerContainer.innerHTML = `
        <div class="hiit-timer-active">
          <span class="hiit-phase">${escapeHtml(t('workout.phase_ready'))}</span>
          <span class="hiit-time">${escapeHtml(
            t('workout.interval_summary', {
              work: `${normalizedWork}${t('workout.seconds')}`,
              rest: `${normalizedRest}${t('workout.seconds')}`,
            })
          )}</span>
        </div>
      `;
    };

    const renderComplete = () => {
      timerContainer.innerHTML = `
        <div class="hiit-timer-active">
          <span class="hiit-phase complete">${escapeHtml(t('workout.phase_complete'))}</span>
          <span class="hiit-time">🎉</span>
        </div>
      `;
    };

    const finish = () => {
      completed = true;
      running = false;
      clearTrackedTimeouts();
      if (typeof startBtn.removeEventListener === 'function') {
        startBtn.removeEventListener('click', startHandler);
      }
      // H14 FIX: Reset button state on completion (was left disabled/running)
      startBtn.disabled = false;
      startBtn.textContent = t('workout.start_interval');
      renderComplete();
      this._unregisterController(controller);
    };

    const controller = {
      type: 'hiit',
      update: () => {
        if (stopped) return;
        if (completed) {
          renderComplete();
        } else {
          updateDisplay();
        }
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        running = false;
        clearTrackedTimeouts();
        if (typeof startBtn.removeEventListener === 'function') {
          startBtn.removeEventListener('click', startHandler);
        }
        startBtn.disabled = false;
        startBtn.textContent = t('workout.start_interval');
        renderReady();
        this._unregisterController(controller);
      },
      getState: () => ({
        phase: completed ? 'complete' : isWorking ? 'work' : 'rest',
        timeLeft,
        currentRound,
        rounds,
        running,
        completed,
      }),
    };

    const handlePhaseEnd = () => {
      if (!running || completed || stopped) return;

      if (isWorking) {
        onWorkEnd();
        isWorking = false;
        onRestStart();
        runPhase(normalizedRest);
      } else {
        onRestEnd();
        currentRound++;
        if (rounds !== null && rounds !== undefined && currentRound >= rounds) {
          finish();
          return;
        }
        isWorking = true;
        onWorkStart();
        runPhase(normalizedWork);
      }
    };

    const tick = () => {
      if (!running || completed || stopped) return;
      timeLeft = Math.max(0, timeLeft - 1);
      if (timeLeft <= 0) {
        updateDisplay();
        handlePhaseEnd();
      } else {
        updateDisplay();
        setTrackedTimeout(tick, 1000);
      }
    };

    function runPhase(duration) {
      timeLeft = Math.max(0, Number(duration) || 0);
      // H14 FIX: Track phase start time for visibility resync
      hiitPhaseStartTime = Date.now();
      hiitPhaseDuration = timeLeft;
      updateDisplay();
      if (timeLeft <= 0) {
        setTrackedTimeout(handlePhaseEnd, 0);
      } else {
        setTrackedTimeout(tick, 1000);
      }
    }

    function startHandler() {
      if (stopped || completed || running) return;
      running = true;
      startBtn.disabled = true;
      startBtn.textContent = t('workout.running');
      onWorkStart();
      runPhase(normalizedWork);
    }

    // Initial display and start button handler
    updateDisplay();
    startBtn.addEventListener('click', startHandler);

    // H14 FIX: Add visibility change handler for HIIT timer (was missing)
    // Background tabs throttle setTimeout to ~1/min, causing drift. Re-sync
    // immediately when visible again by recalculating from wall-clock time.
    let hiitPhaseStartTime = null;
    let hiitPhaseDuration = null;

    const hiitVisibilityHandler = () => {
      if (document.visibilityState === 'visible' && running && !completed && !stopped) {
        // Recalculate remaining time from wall-clock if we have phase timing
        if (hiitPhaseStartTime !== null && hiitPhaseDuration !== null) {
          const elapsed = Math.floor((Date.now() - hiitPhaseStartTime) / 1000);
          const remaining = Math.max(0, hiitPhaseDuration - elapsed);

          if (remaining <= 0) {
            // Phase should have ended while backgrounded - trigger it
            handlePhaseEnd();
          } else {
            // Update timeLeft and continue
            timeLeft = remaining;
            updateDisplay();
          }
        }
      }
    };

    document.addEventListener('visibilitychange', hiitVisibilityHandler);

    // Store cleanup in controller for proper teardown
    const originalStop = controller.stop;
    controller.stop = () => {
      document.removeEventListener('visibilitychange', hiitVisibilityHandler);
      originalStop();
    };

    this._registerController(controller);
    return controller;
  }

  /**
   * Stop HIIT timer
   */
  stopHIITTimer() {
    const hiitControllers = [...this._controllers].filter((c) => c.type === 'hiit');
    hiitControllers.forEach((controller) => controller.stop());
    if (this.activeTimer && this.activeTimer.type === 'hiit') {
      this.activeTimer = null;
    }
  }

  /**
   * Clean up all timers when view is destroyed
   * W-6 FIX: Added parameter to control HIIT timer cleanup
   */
  cleanup(options = {}) {
    const { preserveHIIT = false } = options;

    this.stopTimer();

    // W-6 FIX: Only stop HIIT timer if not preserving it
    if (!preserveHIIT) {
      this.stopHIITTimer();
    }

    this._timeoutIds.forEach((id) => clearTimeout(id));
    this._timeoutIds.clear();
    // Defensive: stop anything left and reset controller state
    [...this._controllers].forEach((controller) => {
      try {
        controller.stop();
      } catch (error) {
        logger.error('Error stopping timer controller:', error);
      }
    });
    this._controllers.clear();
    this.activeTimer = null;
  }

  // Private helper methods

  /**
   * Render HTML for elapsed time timer with progress bar
   * @returns {string} HTML string
   */
  _renderTimerHTML() {
    return `
          <div class="rest-timer-container">
            <h3>${escapeHtml(t('workout.rest_time'))}</h3>
            <div class="timer-display text-success">
              <span id="timer-seconds">0</span>${escapeHtml(t('workout.seconds'))}
              <div class="timer-progress-track">
                <div id="timer-progress" class="timer-progress-fill"></div>
              </div>
            </div>
          </div>
        `;
  }
}

// Export singleton instance
export const workoutTimerService = new WorkoutTimerService();
