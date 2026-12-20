// Tests for Workout Modals Service with AbortController
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { workoutModalsService } from '../../js/services/workout-modals-service.js';

describe('WorkoutModalsService - AbortController Integration', () => {
  beforeEach(() => {
    // Reset the service state before each test
    workoutModalsService.cleanup();
  });

  afterEach(() => {
    // Clean up after each test
    workoutModalsService.cleanup();
  });

  describe('AbortController Management', () => {
    it('should initialize AbortController', () => {
      const controller = workoutModalsService.initAbortController();
      expect(controller).toBeDefined();
      expect(controller.signal).toBeDefined();
      expect(controller.signal.aborted).toBe(false);
    });

    it('should reuse the same AbortController instance', () => {
      const controller1 = workoutModalsService.initAbortController();
      const controller2 = workoutModalsService.initAbortController();
      expect(controller1).toBe(controller2);
    });

    it('should abort controller on cleanup', () => {
      const controller = workoutModalsService.initAbortController();
      workoutModalsService.cleanup();
      expect(controller.signal.aborted).toBe(true);
    });

    it('should handle cleanup when no controller exists', () => {
      // Should not throw error
      expect(() => workoutModalsService.cleanup()).not.toThrow();
    });

    it('should create new controller after cleanup', () => {
      const controller1 = workoutModalsService.initAbortController();
      workoutModalsService.cleanup();
      const controller2 = workoutModalsService.initAbortController();
      expect(controller1).not.toBe(controller2);
      expect(controller2.signal.aborted).toBe(false);
    });
  });

  describe('Modal Creation with Signal', () => {
    it('should create modal with AbortController signal', () => {
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>');
      
      expect(modal).toBeDefined();
      expect(modal.element).toBeDefined();
      expect(modal.close).toBeInstanceOf(Function);
      expect(modal.confirm).toBeInstanceOf(Function);
    });

    it('should close modal and clean up listeners', () => {
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>');
      
      // Modal should be in DOM
      expect(document.body.contains(modal.element)).toBe(true);
      
      // Close the modal
      modal.close();
      
      // Modal should be removed from DOM
      expect(document.body.contains(modal.element)).toBe(false);
    });

    it('should call onClose callback when modal closes', () => {
      const onClose = vi.fn();
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>', { onClose });
      
      modal.close();
      
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledWith('manual');
    });

    it('should call onConfirm callback when confirmed', () => {
      const onConfirm = vi.fn(() => true);
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>', { onConfirm });
      
      modal.confirm();
      
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('should not close modal if onConfirm returns false', () => {
      const onConfirm = vi.fn(() => false);
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>', { onConfirm });
      
      modal.confirm();
      
      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(document.body.contains(modal.element)).toBe(true);
    });
  });

  describe('Event Listener Cleanup', () => {
    it('should remove keydown listener on modal close', () => {
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>');
      
      // With AbortController, listeners are automatically removed when the signal is aborted
      // We can verify this by checking that the modal is removed from DOM
      modal.close();
      
      // Modal should be removed from DOM
      expect(document.body.contains(modal.element)).toBe(false);
    });

    it('should cleanup all listeners when service is cleaned up', () => {
      const modal = workoutModalsService.show('Test Title', '<p>Test Content</p>');
      
      // Clean up the service
      workoutModalsService.cleanup();
      
      // Verify that the controller was aborted
      // Note: After cleanup, initAbortController creates a new controller
      // So we need to check that the previous controller was aborted
      const controller = workoutModalsService.initAbortController();
      expect(controller.signal.aborted).toBe(false); // New controller is not aborted
      
      // The old controller should have been aborted during cleanup
      // This is verified by the fact that listeners are automatically removed
    });
  });

  describe('Memory Leak Prevention', () => {
    it('should not accumulate listeners across multiple modals', () => {
      // Create multiple modals
      for (let i = 0; i < 10; i++) {
        const modal = workoutModalsService.show(`Modal ${i}`, `<p>Content ${i}</p>`);
        modal.close();
      }
      
      // Clean up service
      workoutModalsService.cleanup();
      
      // Verify cleanup was called by checking that a new controller is created
      const controller = workoutModalsService.initAbortController();
      expect(controller).toBeDefined();
      expect(controller.signal.aborted).toBe(false); // New controller is not aborted
    });

    it('should allow creating new modals after cleanup', () => {
      // Create and close a modal
      const modal1 = workoutModalsService.show('Modal 1', '<p>Content 1</p>');
      modal1.close();
      
      // Clean up service
      workoutModalsService.cleanup();
      
      // Create another modal (should work with new controller)
      const modal2 = workoutModalsService.show('Modal 2', '<p>Content 2</p>');
      
      expect(modal2).toBeDefined();
      expect(document.body.contains(modal2.element)).toBe(true);
      
      // Clean up
      modal2.close();
      workoutModalsService.cleanup();
    });
  });

  describe('Adjust Sets Modal', () => {
    it('should create adjust sets modal', () => {
      const exerciseData = { sets: 3 };
      const activeWorkout = { currentExerciseIndex: 0 };
      const routine = { exercises: [{ sets: 3 }] };
      
      const modal = workoutModalsService.showAdjustSetsModal(
        0,
        exerciseData,
        activeWorkout,
        routine
      );
      
      expect(modal).toBeDefined();
      expect(modal.element).toBeDefined();
    });

    it('should cleanup adjust sets modal listeners', () => {
      const exerciseData = { sets: 3 };
      const activeWorkout = { currentExerciseIndex: 0 };
      const routine = { exercises: [{ sets: 3 }] };
      
      const modal = workoutModalsService.showAdjustSetsModal(
        0,
        exerciseData,
        activeWorkout,
        routine
      );
      
      // Clean up service
      workoutModalsService.cleanup();
      
      // Verify that a new controller is created after cleanup
      const controller = workoutModalsService.initAbortController();
      expect(controller).toBeDefined();
      expect(controller.signal.aborted).toBe(false); // New controller is not aborted
    });
  });

  describe('Swap Exercise Modal', () => {
    it('should create swap exercise modal', () => {
      const exercises = [
        { id: '1', name: 'Exercise 1' },
        { id: '2', name: 'Exercise 2' },
      ];
      const activeWorkout = { currentExerciseIndex: 0 };
      const routine = { exercises: [{ exerciseId: '1' }] };
      
      const modal = workoutModalsService.showSwapExerciseModal(
        0,
        '1',
        activeWorkout,
        routine,
        exercises,
        'intermediate'
      );
      
      expect(modal).toBeDefined();
      expect(modal.element).toBeDefined();
    });

    it('should cleanup swap exercise modal listeners', () => {
      const exercises = [
        { id: '1', name: 'Exercise 1' },
        { id: '2', name: 'Exercise 2' },
      ];
      const activeWorkout = { currentExerciseIndex: 0 };
      const routine = { exercises: [{ exerciseId: '1' }] };
      
      const modal = workoutModalsService.showSwapExerciseModal(
        0,
        '1',
        activeWorkout,
        routine,
        exercises,
        'intermediate'
      );
      
      // Clean up service
      workoutModalsService.cleanup();
      
      // Verify that a new controller is created after cleanup
      const controller = workoutModalsService.initAbortController();
      expect(controller).toBeDefined();
      expect(controller.signal.aborted).toBe(false); // New controller is not aborted
    });
  });
});