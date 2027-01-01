// Tests for Filter State Service
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { filterStateService } from '../../js/services/filter-state-service.js';

describe('FilterStateService', () => {
  beforeEach(() => {
    // Reset filters before each test
    filterStateService.resetFilters();
  });

  afterEach(() => {
    // Cleanup after each test
    filterStateService.cleanup();
  });

  describe('Initial State', () => {
    it('should have default filter values', () => {
      const filters = filterStateService.getFilters();

      expect(filters.searchText).toBe('');
      expect(filters.selectedCategories).toEqual([]);
      expect(filters.selectedDifficulties).toEqual([]);
      expect(filters.showAllCategories).toBe(true);
      expect(filters.showAllDifficulties).toBe(true);
      expect(filters.selectedMuscles).toEqual([]);
      expect(filters.showAllMuscles).toBe(true);
      expect(filters.selectedEquipment).toEqual([]);
      expect(filters.showAllEquipment).toBe(true);
      expect(filters.showFavoritesOnly).toBe(false);
    });

    it('should return a copy of filters to prevent mutation', () => {
      const filters1 = filterStateService.getFilters();
      const filters2 = filterStateService.getFilters();

      expect(filters1).not.toBe(filters2);
      expect(filters1).toEqual(filters2);
    });
  });

  describe('updateFilters', () => {
    it('should update filters immediately when debounce is false', () => {
      filterStateService.updateFilters({ searchText: 'test' }, false);

      const filters = filterStateService.getFilters();
      expect(filters.searchText).toBe('test');
    });

    it('should debounce filter updates by default', async () => {
      filterStateService.updateFilters({ searchText: 'test' });

      // Should not be updated immediately
      let filters = filterStateService.getFilters();
      expect(filters.searchText).toBe('');

      // Wait for debounce
      await new Promise((resolve) => setTimeout(resolve, 200));

      // Should be updated after debounce
      filters = filterStateService.getFilters();
      expect(filters.searchText).toBe('test');
    });

    it('should only apply the last update when debouncing', async () => {
      filterStateService.updateFilters({ searchText: 'first' });
      filterStateService.updateFilters({ searchText: 'second' });
      filterStateService.updateFilters({ searchText: 'final' });

      // Wait for debounce
      await new Promise((resolve) => setTimeout(resolve, 200));

      const filters = filterStateService.getFilters();
      expect(filters.searchText).toBe('final');
    });

    it('should merge updates with existing filters', () => {
      filterStateService.updateFilters({ searchText: 'test' }, false);
      filterStateService.updateFilters({ showFavoritesOnly: true }, false);

      const filters = filterStateService.getFilters();
      expect(filters.searchText).toBe('test');
      expect(filters.showFavoritesOnly).toBe(true);
    });
  });

  describe('getFilter', () => {
    it('should return specific filter value', () => {
      filterStateService.updateFilters({ searchText: 'test' }, false);

      const value = filterStateService.getFilter('searchText');
      expect(value).toBe('test');
    });

    it('should return undefined for non-existent filter', () => {
      const value = filterStateService.getFilter('nonExistent');
      expect(value).toBeUndefined();
    });
  });

  describe('resetFilters', () => {
    it('should reset all filters to default values', () => {
      filterStateService.updateFilters(
        {
          searchText: 'test',
          selectedCategories: [1, 2],
          showFavoritesOnly: true,
        },
        false
      );

      filterStateService.resetFilters();

      const filters = filterStateService.getFilters();
      expect(filters.searchText).toBe('');
      expect(filters.selectedCategories).toEqual([]);
      expect(filters.showFavoritesOnly).toBe(false);
    });
  });

  describe('Event Listeners', () => {
    it('should notify listeners when filters change', () => {
      const listener = vi.fn();
      filterStateService.addListener(listener);

      filterStateService.updateFilters({ searchText: 'test' }, false);

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(expect.objectContaining({ searchText: 'test' }));
    });

    it('should allow removing listeners', () => {
      const listener = vi.fn();
      filterStateService.addListener(listener);
      filterStateService.removeListener(listener);

      filterStateService.updateFilters({ searchText: 'test' }, false);

      expect(listener).not.toHaveBeenCalled();
    });

    it('should notify multiple listeners', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();

      filterStateService.addListener(listener1);
      filterStateService.addListener(listener2);

      filterStateService.updateFilters({ searchText: 'test' }, false);

      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);
    });

    it('should handle listener errors gracefully', () => {
      const errorListener = vi.fn(() => {
        throw new Error('Listener error');
      });
      const normalListener = vi.fn();

      filterStateService.addListener(errorListener);
      filterStateService.addListener(normalListener);

      // Should not throw
      expect(() => {
        filterStateService.updateFilters({ searchText: 'test' }, false);
      }).not.toThrow();

      // Normal listener should still be called
      expect(normalListener).toHaveBeenCalledTimes(1);
    });
  });

  describe('computeFilteredExercises', () => {
    const mockExercises = [
      { id: 1, name: 'Push-up', categories: [1], difficulty: 1, muscles: [1], equipment: [1] },
      { id: 2, name: 'Pull-up', categories: [2], difficulty: 2, muscles: [2], equipment: [2] },
      {
        id: 3,
        name: 'Squat',
        categories: [1, 2],
        difficulty: 1,
        muscles: [1, 2],
        equipment: [1, 2],
      },
    ];

    it('should return all exercises when no filters applied', () => {
      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(3);
    });

    it('should filter by search text', () => {
      filterStateService.updateFilters({ searchText: 'push' }, false);

      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Push-up');
    });

    it('should filter by category', () => {
      filterStateService.updateFilters(
        {
          showAllCategories: false,
          selectedCategories: [1],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(2);
      expect(result.map((ex) => ex.id)).toEqual([1, 3]);
    });

    it('should filter by difficulty', () => {
      filterStateService.updateFilters(
        {
          showAllDifficulties: false,
          selectedDifficulties: [1],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(2);
      expect(result.map((ex) => ex.id)).toEqual([1, 3]);
    });

    it('should filter by muscle', () => {
      filterStateService.updateFilters(
        {
          showAllMuscles: false,
          selectedMuscles: [1],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(2);
      expect(result.map((ex) => ex.id)).toEqual([1, 3]);
    });

    it('should filter by equipment', () => {
      filterStateService.updateFilters(
        {
          showAllEquipment: false,
          selectedEquipment: [1],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(2);
      expect(result.map((ex) => ex.id)).toEqual([1, 3]);
    });

    it('should filter by favorites', () => {
      filterStateService.updateFilters({ showFavoritesOnly: true }, false);

      const favoriteIds = ['1', '3'];
      const result = filterStateService.computeFilteredExercises(mockExercises, favoriteIds);

      expect(result).toHaveLength(2);
      expect(result.map((ex) => ex.id)).toEqual([1, 3]);
    });

    it('should apply multiple filters together', () => {
      filterStateService.updateFilters(
        {
          searchText: 'up',
          showAllCategories: false,
          selectedCategories: [1],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(mockExercises);
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Push-up');
    });

    it('should handle exercises with array categories', () => {
      const exercises = [
        { id: 1, name: 'Test', categories: [1, 2] },
        { id: 2, name: 'Test 2', categories: [2, 3] },
      ];

      filterStateService.updateFilters(
        {
          showAllCategories: false,
          selectedCategories: [2],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(exercises);
      expect(result).toHaveLength(2);
    });

    it('should handle exercises with single category value', () => {
      const exercises = [
        { id: 1, name: 'Test', categories: 1 },
        { id: 2, name: 'Test 2', categories: 2 },
      ];

      filterStateService.updateFilters(
        {
          showAllCategories: false,
          selectedCategories: [1],
        },
        false
      );

      const result = filterStateService.computeFilteredExercises(exercises);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(1);
    });
  });

  describe('Cleanup', () => {
    it('should clear all listeners on cleanup', () => {
      const listener = vi.fn();
      filterStateService.addListener(listener);

      filterStateService.cleanup();

      filterStateService.updateFilters({ searchText: 'test' }, false);

      expect(listener).not.toHaveBeenCalled();
    });

    it('should clear debounce timeout on cleanup', () => {
      filterStateService.updateFilters({ searchText: 'test' });

      filterStateService.cleanup();

      // Wait for potential debounce
      return new Promise((resolve) => setTimeout(resolve, 200)).then(() => {
        const filters = filterStateService.getFilters();
        expect(filters.searchText).toBe('');
      });
    });
  });
});
