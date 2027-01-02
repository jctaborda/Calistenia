import { t } from '../i18n.js';
import { show } from './toast-service.js';
import { logger } from '../utils/logger.js';

const PERSIST_THROTTLE_MS = 500;

function deepFreeze(value, seen = new WeakSet(), depth = 0) {
  // Early exit for already-frozen or primitive values
  if (value === null || typeof value !== 'object' || seen.has(value) || Object.isFrozen(value)) {
    return value;
  }
  seen.add(value);
  Object.freeze(value);

  // Limit depth to prevent deep recursion on large objects
  if (depth > 50) {
    return value;
  }

  Object.keys(value).forEach((key) => {
    deepFreeze(value[key], seen, depth + 1);
  });
  return value;
}

let state = deepFreeze({});
let persistTimer = null;
let pendingPersist = false;
let lastPersistAt = 0;
let storageErrorNotified = false;
let hasStoredState = false;

/**
 * Validate that an update follows immutable pattern
 * M-9 FIX: This function is now used by updateState for validation
 * @param {*} original - Original value
 * @param {*} newValue - New value being assigned
 * @returns {boolean} - True if update is immutable
 */
function isValidImmutableUpdate(original, newValue) {
  // If types differ, it's a new reference (immutable)
  if (typeof original !== typeof newValue) return true;

  // For objects/arrays, check if it's a different reference
  if (typeof original === 'object' && original !== null) {
    if (Array.isArray(original) && Array.isArray(newValue)) {
      // Check if new array is truly new or just same reference
      return newValue !== original;
    }
    return newValue !== original;
  }

  // For primitives, any change is a new value
  return true;
}

/**
 * Enforce immutable updates by rejecting mutations in dev mode.
 * In production, logs a warning but still applies the update.
 * @param {*} original - Original state value
 * @param {*} newValue - New value being assigned
 * @param {string} path - Path for error message
 * @returns {*} The value to use (cloned if necessary)
 * @deprecated This function is not used by updateState. It uses isValidImmutableUpdate instead.
 */
function enforceImmutable(original, newValue, path = 'state') {
  if (typeof original === 'object' && original !== null) {
    if (Array.isArray(original) && Array.isArray(newValue)) {
      // Arrays: reject same reference, clone if needed
      if (newValue === original) {
        const msg = `[State] Immutable violation at ${path}: array reference unchanged`;
        if (import.meta.env?.DEV) {
          throw new Error(msg);
        }
        logger.warn(msg);
        return [...newValue];
      }
      return [...newValue];
    }

    // Objects: reject same reference
    if (newValue === original) {
      const msg = `[State] Immutable violation at ${path}: object reference unchanged`;
      if (import.meta.env?.DEV) {
        throw new Error(msg);
      }
      logger.warn(msg);
      return { ...newValue };
    }
  }

  return newValue;
}

/**
 * Build the user-data snapshot persisted to localStorage. Reference data
 * (exercises, routines, modules, etc.) lives in IndexedDB and should not
 * bloat the synchronous localStorage write.
 * D-4 FIX: Exclude history from localStorage persistence - IndexedDB is the
 * single source of truth for workout history (IDB-only migration).
 */
function getPersistableState() {
  return {
    activeWorkout: state.activeWorkout,
    // history is intentionally excluded - it lives in IndexedDB only
    user: state.user,
    settings: state.settings,
  };
}

function persistStateNow() {
  pendingPersist = false;
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }

  try {
    localStorage.setItem('state', JSON.stringify(getPersistableState()));
    lastPersistAt = Date.now();
    storageErrorNotified = false;
    hasStoredState = true;
    return true;
  } catch (error) {
    logger.error('Failed to persist state:', error);
    if (!storageErrorNotified) {
      storageErrorNotified = true;
      try {
        show(t('state.storage_full'), 'error');
      } catch (toastError) {
        logger.error('Failed to show storage warning:', toastError);
      }
    }
    return false;
  }
}

/**
 * Persist state using a leading-edge throttle: the first update is written
 * immediately (keeping existing behavior for a single update), while rapid
 * consecutive updates are coalesced into one trailing write.
 * Silent updates are deferred so high-frequency workout loops stay cheap.
 */
function schedulePersist({ defer = false } = {}) {
  pendingPersist = true;

  if (defer) {
    if (persistTimer === null) {
      persistTimer = setTimeout(() => {
        persistTimer = null;
        if (pendingPersist) persistStateNow();
      }, PERSIST_THROTTLE_MS);
    }
    return;
  }

  const now = Date.now();
  const elapsed = now - lastPersistAt;

  // Avoid a synchronous localStorage read on every update (M-41).
  if (elapsed >= PERSIST_THROTTLE_MS || !hasStoredState) {
    persistStateNow();
  } else if (persistTimer === null) {
    persistTimer = setTimeout(() => {
      persistTimer = null;
      if (pendingPersist) persistStateNow();
    }, PERSIST_THROTTLE_MS - elapsed);
  }
}

