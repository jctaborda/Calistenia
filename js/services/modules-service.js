// Skill Modules Service - Handles loading and saving of skill modules
// Uses IndexedDB for persistent storage (offline-capable)
// Loads the language-appropriate JSON file on first run, then all operations
// happen in IndexedDB only. admin.html writes JSON files directly.

import { storeModules, modulesLoad } from './database.js';
import { show } from './toast-service.js';
import { getLocale, t } from '../i18n.js';
import { generateModuleId } from '../utils/id-utils.js';
import { logger } from '../utils/logger.js';

let modulesCache = null;

const LANG_MAP = { es: 'skill-modules-es.json', en: 'skill-modules.json' };

/**
 * Generate a globally unique custom module id (M-10/M-26).
 * Uses the centralized ID generator for collision-safe IDs.
 */
function generateCustomModuleId() {
  return generateModuleId('module');
}

/**
 * Normalize a locale string to one of the supported locales.
 */
function normalizeLocale(locale) {
  return String(locale || 'en')
    .toLowerCase()
    .startsWith('es')
    ? 'es'
    : 'en';
}

/**
 * Extract the modules array from a modulesLoad() result for a locale.
 */
function getLocaleModules(cached, locale) {
  if (!cached) return [];
  const value = locale === 'es' ? cached.es : cached.en;
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.modules)) return value.modules;
  // Backwards compatibility with the legacy asymmetric shape
  if (locale === 'en' && Array.isArray(cached.modules)) return cached.modules;
  return [];
}

/**
 * Merge two module arrays by ID, preferring defaults but preserving custom modules.
 */
function mergeModulesById(defaults, existing) {
  const merged = [...defaults];
  const defaultIds = new Set(merged.map((m) => String(m.id)));

  // Add any existing modules that aren't in defaults (custom modules)
  existing.forEach((module) => {
    if (!defaultIds.has(String(module.id))) {
      merged.push(module);
    }
  });

  return merged;
}

async function fetchLocaleModules(locale) {
  const file = LANG_MAP[locale] || LANG_MAP.en;
  const response = await fetch(`data/${file}`);
  if (!response?.ok) throw new Error(`Failed to load ${file}`);
  const data = await response.json();
  return Array.isArray(data?.modules) ? data.modules : [];
}

/**
 * Load all skill modules from IndexedDB or the language-appropriate JSON file.
 * Returns the modules array for the current locale, while storing both
 * locales in IndexedDB so switching language never loses content.
 */
export async function loadModules(localeArg) {
  const locale = normalizeLocale(localeArg ?? getLocale());

  // Try IndexedDB first
  try {
    const cached = await modulesLoad();
    const current = getLocaleModules(cached, locale);
    const enModules = getLocaleModules(cached, 'en');
    const esModules = getLocaleModules(cached, 'es');

    // If both locales are populated (or at least the current one), use the
    // cached data without hitting the network.
    if (current.length > 0 || (enModules.length === 0 && esModules.length === 0)) {
      if (enModules.length > 0 || esModules.length > 0) {
        modulesCache = current;
        return current;
      }
    }
  } catch (error) {
    logger.error('Error loading modules from IndexedDB:', error);
  }

  // Empty or incomplete cache: fetch BOTH locale files and store them.
  try {
    const [enModules, esModules] = await Promise.all([
      fetchLocaleModules('en'),
      fetchLocaleModules('es'),
    ]);

    // Merge with existing custom modules instead of overwriting
    let existingEn = [];
    let existingEs = [];
    try {
      const cached = await modulesLoad();
      existingEn = getLocaleModules(cached, 'en');
      existingEs = getLocaleModules(cached, 'es');
    } catch {
      // ignore and start from empty
    }

    // Merge by ID: prefer fetched defaults but preserve custom modules
    const mergedEn = mergeModulesById(enModules, existingEn);
    const mergedEs = mergeModulesById(esModules, existingEs);

    await storeModules({
      en: { modules: mergedEn },
      es: { modules: mergedEs },
    });
    modulesCache = locale === 'es' ? mergedEs : mergedEn;
    return modulesCache;
  } catch (error) {
    logger.error('Error loading skill modules:', error);
    show(t('skill_modules.load_failed'), 'warning');

    // Fallback to whichever locale is available in IndexedDB
    try {
      const cached = await modulesLoad();
      return getLocaleModules(cached, locale);
    } catch {
      return [];
    }
  }
}

