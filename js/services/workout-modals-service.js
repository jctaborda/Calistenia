import { t } from '../i18n.js';
import { show as showToastShared } from './toast-service.js';
import { exerciseSuggestionService } from './exercise-suggestion-service.js';
import { escapeHtml } from '../utils/html-helpers.js';

/**
 * WorkoutModalsService - Handles all modal rendering and interactions for active workouts
 * Separated from view logic to improve code organization and maintainability
 */

export class WorkoutModalsService {
  /**
   * Show a generic modal with title and content
   * @param {string} title - Modal title
   * @param {string} content - HTML content for modal body (trusted markup, escape interpolated values before passing)
   * @param {object} [options]
   * @param {Function} [options.onClose] - Called exactly once on any close path
   *   (close button, background click, or controller.close()).
   * @returns {object} Controller to close the modal manually if needed
   */
  show(title, content, options = {}) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    const escapedTitle = escapeHtml(title);
    modal.innerHTML = `
      <div class="modal-content">
        <h2>${escapedTitle}</h2>
        <div class="modal-body">${content}</div>
        <button class="btn btn-secondary close-modal">${t('common.close')}</button>
      </div>
    `;

    let closed = false;
    const closeModal = () => {
      if (closed) return;
      closed = true;
      if (typeof options.onClose === 'function') {
        options.onClose();
      }
      modal.remove();
    };

    // Close button handler
    modal.querySelector('.close-modal').addEventListener('click', closeModal);

    // Close on background click (same apply path as close button)
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    document.body.appendChild(modal);

    return {
      close: closeModal,
      element: modal,
    };
  }

  /**
   * Show modal to adjust number of sets for current exercise
   * @param {number} exerciseIndex - Index of exercise in routine
   * @param {object} exerciseData - Current exercise data (has sets property)
   * @param {object} activeWorkout - Current workout state
   * @param {object} routine - Routine object with exercises array
   */
  showAdjustSetsModal(exerciseIndex, exerciseData, activeWorkout, routine) {
    const currentSets = exerciseData.sets;

    const content = `
      <label><strong>${t('workout_modal.current_sets', { count: currentSets })}</strong></label>
      <div class="flex-container margin-y-1">
        <button id="decrease-sets-btn" class="btn btn-secondary">-</button>
        <span id="current-sets-display">${currentSets}</span>
        <button id="increase-sets-btn" class="btn flex-1">+</button>
      </div>
      <p id="new-reps-target">${t('workout_modal.no_change_reps')}</p>
    `;

    let setsCount = currentSets;

    const modalController = this.show(t('active_workout.adjust'), content, {
      onClose: () => {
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
      },
    });

    const displayEl = document.getElementById('current-sets-display');
    const decreaseBtn = document.getElementById('decrease-sets-btn');
    const increaseBtn = document.getElementById('increase-sets-btn');

    // Disable decrease button if at minimum (1 set)
    if (decreaseBtn && setsCount <= 1) {
      decreaseBtn.disabled = true;
    }

    // Decrease sets handler
    if (decreaseBtn) {
      decreaseBtn.addEventListener('click', () => {
        if (setsCount > 1) {
          setsCount--;
          displayEl.textContent = setsCount;
          if (setsCount <= 1) decreaseBtn.disabled = true;
        }
      });
    }

    // Increase sets handler
    if (increaseBtn) {
      increaseBtn.addEventListener('click', () => {
        setsCount++;
        displayEl.textContent = setsCount;
        if (decreaseBtn) decreaseBtn.disabled = setsCount <= 1;
        // Note: reps are not changed, only set count
        // The actual workout execution will use the new set count
      });
    }

    return modalController;
  }

  /**
   * Show modal to swap current exercise with another
   * @param {number} exerciseIndex - Index of current exercise in routine
   * @param {number} originalExerciseId - ID of the exercise being replaced
   * @param {object} activeWorkout - Current workout state
   * @param {object} routine - Routine object
   * @param {Array} exercises - Array of all available exercises
   */
  showSwapExerciseModal(
    exerciseIndex,
    originalExerciseId,
    activeWorkout,
    routine,
    exercises,
    currentDifficulty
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
      onClose: () => {
        const selectEl = document.getElementById('exercise-select');
        if (!selectEl || selectEl.selectedIndex <= 0 || !selectEl.value) return;

        const newExerciseId = selectEl.value;
        const newExercise = exercises.find((e) => String(e.id) === String(newExerciseId));
        if (!newExercise) return;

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
      },
    });

    return modalController;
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
