/**
 * Tests for state cleanup migration service
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  migrateStateCleanup,
  isMigrationComplete,
  resetMigration,
  getMigrationStatus,
} from '../../js/services/state-migration-service.js';

describe('State Cleanup Migration Service', () => {
  beforeEach(() => {
    localStorage.clear();
    resetMigration();
  });

  afterEach(() => {
    localStorage.clear();
    resetMigration();
  });

  describe('migrateStateCleanup', () => {
    it('should remove reference data from localStorage', async () => {
      const stateWithReferenceData = {
        user: { name: 'Test User' },
        settings: { units: 'metric' },
        exercises: [{ id: 1, name: 'Push-Up' }],
        routines: [{ id: 1, name: 'Routine 1' }],
        categories: [{ id: 1, name: 'Category 1' }],
        equipment: [{ id: 1, name: 'Equipment 1' }],
        muscles: [{ id: 1, name: 'Muscle 1' }],
        difficulties: [{ id: 1, name: 'Difficulty 1' }],
        modules: [{ id: 1, name: 'Module 1' }],
        aiConfigs: [{ id: 1, name: 'AI Config 1' }],
      };

      localStorage.setItem('state', JSON.stringify(stateWithReferenceData));

      const result = await migrateStateCleanup();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(false);
      expect(result.sizeReduction).toBeGreaterThan(0);

      // Verify reference data was removed
      const cleaned = JSON.parse(localStorage.getItem('state'));
      expect(cleaned.exercises).toBeUndefined();
      expect(cleaned.routines).toBeUndefined();
      expect(cleaned.categories).toBeUndefined();
      expect(cleaned.equipment).toBeUndefined();
      expect(cleaned.muscles).toBeUndefined();
      expect(cleaned.difficulties).toBeUndefined();
      expect(cleaned.modules).toBeUndefined();
      expect(cleaned.aiConfigs).toBeUndefined();

      // Verify user data was preserved
      expect(cleaned.user).toBeDefined();
      expect(cleaned.settings).toBeDefined();
    });

    it('should skip if migration already completed', async () => {
      localStorage.setItem(
        'state',
        JSON.stringify({
          user: { name: 'Test User' },
          exercises: [{ id: 1 }],
        })
      );

      // First migration
      const result1 = await migrateStateCleanup();
      expect(result1.success).toBe(true);
      expect(result1.skipped).toBe(false);

      // Second migration should skip
      const result2 = await migrateStateCleanup();
      expect(result2.success).toBe(true);
      expect(result2.skipped).toBe(true);
    });

    it('should skip if no state exists', async () => {
      const result = await migrateStateCleanup();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(true);
    });

    it('should skip if no reference data exists', async () => {
      localStorage.setItem(
        'state',
        JSON.stringify({
          user: { name: 'Test User' },
          settings: { units: 'metric' },
        })
      );

      const result = await migrateStateCleanup();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(true);
    });

    it('should handle corrupted state gracefully', async () => {
      localStorage.setItem('state', 'invalid json{');

      const result = await migrateStateCleanup();

      expect(result.success).toBe(true);
      expect(result.skipped).toBe(true);
      expect(result.message).toContain('Corrupted');
    });

    it('should preserve user data during cleanup', async () => {
      const originalState = {
        user: { name: 'Test User', onboardingCompleted: true },
        settings: { units: 'imperial' },
        history: [{ id: 'workout-1', date: '2024-01-01' }],
        exercises: [{ id: 1, name: 'Push-Up' }],
      };

      localStorage.setItem('state', JSON.stringify(originalState));

      await migrateStateCleanup();

      const cleaned = JSON.parse(localStorage.getItem('state'));

      expect(cleaned.user.name).toBe('Test User');
      expect(cleaned.user.onboardingCompleted).toBe(true);
      expect(cleaned.settings.units).toBe('imperial');
      expect(cleaned.history).toHaveLength(1);
    });

    it('should provide default values for missing user data', async () => {
      const minimalState = {
        exercises: [{ id: 1 }],
      };

      localStorage.setItem('state', JSON.stringify(minimalState));

      await migrateStateCleanup();

      const cleaned = JSON.parse(localStorage.getItem('state'));

      expect(cleaned.user).toBeDefined();
      expect(cleaned.user.name).toBe('User');
      expect(cleaned.settings).toBeDefined();
      expect(cleaned.settings.units).toBe('metric');
    });
  });

  describe('isMigrationComplete', () => {
    it('should return false before migration', () => {
      expect(isMigrationComplete()).toBe(false);
    });

    it('should return true after migration', async () => {
      localStorage.setItem(
        'state',
        JSON.stringify({
          exercises: [{ id: 1 }],
        })
      );

      await migrateStateCleanup();

      expect(isMigrationComplete()).toBe(true);
    });
  });

  describe('resetMigration', () => {
    it('should reset migration status', async () => {
      localStorage.setItem(
        'state',
        JSON.stringify({
          exercises: [{ id: 1 }],
        })
      );

      await migrateStateCleanup();
      expect(isMigrationComplete()).toBe(true);

      resetMigration();
      expect(isMigrationComplete()).toBe(false);
    });
  });

  describe('getMigrationStatus', () => {
    it('should return correct status before migration', () => {
      localStorage.setItem(
        'state',
        JSON.stringify({
          exercises: [{ id: 1 }],
        })
      );

      const status = getMigrationStatus();

      expect(status.isComplete).toBe(false);
      expect(status.hasReferenceData).toBe(true);
      expect(status.stateSize).toBeGreaterThan(0);
    });

    it('should return correct status after migration', async () => {
      localStorage.setItem(
        'state',
        JSON.stringify({
          exercises: [{ id: 1 }],
        })
      );

      await migrateStateCleanup();

      const status = getMigrationStatus();

      expect(status.isComplete).toBe(true);
      expect(status.hasReferenceData).toBe(false);
    });

    it('should handle empty localStorage', () => {
      const status = getMigrationStatus();

      expect(status.isComplete).toBe(false);
      expect(status.hasReferenceData).toBe(false);
      expect(status.stateSize).toBe(0);
    });
  });
});
