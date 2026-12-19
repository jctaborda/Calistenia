/**
 * Migration Service - Handles workout history data migrations
 */

import { getState, updateState } from './state.js';
import { storeWorkouts, loadWorkouts } from './database.js';

const MIGRATION_KEY = 'workout_history_migrated';

/**
 * Migrate workout history items to add IDs if missing
 * @returns {Promise<{success: boolean, skipped?: boolean, reason?: string, migrated?: number, total?: number}>}
 */
export async function migrateWorkoutHistory() {
  try {
    // Check if already migrated
    const migrationStatus = localStorage.getItem(MIGRATION_KEY);
    if (migrationStatus === 'complete') {
      return {
        success: true,
        skipped: true,
        reason: 'Already migrated',
      };
    }

    const state = getState();
    const history = state.history || [];

    // Skip if no history exists
    if (history.length === 0) {
      return {
        success: true,
        skipped: true,
        reason: 'No migration needed',
      };
    }

    // Check if all items already have IDs
    const itemsWithoutIds = history.filter((item) => !item.id);
    if (itemsWithoutIds.length === 0) {
      return {
        success: true,
        skipped: true,
        reason: 'No migration needed',
      };
    }

    // Migrate: add IDs to items without them
    const migratedHistory = history.map((item, index) => {
      if (!item.id) {
        return {
          ...item,
          id: `migrated_${Date.now()}_${index}`,
        };
      }
      return item;
    });

    // Update state with migrated history
    updateState({ history: migratedHistory });

    // Mark migration as complete
    localStorage.setItem(MIGRATION_KEY, 'complete');

    return {
      success: true,
      migrated: itemsWithoutIds.length,
      total: history.length,
    };
  } catch (error) {
    console.error('Migration failed:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Reset migration status (for testing)
 */
export function resetMigration() {
  localStorage.removeItem(MIGRATION_KEY);
}

/**
 * Get current migration status
 * @returns {{migrated: boolean, status: string|null}}
 */
export function getMigrationStatus() {
  const status = localStorage.getItem(MIGRATION_KEY);
  return {
    migrated: status === 'complete',
    status,
  };
}