function flushPersist() {
  persistStateNow();
}

export function getState() {
  // State is deeply frozen and returned by reference, avoiding expensive
  // deep clones on every read. Callers must use immutable updates instead.
  return state;
}

/**
 * Update state with immutable pattern enforcement
 * @param {Object} updates - State updates to apply
 * @param {boolean|Object} options - Either a boolean (enforceImmutable,
 * back-compatible) or an options object with `enforceImmutable` and
 * `silent` flags. When `silent` is true, localStorage persistence is deferred
 * and the `stateChange` event is skipped (the in-memory state is still
 * updated); use it for high-frequency updates like the active-workout set loop.
 */
export function updateState(updates, options = true) {
  const isOptionsObject = typeof options === 'object' && options !== null;
  const enforceImmutable = isOptionsObject ? options.enforceImmutable !== false : Boolean(options);
  const silent = isOptionsObject && options.silent === true;
  // Deep merge function with defensive copying
  function deepMerge(target, source) {
    // Always create a new object/array to avoid reference issues
    const result = Array.isArray(source) ? [...source] : { ...target };

    for (const key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        const sourceValue = source[key];
        const targetValue = target[key];

        if (
          typeof sourceValue === 'object' &&
          sourceValue !== null &&
          !Array.isArray(sourceValue)
        ) {
          // Recursively merge objects with defensive copy
          result[key] = deepMerge(targetValue || {}, sourceValue);
        } else if (Array.isArray(sourceValue)) {
          // Always create new array copy
          result[key] = [...sourceValue];
        } else {
          // Primitive value - direct assignment is safe
          result[key] = sourceValue;
        }
      }
    }

    return result;
  }

  // Merge updates immutably with deep merge for nested objects
  const newState = deepMerge(state, updates);

  // Only freeze branches that were actually updated (structural sharing optimization)
  // Reference datasets (exercises, routines, etc.) are frozen once on load
  if (enforceImmutable) {
    // M1 FIX: Use enforceImmutable helper to detect and reject same-reference mutations
    // M-8 FIX: Clone into newState instead of mutating the caller's updates object
    // M-9 FIX: Use isValidImmutableUpdate for validation
    for (const key in updates) {
      if (Object.prototype.hasOwnProperty.call(updates, key)) {
        const value = updates[key];
        if (value !== null && typeof value === 'object' && key in state) {
          // Check if the update contains a direct reference to existing state
          if (!isValidImmutableUpdate(state[key], value)) {
            const msg = `[State] Immutable violation at '${key}': update contains reference to existing state object`;
            if (import.meta.env?.DEV) {
              throw new Error(msg);
            }
            logger.warn(msg);
            // Clone to prevent mutation - apply to newState, not updates
            newState[key] = Array.isArray(value) ? [...value] : { ...value };
          }
        }
      }
    }
  }

  // Freeze only the changed branches, not the entire state tree
  // This is a performance optimization for large reference datasets
  state = deepFreeze(newState);
  schedulePersist({ defer: silent });
  if (!silent) {
    document.dispatchEvent(new CustomEvent('stateChange'));
  }
}

// Persist pending updates when the page is hidden or closed so that
// throttled/silent updates (e.g. the active-workout set loop) are not lost.
if (typeof document !== 'undefined') {
  document.addEventListener('pagehide', flushPersist);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPersist();
    }
  });
}

