// js/utils/id-utils.js - Combined ID generation and array utilities
// Merged from array.js and id-generator.js for better organization

/**
 * Normalize a value to an array.
 * - Arrays pass through unchanged
 * - null, undefined, or '' become []
 * - Any other value becomes [value]
 * @param {*} value - Value to normalize
 * @returns {Array} Normalized array
 */
export function normalizeArray(value) {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === '') return [];
  return [value];
}

/**
 * Generate the next ID by finding the maximum numeric ID and adding 1.
 * Filters out non-numeric IDs to ensure valid ID generation.
 * @param {Array} items - Array of items with ID properties
 * @param {string} idKey - Property name to use as ID (default: 'id')
 * @returns {number} Next available ID
 */
export function generateNextId(items, idKey = 'id') {
  const numericIds = items
    .filter((item) => typeof item[idKey] === 'number')
    .map((item) => item[idKey]);

  return numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1;
}

/**
 * Generate a collision-safe unique ID
 * Uses crypto.randomUUID() when available, falls back to timestamp + random
 * @returns {string} Unique ID string
 */
export function generateId() {
  // Use crypto.randomUUID() if available (modern browsers)
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  // Fallback: timestamp + random string
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 10);
  return `${timestamp}-${random}`;
}

/**
 * Generate a module-specific ID
 * @param {string} prefix - Prefix for the ID (e.g., 'module', 'routine')
 * @returns {string} Unique ID with prefix
 */
export function generateModuleId(prefix = 'module') {
  return `${prefix}-${generateId()}`;
}
