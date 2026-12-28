/**
 * FilterStateService - Manages filter state with persistence across navigation
 * Prevents filter state reset on rerender and provides efficient state management
 */

import { logger } from '../utils/logger.js';

export class FilterStateService {
  constructor() {
    this.filters = {
      searchText: '',
      selectedCategories: [],
      selectedDifficulties: [],
      showAllCategories: true,
      showAllDifficulties: true,
      selectedMuscles: [],
      showAllMuscles: true,
      selectedEquipment: [],
      showAllEquipment: true,
      showFavoritesOnly: false,
    };
    this.listeners = new Set();
    this.debounceTimeout = null;
    this.pendingUpdates = null;
    this.debounceDelay = 150; // 150ms debounce for filter changes
  }

  /**
   * Update filters with optional debounce
   * @param {Object} updates - Filter updates
   * @param {boolean} debounce - Whether to debounce the update (default: true)
   */
  updateFilters(updates, debounce = true) {
    if (!updates || typeof updates !== 'object') return;

    if (debounce) {
      // Merge pending updates so rapid calls (e.g. typing then toggling a
      // filter) do not discard earlier changes.
      this.pendingUpdates = { ...(this.pendingUpdates || {}), ...updates };

      if (this.debounceTimeout) {
        clearTimeout(this.debounceTimeout);
      }

      this.debounceTimeout = setTimeout(() => {
        this.debounceTimeout = null;
        const pending = this.pendingUpdates;
        this.pendingUpdates = null;
        if (pending) this._applyUpdates(pending);
      }, this.debounceDelay);
    } else {
      // Immediate updates should include any pending debounced changes too.
      const merged = { ...(this.pendingUpdates || {}), ...updates };
      this.pendingUpdates = null;
      if (this.debounceTimeout) {
        clearTimeout(this.debounceTimeout);
        this.debounceTimeout = null;
      }
      this._applyUpdates(merged);
    }
  }

  /**
   * Apply filter updates immediately
   * @param {Object} updates - Filter updates
   * @private
   */
  _applyUpdates(updates) {
    // Clone arrays to prevent shared reference mutations
    const cloned = { ...this.filters };
    Object.keys(updates).forEach((key) => {
      const value = updates[key];
      if (Array.isArray(value)) {
        cloned[key] = [...value];
      } else {
        cloned[key] = value;
      }
    });
    this.filters = cloned;
    this.notifyListeners();
  }

  /**
   * Get current filters (returns a copy to prevent mutation)
   * @returns {Object} Current filters
   */
  getFilters() {
    // Deep clone arrays to prevent nested mutation
    const copy = { ...this.filters };
    Object.keys(copy).forEach((key) => {
      if (Array.isArray(copy[key])) {
        copy[key] = [...copy[key]];
      }
    });
    return copy;
  }

  /**
   * Get a specific filter value
   * @param {string} key - Filter key
   * @returns {*} Filter value
   */
  getFilter(key) {
    return this.filters[key];
  }

  /**
   * Reset all filters to default values
   */
  resetFilters() {
    if (this.debounceTimeout) {
      clearTimeout(this.debounceTimeout);
      this.debounceTimeout = null;
    }
    this.pendingUpdates = null;
    this.filters = {
      searchText: '',
      selectedCategories: [],
      selectedDifficulties: [],
      showAllCategories: true,
      showAllDifficulties: true,
      selectedMuscles: [],
      showAllMuscles: true,
      selectedEquipment: [],
      showAllEquipment: true,
      showFavoritesOnly: false,
    };
    this.notifyListeners();
  }

  /**
   * Add listener for filter changes
   * @param {Function} listener - Callback function
   */
  addListener(listener) {
    this.listeners.add(listener);
  }

