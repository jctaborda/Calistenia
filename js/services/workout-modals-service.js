import { t } from '../i18n.js';
import { show as showToastShared } from './toast-service.js';
import { exerciseSuggestionService } from './exercise-suggestion-service.js';
import { escapeHtml } from '../utils/html-helpers.js';

let modalIdCounter = 0;

// M-08: AbortController for automatic listener cleanup
// Prevents memory leaks by automatically removing all listeners when aborted
let modalAbortController = null;

/**
 * WorkoutModalsService - Handles all modal rendering and interactions for active workouts
 * Separated from view logic to improve code organization and maintainability
 */

export class WorkoutModalsService {
  constructor() {
    this._activeModals = new Set();
  }

  /**
   * Initialize AbortController for this service instance
   * Should be called once when the service is first used
   */
  initAbortController() {
    if (!modalAbortController) {
      modalAbortController = new AbortController();
    }
    return modalAbortController;
  }

  /**
   * Clean up all listeners and abort the controller
   * Should be called when the view is destroyed or navigated away from
   */
  cleanup() {
    // M-36: close and abort every open modal individually. A shared controller
    // could leave already-open modals uncloseable once aborted.
    for (const entry of [...this._activeModals]) {
      try {
        entry.close('cleanup');
      } catch {
        entry.modal?.remove();
        entry.controller?.abort();
      }
    }
    this._activeModals.clear();
    if (modalAbortController) {
      modalAbortController.abort();
      modalAbortController = null;
    }
  }
  /**
   * Show a generic modal with title and content
   * @param {string} title - Modal title
   * @param {string} content - HTML content for modal body (trusted markup, escape interpolated values before passing)
   * @param {object} [options]
   * @param {Function} [options.onClose] - Called exactly once on any close path
   *   (close button, background click, Escape, or controller.close()).
   * @param {Function} [options.onConfirm] - Called when the explicit confirm
   *   button is pressed. Return `false` to keep the modal open.
   * @param {string} [options.confirmLabel] - Label for the confirm button.
   * @returns {object} Controller to close or confirm the modal manually.
   */
  show(title, content, options = {}) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    const titleId = `modal-title-${++modalIdCounter}`;
    const escapedTitle = escapeHtml(title);
    const hasConfirm = typeof options.onConfirm === 'function';
    const confirmMarkup = hasConfirm
      ? `<button class="btn btn-primary confirm-modal">${escapeHtml(
          options.confirmLabel || t('common.confirm')
        )}</button>`
      : '';

    modal.innerHTML = `
      <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1">
        <h2 id="${titleId}">${escapedTitle}</h2>
        <div class="modal-body">${content}</div>
        <div class="modal-actions">
          <button class="btn btn-secondary close-modal">${escapeHtml(t('common.close'))}</button>
          ${confirmMarkup}
        </div>
      </div>
    `;

    const previousFocus = document.activeElement;

    // M-36: each modal owns its AbortController
    const abortController = new AbortController();
    const signal = abortController.signal;

    let closed = false;
    const handleKeydown = (event) => {
      if (closed) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal('escape');
        return;
      }
      if (event.key === 'Tab') {
        const focusables = Array.from(
          modal.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => !el.hidden && el.getAttribute('aria-hidden') !== 'true');

        if (focusables.length === 0) {
          event.preventDefault();
          modal.querySelector('.modal-content')?.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !modal.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !modal.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    let modalEntry = null;
    const closeModal = (reason = 'close') => {
      if (closed) return;
      closed = true;
      abortController.abort();
      if (modalEntry) this._activeModals.delete(modalEntry);
      modal.remove();
      if (typeof options.onClose === 'function') {
        options.onClose(reason);
      }
      if (
        previousFocus &&
        typeof previousFocus.focus === 'function' &&
        document.contains(previousFocus)
      ) {
        previousFocus.focus();
      }
    };

    const confirmModal = () => {
      if (closed) return;
      if (hasConfirm) {
        const shouldClose = options.onConfirm();
        if (shouldClose === false) return;
      }
      closeModal('confirm');
    };

    // Close button handler - M-08: Use signal for automatic cleanup
    const closeBtn = modal.querySelector('.close-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => closeModal('close'), { signal });
    }

    // Confirm button handler - M-08: Use signal for automatic cleanup
    const confirmBtn = modal.querySelector('.confirm-modal');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', confirmModal, { signal });
    }

    // Close on background click - M-08: Use signal for automatic cleanup
    modal.addEventListener(
      'click',
      (e) => {
        if (e.target === modal) {
          closeModal('backdrop');
        }
      },
      { signal }
    );

    // M-08: Use signal for automatic cleanup
    document.addEventListener('keydown', handleKeydown, { capture: true, signal });
    document.body.appendChild(modal);
    modalEntry = { close: closeModal, modal, controller: abortController };
    this._activeModals.add(modalEntry);

    // Move focus into the modal (prefer explicitly marked/confirm/close control)
    const initialFocus =
      modal.querySelector('[data-autofocus]') ||
      modal.querySelector('.confirm-modal') ||
      modal.querySelector('.close-modal') ||
      modal.querySelector('.modal-content');
    if (initialFocus && typeof initialFocus.focus === 'function') {
      initialFocus.focus();
    }

    return {
      close: () => closeModal('manual'),
      confirm: confirmModal,
      element: modal,
    };
  }

