import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WorkoutModalsService } from '../../js/services/workout-modals-service.js';

function makeExercise(id, name, muscles = [1], difficulty = 'beginner') {
  return { id, name, muscles, muscles_secondary: [], difficulty };
}

describe('WorkoutModalsService', () => {
  let service;

  beforeEach(() => {
    service = new WorkoutModalsService();
    document.body.innerHTML = '';
    vi.clearAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('generic show()', () => {
    it('exposes dialog semantics, traps focus, restores focus and calls onClose once', () => {
      const opener = document.createElement('button');
      opener.textContent = 'Open';
      document.body.appendChild(opener);
      opener.focus();

      const onClose = vi.fn();
      const controller = service.show('Title', '<p>Body</p>', { onClose });

      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog).not.toBeNull();
      expect(dialog.getAttribute('aria-modal')).toBe('true');
      expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
      expect(document.getElementById(dialog.getAttribute('aria-labelledby')).textContent).toBe(
        'Title'
      );
      expect(dialog.contains(document.activeElement)).toBe(true);

      controller.close();
      controller.close();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledWith('manual');
      expect(document.querySelector('.modal')).toBeNull();
      expect(document.activeElement).toBe(opener);
    });

    it('closes on Escape and backdrop click without firing confirm', () => {
      const onConfirm = vi.fn();
      service.show('Title', '<p>Body</p>', { onConfirm, confirmLabel: 'Apply' });
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(onConfirm).not.toHaveBeenCalled();
      expect(document.querySelector('.modal')).toBeNull();

      service.show('Title', '<p>Body</p>', { onConfirm, confirmLabel: 'Apply' });
      document.querySelector('.modal').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(onConfirm).not.toHaveBeenCalled();
      expect(document.querySelector('.modal')).toBeNull();
    });
  });

  describe('showAdjustSetsModal()', () => {
    const routine = {
      id: 1,
      exercises: [
        { exerciseId: 1, sets: 3, reps: 10 },
        { exerciseId: 2, sets: 4, reps: 8 },
      ],
    };

    it('keeps selection changes when cancelled and dispatches nothing', () => {
      const onEvent = vi.fn();
      document.addEventListener('workoutSetsAdjusted', onEvent);

      service.showAdjustSetsModal(0, routine.exercises[0], {}, routine);
      const modal = document.querySelector('.modal');
      const increase = modal.querySelector('#increase-sets-btn');
      increase.click();
      expect(modal.querySelector('#current-sets-display').textContent).toBe('4');

      modal.querySelector('.close-modal').click();

      expect(onEvent).not.toHaveBeenCalled();
      expect(document.querySelector('.modal')).toBeNull();
      document.removeEventListener('workoutSetsAdjusted', onEvent);
    });

    it('does not dispatch on backdrop click or Escape', () => {
      const onEvent = vi.fn();
      document.addEventListener('workoutSetsAdjusted', onEvent);

      service.showAdjustSetsModal(0, routine.exercises[0], {}, routine);
      document.querySelector('.modal').click();
      expect(onEvent).not.toHaveBeenCalled();

      service.showAdjustSetsModal(0, routine.exercises[0], {}, routine);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(onEvent).not.toHaveBeenCalled();
      document.removeEventListener('workoutSetsAdjusted', onEvent);
    });

    it('dispatches the updated routine only on explicit confirm', () => {
      const onEvent = vi.fn();
      document.addEventListener('workoutSetsAdjusted', onEvent);

      const onClose = vi.fn();
      service.showAdjustSetsModal(0, routine.exercises[0], {}, routine, { onClose });
      const modal = document.querySelector('.modal');
      const decrease = modal.querySelector('#decrease-sets-btn');
      decrease.click();
      decrease.click();
      expect(decrease.disabled).toBe(true);
      modal.querySelector('#increase-sets-btn').click();
      expect(modal.querySelector('#current-sets-display').textContent).toBe('2');

      modal.querySelector('.confirm-modal').click();

      expect(onEvent).toHaveBeenCalledTimes(1);
      const detail = onEvent.mock.calls[0][0].detail;
      expect(detail.exerciseIndex).toBe(0);
      expect(detail.newSetCount).toBe(2);
      expect(detail.routine.exercises[0].sets).toBe(2);
      expect(detail.routine.exercises[1].sets).toBe(4);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledWith('confirm');
      expect(document.querySelector('.modal')).toBeNull();
      document.removeEventListener('workoutSetsAdjusted', onEvent);
    });

    it('scopes element lookups to the modal even if duplicate IDs exist elsewhere', () => {
      const decoy = document.createElement('span');
      decoy.id = 'current-sets-display';
      decoy.textContent = 'decoy';
      const decoyButton = document.createElement('button');
      decoyButton.id = 'increase-sets-btn';
      document.body.append(decoy, decoyButton);

      service.showAdjustSetsModal(0, routine.exercises[0], {}, routine);
      const modal = document.querySelector('.modal');
      modal.querySelector('#increase-sets-btn').click();

      expect(modal.querySelector('#current-sets-display').textContent).toBe('4');
      expect(decoy.textContent).toBe('decoy');
    });
  });

  describe('showSwapExerciseModal()', () => {
    const exercises = [
      makeExercise(1, 'Push-up'),
      makeExercise(2, 'Incline Push-up'),
      makeExercise(3, 'Decline Push-up', [1], 'intermediate'),
    ];
    const routine = {
      id: 1,
      exercises: [
        { exerciseId: 1, sets: 3, reps: 10 },
        { exerciseId: 2, sets: 3, reps: 10 },
      ],
    };

    it('requires a selection and only dispatches on explicit confirm', () => {
      const onEvent = vi.fn();
      document.addEventListener('workoutExerciseSwapped', onEvent);

      const onClose = vi.fn();
      service.showSwapExerciseModal(0, 1, {}, routine, exercises, 'beginner', { onClose });
      const modal = document.querySelector('.modal');
      const confirmBtn = modal.querySelector('.confirm-modal');
      expect(confirmBtn.disabled).toBe(true);

      confirmBtn.click();
      expect(onEvent).not.toHaveBeenCalled();
      expect(document.querySelector('.modal')).not.toBeNull();

      const select = modal.querySelector('#exercise-select');
      select.value = '3';
      select.dispatchEvent(new Event('change'));
      expect(confirmBtn.disabled).toBe(false);

      confirmBtn.click();

      expect(onEvent).toHaveBeenCalledTimes(1);
      const detail = onEvent.mock.calls[0][0].detail;
      expect(detail.exerciseIndex).toBe(0);
      expect(detail.newExerciseId).toBe(3);
      expect(detail.routine.exercises[0].exerciseId).toBe(3);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledWith('confirm');
      expect(document.querySelector('.modal')).toBeNull();
      document.removeEventListener('workoutExerciseSwapped', onEvent);
    });

    it('discards selected swap when cancelled', () => {
      const onEvent = vi.fn();
      document.addEventListener('workoutExerciseSwapped', onEvent);

      service.showSwapExerciseModal(0, 1, {}, routine, exercises, 'beginner');
      const modal = document.querySelector('.modal');
      const select = modal.querySelector('#exercise-select');
      select.value = '3';
      select.dispatchEvent(new Event('change'));
      modal.querySelector('.close-modal').click();

      expect(onEvent).not.toHaveBeenCalled();
      expect(document.querySelector('.modal')).toBeNull();
      document.removeEventListener('workoutExerciseSwapped', onEvent);
    });
  });
});
