// Tests for Edit Session Service
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { editSessionService } from '../../js/services/edit-session-service.js';

describe('EditSessionService', () => {
  beforeEach(() => {
    // Reset service before each test
    editSessionService.cleanup();
    // Mock window.confirm to always return true in tests
    window.confirm = vi.fn(() => true);
  });

  afterEach(() => {
    // Cleanup after each test
    editSessionService.cleanup();
  });

  describe('Initial State', () => {
    it('should have no active session initially', () => {
      expect(editSessionService.hasActiveSession()).toBe(false);
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
      expect(editSessionService.getSession()).toBeNull();
      expect(editSessionService.getDraft()).toBeNull();
      expect(editSessionService.getOriginal()).toBeNull();
    });
  });

  describe('startSession', () => {
    it('should start a new session', () => {
      const data = { id: '1', name: 'Test Routine' };
      const result = editSessionService.startSession('routine', data);

      expect(result).toBe(true);
      expect(editSessionService.hasActiveSession()).toBe(true);
      expect(editSessionService.getDraft()).toEqual(data);
      expect(editSessionService.getOriginal()).toEqual(data);
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should create independent copies of data', () => {
      const data = { id: '1', name: 'Test Routine', exercises: [1, 2, 3] };
      editSessionService.startSession('routine', data);

      const draft = editSessionService.getDraft();
      const original = editSessionService.getOriginal();

      expect(draft).toEqual(original);
      expect(draft).not.toBe(original);
      expect(draft.exercises).not.toBe(original.exercises);
    });

    it('should set session info correctly', () => {
      const data = { id: '123', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      const session = editSessionService.getSession();
      expect(session.type).toBe('routine');
      expect(session.id).toBe('123');
      expect(session.startedAt).toBeGreaterThan(0);
    });
  });

  describe('updateDraft', () => {
    it('should update draft data', () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated Routine' });

      const draft = editSessionService.getDraft();
      expect(draft.name).toBe('Updated Routine');
      expect(draft.id).toBe('1');
    });

    it('should mark draft as dirty when changed', () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      expect(editSessionService.hasUnsavedChanges()).toBe(false);

      editSessionService.updateDraft({ name: 'Updated Routine' });

      expect(editSessionService.hasUnsavedChanges()).toBe(true);
    });

    it('should not mark draft as dirty if unchanged', () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Test Routine' });

      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should merge updates with existing draft', () => {
      const data = { id: '1', name: 'Test Routine', difficulty: 1 };
      editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated' });
      editSessionService.updateDraft({ difficulty: 2 });

      const draft = editSessionService.getDraft();
      expect(draft.name).toBe('Updated');
      expect(draft.difficulty).toBe(2);
      expect(draft.id).toBe('1');
    });

    it('should throw error if no active session', () => {
      expect(() => {
        editSessionService.updateDraft({ name: 'Test' });
      }).toThrow('No active edit session');
    });
  });

  describe('saveSession', () => {
    it('should save session and clear dirty flag', async () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated Routine' });
      expect(editSessionService.hasUnsavedChanges()).toBe(true);

      const saveFn = vi.fn().mockResolvedValue(true);
      await editSessionService.saveSession(saveFn);

      expect(saveFn).toHaveBeenCalledTimes(1);
      expect(saveFn).toHaveBeenCalledWith(editSessionService.getDraft());
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should update original to match draft after save', async () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated Routine' });

      const saveFn = vi.fn().mockResolvedValue(true);
      await editSessionService.saveSession(saveFn);

      const draft = editSessionService.getDraft();
      const original = editSessionService.getOriginal();

      expect(draft).toEqual(original);
    });

    it('should handle save errors', async () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      const saveFn = vi.fn().mockRejectedValue(new Error('Save failed'));

      await expect(editSessionService.saveSession(saveFn)).rejects.toThrow('Save failed');
    });

    it('should throw error if no active session', async () => {
      const saveFn = vi.fn().mockResolvedValue(true);

      await expect(editSessionService.saveSession(saveFn)).rejects.toThrow(
        'No active edit session'
      );
    });
  });

  describe('cancelSession', () => {
    it('should cancel session and clear data', () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      const result = editSessionService.cancelSession();

      expect(result).toBe(true);
      expect(editSessionService.hasActiveSession()).toBe(false);
      expect(editSessionService.getDraft()).toBeNull();
      expect(editSessionService.getOriginal()).toBeNull();
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should return true if no active session', () => {
      const result = editSessionService.cancelSession();
      expect(result).toBe(true);
    });

    it('should discard changes when cancelled', () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated Routine' });
      editSessionService.cancelSession();

      // Start new session with original data
      editSessionService.startSession('routine', data);

      const draft = editSessionService.getDraft();
      expect(draft.name).toBe('Test Routine'); // Original name, not updated
    });
  });

  describe('Event Listeners', () => {
    it('should notify listeners when session starts', () => {
      const listener = vi.fn();
      editSessionService.addListener(listener);

      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          session: expect.any(Object),
          draft: data,
          original: data,
          isDirty: false,
        })
      );
    });

    it('should notify listeners when draft is updated', () => {
      const listener = vi.fn();
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      editSessionService.addListener(listener);
      editSessionService.updateDraft({ name: 'Updated' });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          isDirty: true,
        })
      );
    });

    it('should allow removing listeners', () => {
      const listener = vi.fn();
      editSessionService.addListener(listener);
      editSessionService.removeListener(listener);

      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      expect(listener).not.toHaveBeenCalled();
    });

    it('should notify multiple listeners', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();

      editSessionService.addListener(listener1);
      editSessionService.addListener(listener2);

      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);
    });

    it('should handle listener errors gracefully', () => {
      const errorListener = vi.fn(() => {
        throw new Error('Listener error');
      });
      const normalListener = vi.fn();

      editSessionService.addListener(errorListener);
      editSessionService.addListener(normalListener);

      const data = { id: '1', name: 'Test Routine' };

      // Should not throw
      expect(() => {
        editSessionService.startSession('routine', data);
      }).not.toThrow();

      // Normal listener should still be called
      expect(normalListener).toHaveBeenCalledTimes(1);
    });
  });

  describe('Cleanup', () => {
    it('should clear all data on cleanup', () => {
      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);
      editSessionService.updateDraft({ name: 'Updated' });

      editSessionService.cleanup();

      expect(editSessionService.hasActiveSession()).toBe(false);
      expect(editSessionService.getDraft()).toBeNull();
      expect(editSessionService.getOriginal()).toBeNull();
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should clear all listeners on cleanup', () => {
      const listener = vi.fn();
      editSessionService.addListener(listener);

      editSessionService.cleanup();

      const data = { id: '1', name: 'Test Routine' };
      editSessionService.startSession('routine', data);

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('Deep Clone and Equality', () => {
    it('should deep clone nested objects', () => {
      const data = {
        id: '1',
        name: 'Test Routine',
        exercises: [
          { id: 1, name: 'Exercise 1' },
          { id: 2, name: 'Exercise 2' },
        ],
      };

      editSessionService.startSession('routine', data);

      const draft = editSessionService.getDraft();
      draft.exercises[0].name = 'Modified';

      const original = editSessionService.getOriginal();
      expect(original.exercises[0].name).toBe('Exercise 1'); // Should not be modified
    });

    it('should correctly detect deep equality', () => {
      const data1 = { id: '1', name: 'Test', nested: { value: 1 } };
      const data2 = { id: '1', name: 'Test', nested: { value: 1 } };

      editSessionService.startSession('routine', data1);
      editSessionService.updateDraft(data2);

      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should correctly detect deep inequality', () => {
      const data1 = { id: '1', name: 'Test', nested: { value: 1 } };
      const data2 = { id: '1', name: 'Test', nested: { value: 2 } };

      editSessionService.startSession('routine', data1);
      editSessionService.updateDraft(data2);

      expect(editSessionService.hasUnsavedChanges()).toBe(true);
    });
  });
});