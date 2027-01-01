// Tests for Edit Session Service
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { editSessionService } from '../../js/services/edit-session-service.js';

describe('EditSessionService', () => {
  beforeEach(() => {
    // Reset service before each test
    editSessionService.cleanup();
    // Mock window.confirm to always return true in tests
    window.confirm = vi.fn(() => true);
    // Mock showConfirmation to always return true (service uses this for dirty state warnings)
    vi.mock('../../js/services/confirmation-modal.js', () => ({
      showConfirmation: vi.fn(() => Promise.resolve(true)),
    }));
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
    it('should start a new session', async () => {
      const data = { id: '1', name: 'Test Routine' };
      const result = await editSessionService.startSession('routine', data);

      expect(result).toBe(true);
      expect(editSessionService.hasActiveSession()).toBe(true);
      expect(editSessionService.getDraft()).toEqual(data);
      expect(editSessionService.getOriginal()).toEqual(data);
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should create independent copies of data', async () => {
      const data = { id: '1', name: 'Test Routine', exercises: [1, 2, 3] };
      await editSessionService.startSession('routine', data);

      const draft = editSessionService.getDraft();
      const original = editSessionService.getOriginal();

      expect(draft).toEqual(original);
      expect(draft).not.toBe(original);
      expect(draft.exercises).not.toBe(original.exercises);
    });

    it('should set session info correctly', async () => {
      const data = { id: '123', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      const session = editSessionService.getSession();
      expect(session.type).toBe('routine');
      expect(session.id).toBe('123');
      expect(session.startedAt).toBeGreaterThan(0);
    });
  });

  describe('updateDraft', () => {
    it('should update draft data', async () => {
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated Routine' });

      const draft = editSessionService.getDraft();
      expect(draft.name).toBe('Updated Routine');
      expect(draft.id).toBe('1');
    });

    it('should mark draft as dirty when changed', async () => {
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      expect(editSessionService.hasUnsavedChanges()).toBe(false);

      editSessionService.updateDraft({ name: 'Updated Routine' });

      expect(editSessionService.hasUnsavedChanges()).toBe(true);
    });

    it('should not mark draft as dirty if unchanged', async () => {
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Test Routine' });

      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should merge updates with existing draft', async () => {
      const data = { id: '1', name: 'Test Routine', difficulty: 1 };
      await editSessionService.startSession('routine', data);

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
    it('should cancel session and clear data', async () => {
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      const result = await editSessionService.cancelSession();

      expect(result).toBe(true);
      expect(editSessionService.hasActiveSession()).toBe(false);
      expect(editSessionService.getDraft()).toBeNull();
      expect(editSessionService.getOriginal()).toBeNull();
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should return true if no active session', async () => {
      const result = await editSessionService.cancelSession();
      expect(result).toBe(true);
    });

    it('should discard changes when cancelled', async () => {
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      editSessionService.updateDraft({ name: 'Updated Routine' });
      await editSessionService.cancelSession();

      // Start new session with original data
      await editSessionService.startSession('routine', data);

      const draft = editSessionService.getDraft();
      expect(draft.name).toBe('Test Routine'); // Original name, not updated
    });
  });

  describe('Event Listeners', () => {
    it('should notify listeners when session starts', async () => {
      const listener = vi.fn();
      editSessionService.addListener(listener);

      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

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

    it('should notify listeners when draft is updated', async () => {
      const listener = vi.fn();
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      editSessionService.addListener(listener);
      editSessionService.updateDraft({ name: 'Updated' });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          isDirty: true,
        })
      );
    });

    it('should allow removing listeners', async () => {
      const listener = vi.fn();
      editSessionService.addListener(listener);
      editSessionService.removeListener(listener);

      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      expect(listener).not.toHaveBeenCalled();
    });

    it('should notify multiple listeners', async () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();

      editSessionService.addListener(listener1);
      editSessionService.addListener(listener2);

      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);
    });

    it('should handle listener errors gracefully', async () => {
      const errorListener = vi.fn(() => {
        throw new Error('Listener error');
      });
      const normalListener = vi.fn();

      editSessionService.addListener(errorListener);
      editSessionService.addListener(normalListener);

      const data = { id: '1', name: 'Test Routine' };

      // Should not throw
      await expect(editSessionService.startSession('routine', data)).resolves.toBe(true);

      // Normal listener should still be called
      expect(normalListener).toHaveBeenCalledTimes(1);
    });
  });

  describe('Cleanup', () => {
    it('should clear all data on cleanup', async () => {
      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);
      editSessionService.updateDraft({ name: 'Updated' });

      editSessionService.cleanup();

      expect(editSessionService.hasActiveSession()).toBe(false);
      expect(editSessionService.getDraft()).toBeNull();
      expect(editSessionService.getOriginal()).toBeNull();
      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should clear all listeners on cleanup', async () => {
      const listener = vi.fn();
      editSessionService.addListener(listener);

      editSessionService.cleanup();

      const data = { id: '1', name: 'Test Routine' };
      await editSessionService.startSession('routine', data);

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('Deep Clone and Equality', () => {
    it('should deep clone nested objects', async () => {
      const data = {
        id: '1',
        name: 'Test Routine',
        exercises: [
          { id: 1, name: 'Exercise 1' },
          { id: 2, name: 'Exercise 2' },
        ],
      };

      await editSessionService.startSession('routine', data);

      const draft = editSessionService.getDraft();
      draft.exercises[0].name = 'Modified';

      const original = editSessionService.getOriginal();
      expect(original.exercises[0].name).toBe('Exercise 1'); // Should not be modified
    });

    it('should correctly detect deep equality', async () => {
      const data1 = { id: '1', name: 'Test', nested: { value: 1 } };
      const data2 = { id: '1', name: 'Test', nested: { value: 1 } };

      await editSessionService.startSession('routine', data1);
      editSessionService.updateDraft(data2);

      expect(editSessionService.hasUnsavedChanges()).toBe(false);
    });

    it('should correctly detect deep inequality', async () => {
      const data1 = { id: '1', name: 'Test', nested: { value: 1 } };
      const data2 = { id: '1', name: 'Test', nested: { value: 2 } };

      await editSessionService.startSession('routine', data1);
      editSessionService.updateDraft(data2);

      expect(editSessionService.hasUnsavedChanges()).toBe(true);
    });
  });
});
