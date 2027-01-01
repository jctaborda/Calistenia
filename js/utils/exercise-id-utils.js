// M-7 FIX: Centralized helper for push-up exercise ID checking
// Handles both numeric IDs and string UUIDs without parseInt truncation

import { PUSH_UP_EXERCISE_IDS } from '../constants.js';

/**
 * Check if an exercise ID (numeric or string) is a push-up exercise.
 * Handles numeric strings properly without parseInt truncation.
 * @param {string|number} id - Exercise ID to check
 * @returns {boolean} True if this is a push-up exercise
 */
export function isPushUpExercise(id) {
  if (id === null || id === undefined) return false;

  // Try numeric conversion first (handles numeric IDs and numeric strings)
  const numericId = Number(id);
  if (Number.isFinite(numericId) && PUSH_UP_EXERCISE_IDS.has(numericId)) {
    return true;
  }

  // For string IDs that aren't numeric, check against known patterns
  // This handles custom exercises with string IDs like 'custom-...' or UUIDs
  const strId = String(id).toLowerCase();

  // Check if it's a known push-up pattern
  if (strId.includes('pushup') || strId.includes('push-up') || strId.includes('push_up')) {
    return true;
  }

  return false;
}
