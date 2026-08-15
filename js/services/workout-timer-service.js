/**
 * WorkoutTimerService - Handles all timer-related functionality for active workouts
 * Separated from view logic to improve code organization and testability
 */

export class WorkoutTimerService {
  constructor() {
    this.timerInterval = null;
    this.activeTimer = null; // Store current timer state
  }

  /**
   * Display rest timer in the DOM (counts UP from 0, not countdown)
   * @param {number} restTime - Rest time in seconds (target duration)
   * @param {HTMLElement} containerElement - Where to render the timer
   * @param {Function} onComplete - Callback when timer completes
   * @param {number} setTime - Exercise time in seconds (for HIIT mode, optional)
   * @returns {object} Timer controller with stop() and updateDisplay() methods
   */
  displayRestTimer(restTime, containerElement, onComplete = () => {}, setTime = null) {
    if (!containerElement || restTime <= 0) {
      // If no rest time, call onComplete immediately
      if (onComplete) onComplete();
      return null;
    }

    // Clear any existing content
    containerElement.innerHTML = this._renderTimerHTML(restTime, setTime);

    // Start timer counting UP from 0
    return this.startTimerCountingUp(restTime, {
      container: containerElement,
      onComplete,
      onTick: (elapsed, targetRestTime) => {
        // Update color based on time mode
        const colorElement = containerElement.querySelector('.timer-display');
        if (colorElement) {
          // Green while within rest time, red after rest time ends
          if (elapsed <= targetRestTime) {
            colorElement.style.color = 'var(--success)';
          } else {
            colorElement.style.color = 'var(--danger)';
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
   * @returns {object} Controller with stop() and getState() methods
   */
  startTimerCountingUp(targetDuration, options = {}) {
    const { container, onTick = () => {}, onComplete = () => {} } = options;
    const actualStartTime = Date.now();
    let completed = false;

    // Clear any existing timer
    this.stopTimer();

    this.activeTimer = {
      targetDuration,
      actualStartTime,
      update: () => {
        const now = Date.now();
        const elapsed = Math.floor((now - actualStartTime) / 1000);

        // Update display elements if they exist
        const secEl = document.getElementById('timer-seconds');
        const progEl = document.getElementById('timer-progress');

        if (secEl) {
          secEl.textContent = elapsed;
        }

        if (progEl && targetDuration > 0) {
          const pct = Math.min(100, Math.max(0, (elapsed / targetDuration) * 100));
          progEl.style.width = pct + '%';
        }

        // Fire onComplete once when target is reached
        if (!completed && elapsed >= targetDuration) {
          completed = true;
          onComplete();
        }

        // Pass elapsed time to onTick callback
        onTick(elapsed, targetDuration);
      },
    };

    // Start interval (update every second)
    this.timerInterval = setInterval(this.activeTimer.update, 1000);

    // Initial update
    this.activeTimer.update();

    // Background tabs throttle setInterval to ~1/min, which stalls the
    // display and delays onComplete. Re-sync immediately when visible again.
    this._onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && this.activeTimer) {
        this.activeTimer.update();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    return {
      stop: () => this.stopTimer(),
      getState: () => {
        const active = this.activeTimer;
        if (!active) {
          return { elapsed: 0, targetDuration: 0 };
        }
        return {
          elapsed: Math.floor((Date.now() - active.actualStartTime) / 1000),
          targetDuration: active.targetDuration,
        };
      },
    };
  }

  /**
   * Stop the currently active timer
   */
  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this._onVisibilityChange) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      this._onVisibilityChange = null;
    }
    this.activeTimer = null;
  }

  /**
   * Render HIIT interval timer display
   * @param {number} intervalTime - Work interval in seconds
   * @returns {string} HTML for HIIT timer section
   */
  renderHiitSection(intervalTime) {
    return `
      <div class="hiit-section">
        <h3>HIIT/Tabata Mode</h3>
        <p><strong>Work Time:</strong> ${intervalTime}s</p>
        <div id="hiit-timer-display"></div>
        <button id="start-hiit-btn" class="btn">Start Interval</button>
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
   */
  startHIITTimer(workTime, restTime = workTime, options = {}) {
    const {
      onWorkStart = () => {},
      onWorkEnd = () => {},
      onRestStart = () => {},
      onRestEnd = () => {},
      rounds = null,
    } = options;

    let isWorking = true;
    let currentRound = 0;
    let roundTimer = null;
    let timeLeft = workTime;

    const timerContainer = document.getElementById('hiit-timer-display');
    const startBtn = document.getElementById('start-hiit-btn');

    if (!timerContainer || !startBtn) return;

    // Stop any existing HIIT timer
    this.stopHIITTimer();

    const updateDisplay = () => {
      const phaseClass = isWorking ? 'work' : 'rest';
      const phaseText = isWorking ? 'WORK' : 'REST';
      const roundDisplay = rounds !== null ? `Round ${currentRound + 1}/${rounds}` : '';

      timerContainer.innerHTML = `
        <div class="hiit-timer-active">
          <span class="hiit-phase ${phaseClass}">${phaseText}</span>
          <span class="hiit-time">${timeLeft}s</span>
          ${roundDisplay ? `<span class="hiit-round">${roundDisplay}</span>` : ''}
        </div>
      `;
    };

    const nextPhase = () => {
      if (isWorking) {
        // Transition from work to rest
        onWorkEnd();
        isWorking = false;
        timeLeft = restTime;
        onRestStart();

        // Schedule rest phase end
        roundTimer = setTimeout(() => {
          completeRound();
        }, restTime * 1000);
      } else {
        // Transition from rest to work
        onRestEnd();
        currentRound++;

        // Check if we've completed all rounds
        if (rounds !== null && currentRound >= rounds) {
          timerContainer.innerHTML = `
            <div class="hiit-timer-active">
              <span class="hiit-phase complete">COMPLETE</span>
              <span class="hiit-time">🎉</span>
            </div>
          `;
          this.stopHIITTimer();
          return;
        }

        isWorking = true;
        timeLeft = workTime;
        onWorkStart();

        // Schedule work phase end
        roundTimer = setTimeout(() => {
          nextPhase();
        }, workTime * 1000);
      }

      updateDisplay();
    };

    const completeRound = () => {
      clearTimeout(roundTimer);
      nextPhase();
    };

    // Initial display
    updateDisplay();

    // Start button handler
    startBtn.addEventListener(
      'click',
      () => {
        startBtn.disabled = true;
        startBtn.textContent = 'Running...';
        onWorkStart();
        // Schedule the end of the first work phase. Calling nextPhase() here
        // would immediately transition out of work (isWorking is already true).
        roundTimer = setTimeout(() => {
          nextPhase();
        }, workTime * 1000);
      },
      { once: true }
    );

    this.activeTimer = {
      stop: () => {
        clearTimeout(roundTimer);
        startBtn.disabled = false;
        startBtn.textContent = 'Start Interval';
        timerContainer.innerHTML = `
          <div class="hiit-timer-active">
            <span class="hiit-phase">READY</span>
            <span class="hiit-time">${workTime}s work / ${restTime}s rest</span>
          </div>
        `;
      },
    };
  }

  /**
   * Stop HIIT timer
   */
  stopHIITTimer() {
    if (this.activeTimer && this.activeTimer.stop) {
      this.activeTimer.stop();
    }
    this.activeTimer = null;
  }

  /**
   * Clean up all timers when view is destroyed
   */
  cleanup() {
    this.stopTimer();
    this.stopHIITTimer();
  }

  // Private helper methods

  /**
   * Render HTML for elapsed time timer with progress bar
   * @param {number} duration - Target duration in seconds (for progress bar)
   * @param {number} setTime - Exercise time in seconds (for HIIT mode)
   * @returns {string} HTML string
   */
  _renderTimerHTML(duration, setTime = null) {
    return `
          <div class="rest-timer-container">
            <h3>Rest Time</h3>
            <div class="timer-display text-success">
              <span id="timer-seconds">0</span>s
              <div class="timer-progress-bar">
                <div id="timer-progress" class="timer-progress-bar"></div>
              </div>
            </div>
          </div>
        `;
  }
}

// Export singleton instance
export const workoutTimerService = new WorkoutTimerService();