/**
 * Save modules for a locale to IndexedDB only (not to JSON files).
 * Preserves the other locale's stored modules.
 */
export async function saveModules(modules, localeArg) {
  const locale = normalizeLocale(localeArg ?? getLocale());
  try {
    let enModules = [];
    let esModules = [];
    try {
      const cached = await modulesLoad();
      enModules = getLocaleModules(cached, 'en');
      esModules = getLocaleModules(cached, 'es');
    } catch {
      // ignore and start from empty
    }

    const data =
      locale === 'es'
        ? { en: { modules: enModules }, es: { modules } }
        : { en: { modules }, es: { modules: esModules } };
    await storeModules(data);
    modulesCache = modules;
    return { success: true, message: 'Saved to IndexedDB' };
  } catch (error) {
    logger.error('Error saving skill modules:', error);
    throw error;
  }
}

/**
 * Get a single module by ID (locale-aware)
 */
export async function getModuleById(id) {
  const modules = await loadModules();
  return modules.find((m) => String(m.id) === String(id));
}

/**
 * Add a new skill module to the current locale
 */
export async function addModule(module) {
  try {
    // Return a copy to avoid mutating the cached array
    const modules = [...(await loadModules())];

    // M-26: generate a unique custom id (not a per-locale numeric id)
    module.id = module.id || generateCustomModuleId();
    modules.push(module);
    await saveModules(modules);

    // Update cache after successful save
    modulesCache = modules;

    return { success: true, module };
  } catch (error) {
    logger.error('Error adding module:', error);
    throw error;
  }
}

/**
 * Update an existing skill module in the current locale
 */
export async function updateModule(module) {
  try {
    // Return a copy to avoid mutating the cached array
    const modules = [...(await loadModules())];
    const index = modules.findIndex((m) => String(m.id) === String(module.id));

    if (index === -1) {
      throw new Error('Module not found');
    }

    // Preserve custom flag/metadata unless the update explicitly changes it.
    if (module.isCustom === undefined && modules[index].isCustom !== undefined) {
      module = { ...module, isCustom: modules[index].isCustom };
    }
    modules[index] = module;
    await saveModules(modules);

    // Update cache after successful save
    modulesCache = modules;

    return { success: true };
  } catch (error) {
    logger.error('Error updating module:', error);
    throw error;
  }
}

/**
 * Delete a skill module from the current locale only.
 * The other locale's copy is left untouched so switching languages never
 * loses content (M-18/C-05).
 */
export async function deleteModule(id) {
  try {
    const cached = await modulesLoad();
    const locale = normalizeLocale(getLocale());
    const enModules = getLocaleModules(cached, 'en');
    const esModules = getLocaleModules(cached, 'es');
    const target = String(id);

    // Scope the delete to the active locale; keep the other locale intact.
    if (locale === 'es') {
      const esFiltered = esModules.filter((m) => String(m.id) !== target);
      if (esFiltered.length === esModules.length) {
        throw new Error('Module not found');
      }
      await storeModules({
        en: { modules: enModules },
        es: { modules: esFiltered },
      });
    } else {
      const enFiltered = enModules.filter((m) => String(m.id) !== target);
      if (enFiltered.length === enModules.length) {
        throw new Error('Module not found');
      }
      await storeModules({
        en: { modules: enFiltered },
        es: { modules: esModules },
      });
    }

    // Keep the in-memory cache consistent with the delete.
    if (modulesCache) {
      modulesCache = modulesCache.filter((m) => String(m.id) !== target);
    }

    return { success: true };
  } catch (error) {
    logger.error('Error deleting module:', error);
    throw error;
  }
}

// Export as CRUD store for consistency with other services
export const ModuleStore = {
  async getAll() {
    return loadModules();
  },

  async getById(id) {
    return getModuleById(id);
  },

  async add(module) {
    return addModule(module);
  },

  async update(module) {
    return updateModule(module);
  },

  async delete(id) {
    return deleteModule(id);
  },
};
