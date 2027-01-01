// Export/Import utilities - shared helpers and constants
import { EXPORT_VERSION, VERSION_MIGRATIONS } from './config.js';

/**
 * Normalize IDs to strings for stable cross-store comparisons.
 */
export function normalizeId(id) {
  return String(id);
}

/**
 * Recursively strip control characters from imported strings to prevent
 * injection attacks. Preserve quotes, apostrophes, and angle brackets since
 * HTML escaping should happen at render time, not at data import.
 */
export function sanitizeImportedStrings(value) {
  if (typeof value === 'string') {
    // Strip only control characters (0x00-0x1F, 0x7F) - preserve quotes/brackets
    return value.replace(/[\x00-\x1F\x7F]/g, '');
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeImportedStrings(item));
  }
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = sanitizeImportedStrings(item);
    }
    return result;
  }
  return value;
}

/**
 * Normalize a modulesLoad() result (new { en, es } or legacy asymmetric
 * shapes) into plain EN/ES arrays.
 */
export function normalizeModulesForTransfer(modules) {
  if (!modules) return { en: [], es: [] };
  if (Array.isArray(modules)) return { en: [...modules], es: [] };

  const en = Array.isArray(modules.en)
    ? modules.en
    : Array.isArray(modules.modules)
      ? modules.modules
      : [];
  const es = Array.isArray(modules.es)
    ? modules.es
    : Array.isArray(modules.es?.modules)
      ? modules.es.modules
      : [];

  return { en: [...en], es: [...es] };
}

/**
 * Normalize imported skillModules (legacy array or bilingual object).
 */
export function normalizeImportedSkillModules(skillModules) {
  if (Array.isArray(skillModules)) {
    return { en: skillModules, es: [] };
  }
  if (skillModules && typeof skillModules === 'object') {
    return {
      en: Array.isArray(skillModules.en) ? skillModules.en : [],
      es: Array.isArray(skillModules.es) ? skillModules.es : [],
    };
  }
  return { en: [], es: [] };
}

/**
 * Migrate imported data from older/newer versions to current version
 */
export function migrateImportData(data) {
  const version = data.version || '0.1';

  if (version === EXPORT_VERSION) {
    return data; // Already current version
  }

  if (VERSION_MIGRATIONS[version]) {
    return VERSION_MIGRATIONS[version](data);
  }

  // No migration path available
  return data;
}

// Reject import files above this size to avoid blocking the main thread with a huge JSON.parse
export const MAX_IMPORT_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
