import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  migrateWorkoutHistory,
  resetMigration,
  getMigrationStatus,
} from '../../js/services/migration-service.js';
import { initializeState, getState, updateState } from '../../js/services/state.js';

// Mock database functions
vi.mock('../../js/services/database.js', () => ({
  storeWorkouts: vi.fn(() => Promise.resolve({ success: true, count: 0 })),
  loadWorkouts: vi.fn(() => Promise.resolve([])),
}));

describe('Migration Service', () => {
  beforeEach(() => {
    // Reset state and migration status before each test
    localStorage.clear();
    resetMigration();
    initializeState();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('migrateWorkoutHistory', () => {
    it('should skip migration if already completed', async () => {
      // Mark as migrated
      localStorage.setItem('workout-history-migrated-v1', 'true');

      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(true);
      expect(result.reason).toBe('Already migrated');
    });

    it('should skip migration if no history exists', async () => {
      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(true);
      expect(result.reason).toBe('No migration needed');
    });

    it('should skip migration if all items already have IDs', async () => {
      const historyWithIds = [
        { id: 'workout-123-abc', date: '2024-01-01', routine: {} },
        { id: 'workout-456-def', date: '2024-01-02', routine: {} },
      ];

      updateState({ history: historyWithIds });

      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(true);
      expect(result.reason).toBe('No migration needed');
    });

    it('should migrate history items without IDs', async () => {
      const historyWithoutIds = [
        { date: '2024-01-01', routine: { name: 'Push Day' } },
        { date: '2024-01-02', routine: { name: 'Pull Day' } },
      ];

      updateState({ history: historyWithoutIds });

      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(true);
      expect(result.migrated).toBe(2);
      expect(result.total).toBe(2);

      // Verify state was updated with IDs
      const state = getState();
      expect(state.history).toHaveLength(2);
      expect(state.history[0].id).toMatch(/^workout-\d+-[a-z0-9]+$/);
      expect(state.history[1].id).toMatch(/^workout-\d+-[a-z0-9]+$/);

      // Verify IDs are different
      expect(state.history[0].id).not.toBe(state.history[1].id);
    });

    it('should preserve existing IDs during migration', async () => {
      const mixedHistory = [
        { id: 'existing-id-123', date: '2024-01-01', routine: {} },
        { date: '2024-01-02', routine: {} }, // No ID
      ];

      updateState({ history: mixedHistory });

      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(true);
      expect(result.total).toBe(2); // Total items processed

      const state = getState();
      expect(state.history[0].id).toBe('existing-id-123'); // Preserved
      expect(state.history[1].id).toMatch(/^workout-\d+-[a-z0-9]+$/); // Generated
    });

    it('should not duplicate workouts already in IndexedDB', async () => {
      const { loadWorkouts } = await import('../../js/services/database.js');

      // Simulate one workout already in IndexedDB
      loadWorkouts.mockResolvedValueOnce([{ id: 'workout-123-abc', date: '2024-01-01' }]);

      const history = [
        { id: 'workout-123-abc', date: '2024-01-01' }, // Already in DB
        { date: '2024-01-02' }, // Needs migration
      ];

      updateState({ history });

      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(true);
      expect(result.migrated).toBe(1); // Only the new one
      expect(result.skipped).toBe(1); // One already existed
    });

    it('should handle migration errors gracefully', async () => {
      const { storeWorkouts } = await import('../../js/services/database.js');

      // Simulate database error
      storeWorkouts.mockRejectedValueOnce(new Error('Database error'));

      const history = [{ date: '2024-01-01', routine: {} }];

      updateState({ history });

      const result = await migrateWorkoutHistory();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Database error');
      expect(result.migrated).toBe(0);

      // Migration should not be marked as complete on error
      expect(getMigrationStatus().completed).toBe(false);
    });

    it('should mark migration as complete after successful migration', async () => {
      const history = [{ date: '2024-01-01', routine: {} }];

      updateState({ history });

      await migrateWorkoutHistory();

      expect(getMigrationStatus().completed).toBe(true);
      expect(localStorage.getItem('workout-history-migrated-v1')).toBe('true');
    });
  });

  describe('resetMigration', () => {
    it('should reset migration status', async () => {
      // Complete a migration
      localStorage.setItem('workout-history-migrated-v1', 'true');
      expect(getMigrationStatus().completed).toBe(true);

      // Reset
      resetMigration();
      expect(getMigrationStatus().completed).toBe(false);
      expect(localStorage.getItem('workout-history-migrated-v1')).toBeNull();
    });
  });

  describe('getMigrationStatus', () => {
    it('should return correct status', () => {
      const status = getMigrationStatus();

      expect(status).toHaveProperty('completed');
      expect(status).toHaveProperty('key');
      expect(status.key).toBe('workout-history-migrated-v1');
      expect(typeof status.completed).toBe('boolean');
    });
  });
});