export async function initializeState() {
  let saved = null;
  try {
    saved = localStorage.getItem('state');
    hasStoredState = saved !== null;
  } catch (error) {
    logger.error('Failed to read saved state:', error);
    hasStoredState = false;
  }

  // Define default state structure
  const defaultState = {
    activeWorkout: null,
    history: [],
    exercises: [],
    routines: [],
    categories: [],
    equipment: [],
    muscles: [],
    difficulties: [],
    modules: [],
    aiConfigs: [],
    user: {
      name: 'User',
      email: null,
      onboardingCompleted: false,
      autoAdvanceAfterRest: true,
      restTimerColorMode: 'both',
    },
    settings: {
      units: 'metric', // 'metric' or 'imperial'
      notifications: {
        enabled: true,
        workoutReminders: true,
        achievements: true,
      },
      appearance: {
        theme: 'light', // 'light' or 'dark'
        fontSize: 'medium', // 'small', 'medium', 'large'
      },
      voiceCues: {
        enabled: true,
      },
      timerFeedback: {
        sound: true,
        vibration: true,
      },
    },
  };

  let needsMigrationPersist = false;

  if (saved) {
    try {
      const parsed = JSON.parse(saved);

      // Validate structure
      if (typeof parsed !== 'object' || parsed === null) {
        throw new Error('Invalid state structure');
      }

      // Deep-merge saved state with defaults so new nested settings appear
      // for users upgrading from older persisted states (M-41).
      // D-8 FIX: Treat null, wrong primitive types, and non-arrays for array defaults
      // as missing → fall back to defaults.
      const mergeDefaults = (defaults, existing) => {
        // D-8 FIX: Treat null as missing (fall back to defaults)
        if (existing === null || existing === undefined) {
          return defaults;
        }

        if (typeof defaults !== 'object' || defaults === null || Array.isArray(defaults)) {
          // D-8 FIX: For array defaults, require existing to be an array
          if (Array.isArray(defaults)) {
            return Array.isArray(existing) ? existing : defaults;
          }
          // For primitive defaults, require type match
          if (typeof existing !== typeof defaults) {
            return defaults;
          }
          return existing;
        }

        // D-8 FIX: If existing is not an object (or is an array), use defaults
        if (typeof existing !== 'object' || Array.isArray(existing)) {
          return defaults;
        }

        const result = { ...defaults };
        Object.keys(existing).forEach((key) => {
          if (key in defaults) {
            result[key] = mergeDefaults(defaults[key], existing[key]);
          } else {
            result[key] = existing[key];
          }
        });
        return result;
      };
      state = mergeDefaults(defaultState, parsed);

      // Ensure user object has all expected fields if it exists
      if (state.user) {
        // Add missing user fields
        state.user = { ...defaultState.user, ...state.user };

        // Migration for legacy states: before onboarding was enforced, the
        // default user object persisted `onboardingCompleted: false` forever.
        // Existing users with workout activity have clearly used the app, so
        // don't force them through first-run onboarding after an update.
        // Brand-new installs have no saved state at all and still see it.
        const hasExistingActivity =
          (Array.isArray(parsed.history) && parsed.history.length > 0) ||
          Boolean(parsed.activeWorkout);
        if (parsed.user?.onboardingCompleted !== true && hasExistingActivity) {
          state.user.onboardingCompleted = true;
          needsMigrationPersist = true;
        }

        // M2 FIX: Use 'in' check to handle explicit false values, validate history is array
        if ('autoAdvance' in state.user) {
          state.user.autoAdvanceAfterRest = state.user.autoAdvance;
          delete state.user.autoAdvance;
          // Also remove from localStorage to prevent stale data
          needsMigrationPersist = true;
        }

        // M2 FIX: Validate history is an array before using it
        if (!Array.isArray(state.history)) {
          state.history = [];
        }
      }

      // Schedule persist once after all migrations
      if (needsMigrationPersist) {
        schedulePersist();
      }
    } catch (error) {
      logger.error('Failed to parse saved state:', error);
      // Reset to default state on corruption
      state = { ...defaultState };
    }
  } else {
    // No saved state - user is undefined (triggers onboarding)
    state = { ...defaultState };
  }

  state = deepFreeze(state);

  // IDB-ONLY MIGRATION: Load workout history from IndexedDB as the single source of truth
  // This eliminates the dual-storage sync complexity by making IDB the only persistent store
  try {
    const { loadWorkouts, storeWorkouts } = await import('./database.js');
    const idbWorkouts = await loadWorkouts();

    // If IDB has workouts, use them as the source of truth
    if (Array.isArray(idbWorkouts) && idbWorkouts.length > 0) {
      state = deepFreeze({ ...state, history: idbWorkouts });
      schedulePersist();
      logger.info(`[State] Loaded ${idbWorkouts.length} workouts from IndexedDB (IDB-only mode)`);
    } else {
      // IDB is empty - check if localStorage has workouts to migrate
      const stateHistory = Array.isArray(state.history) ? state.history : [];
      if (stateHistory.length > 0) {
        // Migrate localStorage workouts to IDB (one-time migration)
        logger.info(
          `[State] Migrating ${stateHistory.length} workouts from localStorage to IndexedDB`,
        );
        await storeWorkouts(stateHistory);
        state = deepFreeze({ ...state, history: stateHistory });
        schedulePersist();
        logger.info('[State] Migration complete - IDB is now the source of truth');
      }
    }
  } catch (error) {
    // IDB not available yet or error - continue with localStorage state
    logger.warn('Could not sync workout history from IndexedDB on boot:', error);
  }
}
