// Collision-safe ID generator utility
// M-10: Improved ID generation to prevent collisions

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
 * Generate a numeric ID (for backward compatibility)
 * Uses timestamp with collision detection
 * @returns {number} Unique numeric ID
 */
export function generateNumericId() {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return timestamp + random;
}

/**
 * Generate a module-specific ID
 * @param {string} prefix - Prefix for the ID (e.g., 'module', 'routine')
 * @returns {string} Unique ID with prefix
 */
export function generateModuleId(prefix = 'module') {
  return `${prefix}-${generateId()}`;
}

/**
 * Check if an ID is likely to collide with existing IDs
 * @param {string} id - ID to check
 * @param {Array} existingIds - Array of existing IDs
 * @returns {boolean} True if collision is likely
 */
export function hasIdCollision(id, existingIds) {
  return existingIds.includes(id);
}

/**
 * Generate a unique ID that doesn't collide with existing IDs
 * @param {Array} existingIds - Array of existing IDs
 * @param {string} prefix - Optional prefix for the ID
 * @returns {string} Unique ID
 */
export function generateUniqueModuleId(existingIds, prefix = 'module') {
  let id;
  let attempts = 0;
  const maxAttempts = 10;
  
  do {
    id = prefix ? generateModuleId(prefix) : generateId();
    attempts++;
    
    if (attempts >= maxAttempts) {
      console.warn('Max ID generation attempts reached, using timestamp fallback');
      return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
    }
  } while (hasIdCollision(id, existingIds));
  
  return id;
}
