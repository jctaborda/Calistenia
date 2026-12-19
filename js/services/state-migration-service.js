/**
 * State Cleanup Migration Service
 * Removes reference data from localStorage that should only live in IndexedDB
 */

const MIGRATION_KEY = 'state_cleanup_migrated';

/**
 * Migrate state by removing reference data from localStorage
 * Reference data (exercises, routines, etc.) should be loaded from IndexedDB, not stored in localStorage
 * @returns {Promise<{success: boolean, skipped?: boolean, sizeReduction?: number}>}
 */
export async function migrateStateCleanup() {
  try {
    // Check if already migrated
    const migrationStatus = localStorage.getItem(MIGRATION_KEY);
    if (migrationStatus === 'complete') {
      return {
        success: true,
        skipped: true,
      };
    }

    // Get current state from localStorage
    const stateJson = localStorage.getItem('state');
    if (!stateJson) {
      return {
        success: true,
        skipped: true,
        reason: 'No state to clean',
      };
    }

    const state = JSON.parse(stateJson);
    const originalSize = stateJson.length;

    // Remove reference data keys that should be in IndexedDB
    const referenceDataKeys = [
      'exercises',
      'routines',
      'categories',
      'equipment',
      'muscles',
      'difficulties',
    ];

    let cleanedState = { ...state };
    let removedCount = 0;

    referenceDataKeys.forEach((key) => {
      if (cleanedState[key] !== undefined) {
        delete cleanedState[key];
        removedCount++;
      }
    });

    // If nothing was removed, skip
    if (removedCount === 0) {
      return {
        success: true,
        skipped: true,
        reason: 'No reference data found',
      };
    }

    // Save cleaned state back to localStorage
    const cleanedJson = JSON.stringify(cleanedState);
    localStorage.setItem('state', cleanedJson);

    // Mark migration as complete
    localStorage.setItem(MIGRATION_KEY, 'complete');

    const sizeReduction = originalSize - cleanedJson.length;

    return {
      success: true,
      skipped: false,
      sizeReduction,
      removedKeys: removedCount,
    };
  } catch (error) {
    console.error('State cleanup migration failed:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Check if state cleanup migration is complete
 * @returns {boolean}
 */
export function isMigrationComplete() {
  return localStorage.getItem(MIGRATION_KEY) === 'complete';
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
