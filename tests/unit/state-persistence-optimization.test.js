/**
 * Tests for state persistence optimization (BUG-004)
 * Verifies that only user data is persisted to localStorage, not reference data
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getState, updateState, initializeState } from '../../js/services/state.js';

describe('State Persistence Optimization (BUG-004)', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
    // Reset state
    initializeState();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('extractPersistableData', () => {
    it('should only persist user data keys', () => {
      // Set up state with both user data and reference data
      const testState = {
        activeWorkout: { id: 'workout-1', exercises: [] },
        history: [{ id: 'workout-1', date: '2024-01-01' }],
        user: { name: 'Test User', onboardingCompleted: true },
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

      updateState(testState);

      // Get what was actually persisted
      const persisted = JSON.parse(localStorage.getItem('state'));

      // Should have user data
      expect(persisted.activeWorkout).toBeDefined();
      // D-4 FIX: history is no longer persisted to localStorage (IDB-only)
      expect(persisted.history).toBeUndefined();
      expect(persisted.user).toBeDefined();
      expect(persisted.settings).toBeDefined();

      // Should NOT have reference data
      expect(persisted.exercises).toBeUndefined();
      expect(persisted.routines).toBeUndefined();
      expect(persisted.categories).toBeUndefined();
      expect(persisted.equipment).toBeUndefined();
      expect(persisted.muscles).toBeUndefined();
      expect(persisted.difficulties).toBeUndefined();
      expect(persisted.modules).toBeUndefined();
      expect(persisted.aiConfigs).toBeUndefined();
    });

    it('should reduce localStorage size significantly', () => {
      // Create large reference data
      const largeExercises = Array.from({ length: 127 }, (_, i) => ({
        id: i + 1,
        name: `Exercise ${i + 1}`,
        description: 'A'.repeat(100),
        instructions: 'B'.repeat(200),
      }));

      const largeRoutines = Array.from({ length: 50 }, (_, i) => ({
        id: i + 1,
        name: `Routine ${i + 1}`,
        exercises: largeExercises.slice(0, 10),
      }));

      // Update state with large reference data
      updateState({
        exercises: largeExercises,
        routines: largeRoutines,
        user: { name: 'Test User' },
      });

      // Check localStorage size
      const persisted = localStorage.getItem('state');
      const persistedSize = persisted.length;

      // Calculate what the full state size would be
      const fullState = getState();
      const fullStateSize = JSON.stringify(fullState).length;

      // Persisted size should be much smaller
      expect(persistedSize).toBeLessThan(fullStateSize);
      expect(persistedSize).toBeLessThan(1000); // Should be under 1KB
    });
  });

  describe('updateState with silent mode', () => {
    it('should not persist to localStorage when silent is true', () => {
      const testState = {
        user: { name: 'Test User' },
        settings: { units: 'metric' },
      };

      updateState(testState, { silent: true });

      // Should not be persisted
      const persisted = localStorage.getItem('state');
      expect(persisted).toBeNull();
    });

    it('should persist to localStorage when silent is false', () => {
      const testState = {
        user: { name: 'Test User' },
        settings: { units: 'metric' },
      };

      updateState(testState, { silent: false });

      // Should be persisted
      const persisted = JSON.parse(localStorage.getItem('state'));
      expect(persisted.user).toBeDefined();
      expect(persisted.settings).toBeDefined();
    });
  });

  describe('initializeState', () => {
    it('should initialize with default state when no saved state exists', () => {
      initializeState();
      const state = getState();

      expect(state.activeWorkout).toBeNull();
      expect(state.history).toEqual([]);
      expect(state.user).toBeDefined();
      expect(state.settings).toBeDefined();
    });

    it('should load saved user data from localStorage', () => {
      const savedState = {
        user: { name: 'Saved User', onboardingCompleted: true },
        settings: { units: 'imperial' },
        history: [{ id: 'workout-1' }],
      };

      localStorage.setItem('state', JSON.stringify(savedState));
      initializeState();

      const state = getState();
      expect(state.user.name).toBe('Saved User');
      expect(state.settings.units).toBe('imperial');
      expect(state.history).toHaveLength(1);
    });

    it('should handle corrupted localStorage gracefully', () => {
      localStorage.setItem('state', 'invalid json{');

      // Should not throw
      expect(() => initializeState()).not.toThrow();

      const state = getState();
      expect(state).toBeDefined();
    });
  });

  describe('pagehide persistence', () => {
    it('should persist state on pagehide event', () => {
      const testState = {
        user: { name: 'Test User' },
        settings: { units: 'metric' },
      };

      updateState(testState);

      // Simulate pagehide event
      const event = new Event('pagehide');
      document.dispatchEvent(event);

      // Should be persisted
      const persisted = JSON.parse(localStorage.getItem('state'));
      expect(persisted.user).toBeDefined();
      expect(persisted.settings).toBeDefined();
    });
  });

  describe('state size optimization', () => {
    it('should keep localStorage size small even with large reference data', () => {
      // Create large reference data
      const largeData = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        name: `Item ${i}`,
        data: 'X'.repeat(100),
      }));

      // Update state with large reference data
      updateState({
        exercises: largeData,
        routines: largeData,
        user: { name: 'Test User' },
      });

      // Check localStorage size
      const persisted = localStorage.getItem('state');
      const sizeKB = persisted.length / 1024;

      // Should be very small (under 10KB)
      expect(sizeKB).toBeLessThan(10);
    });

    it('should not include reference data in persisted state', () => {
      updateState({
        exercises: [{ id: 1, name: 'Test' }],
        routines: [{ id: 1, name: 'Test' }],
        user: { name: 'Test User' },
      });

      const persisted = JSON.parse(localStorage.getItem('state'));

      // Reference data should not be present
      expect(persisted.exercises).toBeUndefined();
      expect(persisted.routines).toBeUndefined();

      // User data should be present
      expect(persisted.user).toBeDefined();
    });
  });
});