  /**
   * Remove listener
   * @param {Function} listener - Callback function to remove
   */
  removeListener(listener) {
    this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of filter changes
   * @private
   */
  notifyListeners() {
    const filters = this.getFilters();
    this.listeners.forEach((listener) => {
      try {
        listener(filters);
      } catch (error) {
        logger.error('[FilterStateService] Listener error:', error);
      }
    });
  }

  /**
   * Cleanup all resources
   */
  cleanup() {
    if (this.debounceTimeout) {
      clearTimeout(this.debounceTimeout);
      this.debounceTimeout = null;
    }
    this.pendingUpdates = null;
    this.listeners.clear();
  }

  /**
   * Compute filtered exercises based on current filters
   * M6 FIX: Document that results are read-only references to cache data
   * @param {Array} exercises - Array of exercises to filter
   * @param {Array} favoriteExerciseIds - Array of favorite exercise IDs
   * @returns {Array} Filtered exercises (read-only references to cache - do not mutate)
   */
  computeFilteredExercises(exercises, favoriteExerciseIds = []) {
    const filters = this.getFilters();
    let filtered = exercises;

    // Apply favorites filter first
    if (filters.showFavoritesOnly) {
      const favoriteSet = new Set((favoriteExerciseIds || []).map((id) => String(id)));
      filtered = filtered.filter((exercise) => favoriteSet.has(String(exercise.id)));
    }

    // Apply search filter - search across multiple fields
    if (filters.searchText) {
      const search = filters.searchText.toLowerCase();
      filtered = filtered.filter((ex) => {
        const nameMatch = ex.name?.toLowerCase().includes(search);
        const descriptionMatch = ex.description?.toLowerCase().includes(search);
        const equipmentMatch = Array.isArray(ex.equipment)
          ? ex.equipment.some((eq) => String(eq).toLowerCase().includes(search))
          : false;
        const muscleMatch = Array.isArray(ex.muscles)
          ? ex.muscles.some((m) => String(m).toLowerCase().includes(search))
          : false;
        return nameMatch || descriptionMatch || equipmentMatch || muscleMatch;
      });
    }

    // Apply category filter
    if (!filters.showAllCategories && filters.selectedCategories.length > 0) {
      filtered = filtered.filter((ex) => {
        const exCats = Array.isArray(ex.categories)
          ? ex.categories
          : ex.categories
            ? [ex.categories]
            : [];
        return exCats.some((categoryId) => filters.selectedCategories.includes(categoryId));
      });
    }

    // Apply difficulty filter
    if (!filters.showAllDifficulties && filters.selectedDifficulties.length > 0) {
      filtered = filtered.filter((ex) => {
        const exerciseDiffIds = Array.isArray(ex.difficulty)
          ? ex.difficulty
          : [ex.difficulty];
        return filters.selectedDifficulties.some((difficultyId) =>
          exerciseDiffIds.includes(difficultyId),
        );
      });
    }

    // Apply muscle filter
    if (!filters.showAllMuscles && filters.selectedMuscles.length > 0) {
      filtered = filtered.filter((ex) => {
        const exMuscles = Array.isArray(ex.muscles)
          ? ex.muscles
          : ex.muscles
            ? [ex.muscles]
            : [];
        const exSecondaryMuscles = Array.isArray(ex.muscles_secondary)
          ? ex.muscles_secondary
          : ex.muscles_secondary
            ? [ex.muscles_secondary]
            : [];
        const allMuscleIds = [...exMuscles, ...exSecondaryMuscles];
        return allMuscleIds.some((muscleId) => filters.selectedMuscles.includes(muscleId));
      });
    }

    // Apply equipment filter
    if (!filters.showAllEquipment && filters.selectedEquipment.length > 0) {
      filtered = filtered.filter((ex) => {
        const exEquipment = Array.isArray(ex.equipment)
          ? ex.equipment
          : ex.equipment
            ? [ex.equipment]
            : [];
        return exEquipment.some((eqId) => filters.selectedEquipment.includes(eqId));
      });
    }

    return filtered;
  }
}

// Export singleton instance
export const filterStateService = new FilterStateService();