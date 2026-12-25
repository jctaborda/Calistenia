// AI Config Service - Loads AI exercise form tracking configurations
// Uses IndexedDB for persistent offline storage (bilingual: en + es)
// Follows the same pattern as modules-service.js

import { storeAIConfigs, aiConfigsLoad } from './database.js';
import { show } from './toast-service.js';
import { getState } from './state.js';
import { t } from '../i18n.js';
import { logger } from '../utils/logger.js';

const LANG_MAP = { es: 'ai-exercise-config-es.json', en: 'ai-exercise-config.json' };

let aiConfigsCache = null;
let aiConfigsCacheLocale = null;

/**
 * Get locale from localStorage (avoids circular dependency with i18n.js)
 */
function getLocale() {
  return (localStorage.getItem('locale') || 'en').toLowerCase();
}

/**
 * Clear the in-memory AI config cache.
 * Call this when the locale changes so the next lookup reloads the
 * language-appropriate config set.
 */
export function invalidateAIConfigCache() {
  aiConfigsCache = null;
  aiConfigsCacheLocale = null;
}

/**
 * Load all AI exercise configs from IndexedDB or the language-appropriate JSON file.
 * Returns an array of config objects, each keyed by exerciseId.
 */
export async function loadAIConfigs() {
  const locale = getLocale();

  // Try IndexedDB first
  try {
    const cached = await aiConfigsLoad();
    const myConfigs = locale === 'es' ? cached?.es || [] : cached?.en || [];
    if (myConfigs.length > 0) {
      aiConfigsCache = myConfigs;
      aiConfigsCacheLocale = locale;
      return myConfigs;
    }
  } catch (error) {
    logger.error('[AIConfigService] Error loading from IndexedDB:', error);
  }

  // Fall back to the language-appropriate JSON file, store in IndexedDB
  try {
    const file = LANG_MAP[locale] || 'ai-exercise-config.json';
    const response = await fetch(`data/${file}`);
    if (!response.ok) throw new Error(`Failed to load ${file}`);

    const data = await response.json();
    const configs = data.configs || [];

    // Populate cache immediately so UI works even if IndexedDB write fails
    aiConfigsCache = configs;
    aiConfigsCacheLocale = locale;

    // Best-effort: store in IndexedDB with bilingual support
    try {
      const existingData = await aiConfigsLoad();
      const existingEn = existingData?.en || [];
      const existingEs = existingData?.es || [];
      const enData = locale === 'es' ? existingEn : configs;
      const esData = locale === 'es' ? configs : existingEs;

      await Promise.all([
        storeAIConfigs({ lang: 'en', configs: enData }),
        storeAIConfigs({ lang: 'es', configs: esData }),
      ]);
    } catch (idbError) {
      logger.warn('[AIConfigService] Failed to cache configs in IndexedDB:', idbError);
    }

    return configs;
  } catch (error) {
    logger.error('[AIConfigService] Error loading from network:', error);
    show(t('ai_config_load_error'), 'warning');
    return [];
  }
}

/**
 * Get AI config for a specific exercise ID
 * @param {number|string} exerciseId
 * @returns {Object|null} The config object or null if not found
 */
export function getAIConfig(exerciseId) {
  const locale = getLocale();
  if (aiConfigsCache && aiConfigsCacheLocale !== locale) {
    invalidateAIConfigCache();
  }
  const configs = aiConfigsCache || getState().aiConfigs || [];
  return configs.find((c) => String(c.exerciseId) === String(exerciseId)) || null;
}

/**
 * Check if an exercise has AI form tracking support
 * @param {number|string} exerciseId
 * @returns {boolean}
 */
// NOTE: hasAIConfig removed as unused export (M-04 cleanup)
// Use getAIConfig(exerciseId) !== null instead if needed internally

/**
 * Check if any exercise in a routine has AI support
 * @param {Object} routine - The routine object with warmup/exercises/cooldown arrays
 * @param {Object[]} exercises - Full exercise list from state
 * @returns {boolean}
 */
export function routineHasAIExercises(routine, exercises) {
  // M-18: Guard against undefined arrays
  if (!routine || !exercises) return false;

  // M-18: Build a Set for O(1) lookups instead of O(n) find
  const exerciseMap = new Map();
  exercises.forEach((ex) => {
    exerciseMap.set(String(ex.id), ex);
  });

  const allExerciseData = [
    ...(routine.warmup || []),
    ...(routine.exercises || []), // Guard against undefined
    ...(routine.cooldown || []),
  ];

  return allExerciseData.some((ex) => {
    const full = exerciseMap.get(String(ex.exerciseId));
    return full && getAIConfig(full.id) !== null;
  });
}