  /**
   * Show modal to adjust number of sets for current exercise
   * @param {number} exerciseIndex - Index of exercise in routine
   * @param {object} exerciseData - Current exercise data (has sets property)
   * @param {object} activeWorkout - Current workout state
   * @param {object} routine - Routine object with exercises array
   * @param {object} [options] - Optional modal options (e.g. onClose)
   */
  showAdjustSetsModal(exerciseIndex, exerciseData, activeWorkout, routine, options = {}) {
    const currentSets = exerciseData.sets;

    const content = `
      <label><strong>${t('workout_modal.current_sets', { count: currentSets })}</strong></label>
      <div class="flex-container margin-y-1">
        <button id="decrease-sets-btn" class="btn btn-secondary" aria-label="${escapeHtml(
          t('common.remove')
        )}">-</button>
        <span id="current-sets-display" aria-live="polite">${currentSets}</span>
        <button id="increase-sets-btn" class="btn flex-1" aria-label="${escapeHtml(
          t('common.add')
        )}">+</button>
      </div>
      <p id="new-reps-target">${t('workout_modal.no_change_reps')}</p>
    `;

    let setsCount = currentSets;

    const modalController = this.show(t('active_workout.adjust'), content, {
      confirmLabel: t('common.save'),
      onClose: options.onClose,
      onConfirm: () => {
        // Update the routine with new set count for this exercise
        const updatedRoutine = {
          ...routine,
          exercises: routine.exercises.map((ex, idx) =>
            idx === exerciseIndex ? { ...ex, sets: setsCount } : ex
          ),
        };

        // Dispatch event to update state (caller should handle setState)
        document.dispatchEvent(
          new CustomEvent('workoutSetsAdjusted', {
            detail: {
              exerciseIndex,
              newSetCount: setsCount,
              routine: updatedRoutine,
            },
          })
        );
        return true;
      },
    });

    // M-08: Use signal for automatic cleanup
    const modalRoot = modalController.element;
    // H17 FIX: Use modal's own controller signal, not global shared controller
    const signal = modalController.element ? new AbortController().signal : undefined;
    const modalAbortController = new AbortController();

    const displayEl = modalRoot.querySelector('#current-sets-display');
    const decreaseBtn = modalRoot.querySelector('#decrease-sets-btn');
    const increaseBtn = modalRoot.querySelector('#increase-sets-btn');

    // Disable decrease button if at minimum (1 set)
    if (decreaseBtn && setsCount <= 1) {
      decreaseBtn.disabled = true;
    }

    // Decrease sets handler - M-08: Use signal for automatic cleanup
    if (decreaseBtn) {
      decreaseBtn.addEventListener(
        'click',
        () => {
          if (setsCount > 1) {
            setsCount--;
            if (displayEl) displayEl.textContent = setsCount;
            if (setsCount <= 1) decreaseBtn.disabled = true;
          }
        },
        { signal: modalAbortController.signal }
      );
    }

    // Increase sets handler - M-08: Use signal for automatic cleanup
    if (increaseBtn) {
      increaseBtn.addEventListener(
        'click',
        () => {
          setsCount++;
          if (displayEl) displayEl.textContent = setsCount;
          if (decreaseBtn) decreaseBtn.disabled = setsCount <= 1;
          // Note: reps are not changed, only set count
          // The actual workout execution will use the new set count
        },
        { signal: modalAbortController.signal }
      );
    }

    // H17 FIX: Abort this modal's controller when it closes
    const originalOnClose = options.onClose;
    return {
      ...modalController,
      close: () => {
        modalAbortController.abort();
        modalController.close();
        if (originalOnClose) originalOnClose();
      },
    };
  }

  /**
   * Show modal to swap current exercise with another
   * @param {number} exerciseIndex - Index of current exercise in routine
   * @param {number} originalExerciseId - ID of the exercise being replaced
   * @param {object} activeWorkout - Current workout state
   * @param {object} routine - Routine object
   * @param {Array} exercises - Array of all available exercises
   * @param {string|number|Array} currentDifficulty - Current exercise difficulty
   * @param {object} [options] - Optional modal options (e.g. onClose)
   */
  showSwapExerciseModal(
    exerciseIndex,
    originalExerciseId,
    activeWorkout,
    routine,
    exercises,
    currentDifficulty,
    options = {}
  ) {
    // Get suggested substitutions first
    const suggestions = exerciseSuggestionService.getSuggestedSubstitutions(
      originalExerciseId,
      exercises,
      currentDifficulty || 'intermediate'
    );

    // Build exercise list with suggestions highlighted
    const exerciseList = exercises
      .filter((e) => String(e.id) !== String(originalExerciseId))
      .map((e) => {
        const suggestion = suggestions.find((s) => String(s.id) === String(e.id));
        const isSuggested = Boolean(suggestion);
        const suggestionBadge = isSuggested
          ? `<span class="suggestion-badge">⭐ ${escapeHtml(suggestion.suggestionReason)}</span>`
          : '';
        return `<option value="${escapeHtml(e.id)}" data-suggested="${isSuggested}">${escapeHtml(e.name)} ${suggestionBadge}</option>`;
      })
      .join('');

    const suggestionsHtml =
      suggestions.length > 0
        ? `
         <div class="suggestion-box">
           <strong class="suggestion-box-title">${t('workout_modal.suggestions_title')}</strong>
           <ul class="suggestion-box-list">
             ${suggestions
               .slice(0, 3)
               .map(
                 (s) => `
                <li>${escapeHtml(s.name)} - ${escapeHtml(s.suggestionReason)}</li>
              `
               )
               .join('')}
           </ul>
         </div>
       `
        : '';

    const content = `
         ${suggestionsHtml}
         <label for="exercise-select">${t('workout_modal.select_replacement')}</label>
         <select id="exercise-select" class="form-control">
           <option value="">${t('workout_modal.select_exercise')}</option>
           ${exerciseList}
         </select>
         <p class="swap-modal-hint">
           ${t('workout_modal.suggestions_hint')}
         </p>
       `;

    const modalController = this.show(t('active_workout.swap_exercise'), content, {
      confirmLabel: t('common.confirm'),
      onClose: options.onClose,
      onConfirm: () => {
        const selectEl = modalController.element.querySelector('#exercise-select');
        if (!selectEl || selectEl.selectedIndex <= 0 || !selectEl.value) return false;

        const newExerciseId = selectEl.value;
        const newExercise = exercises.find((e) => String(e.id) === String(newExerciseId));
        if (!newExercise) return false;

        // Create updated routine with swapped exercise
        const updatedRoutine = {
          ...routine,
          exercises: routine.exercises.map((ex, idx) =>
            idx === exerciseIndex ? { ...ex, exerciseId: newExercise.id } : ex
          ),
        };

        // Dispatch event for state update
        document.dispatchEvent(
          new CustomEvent('workoutExerciseSwapped', {
            detail: {
              exerciseIndex,
              newExerciseId: newExercise.id,
              routine: updatedRoutine,
            },
          })
        );
        return true;
      },
    });

    // M-08: Use signal for automatic cleanup
    const modalRoot = modalController.element;
    // H17 FIX: Use modal's own controller signal, not global shared controller
    const modalAbortController = new AbortController();

    const selectEl = modalRoot.querySelector('#exercise-select');
    const confirmBtn = modalRoot.querySelector('.confirm-modal');
    const updateConfirmState = () => {
      if (confirmBtn) {
        confirmBtn.disabled = !(selectEl && selectEl.value);
      }
    };
    if (selectEl) {
      selectEl.addEventListener('change', updateConfirmState, {
        signal: modalAbortController.signal,
      });
    }
    updateConfirmState();

    // H17 FIX: Abort this modal's controller when it closes
    const originalOnClose = options.onClose;
    return {
      ...modalController,
      close: () => {
        modalAbortController.abort();
        modalController.close();
        if (originalOnClose) originalOnClose();
      },
    };
  }

  /**
   * Show success toast/message — delegates to the shared toast service
   * @param {string} message - Message to display
   * @param {string} type - 'success', 'info', 'warning', or 'error'
   */
  showToast(message, type = 'info') {
    showToastShared(message, type);
  }
}

// Export singleton instance
export const workoutModalsService = new WorkoutModalsService();
