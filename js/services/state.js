let state = {};

/**
 * Validate that an update follows immutable pattern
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

export function getState() {
  // Return a deep copy to prevent direct mutations of global state.
  // structuredClone is faster than JSON serialization and preserves more
  // value types; fall back to JSON for environments without it.
  if (typeof structuredClone === 'function') {
    return structuredClone(state);
  }
  return JSON.parse(JSON.stringify(state));
}

/**
 * Update state with immutable pattern enforcement
 * @param {Object} updates - State updates to apply
 * @param {boolean|Object} options - Either a boolean (enforceImmutable,
 * back-compatible) or an options object with `enforceImmutable` and
 * `silent` flags. When `silent` is true, localStorage persistence and the
 * `stateChange` event are skipped (the in-memory state is still updated);
 * use it for high-frequency updates like the active-workout set loop.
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
      if (source.hasOwnProperty(key)) {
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

  if (enforceImmutable) {
    // Quick check: verify updates don't contain direct references to existing state
    for (const key in updates) {
      if (updates.hasOwnProperty(key)) {
        const value = updates[key];
        if (value !== null && typeof value === 'object' && key in state && value === state[key]) {
          console.warn(
            `WARNING  Potential state mutation at '${key}'. ` +
              `The update contains a reference to an existing state object. ` +
              `Please ensure you're creating a new object: { ${key}: { ...${key}, ...updates.${key} } }`
          );
          break;
        }
      }
    }
  }

  state = newState;
  if (!silent) {
    localStorage.setItem('state', JSON.stringify(state));
    document.dispatchEvent(new CustomEvent('stateChange'));
  }
}

// Persist the latest in-memory state when the page is hidden or closed so
// that high-frequency `{ silent: true }` updates (e.g. the active-workout
// set loop) are not lost on tab close / reload.
if (typeof document !== 'undefined') {
  document.addEventListener('pagehide', () => {
    try {
      localStorage.setItem('state', JSON.stringify(state));
    } catch (error) {
      console.error('Failed to persist state on pagehide:', error);
    }
  });
}

export function initializeState() {
  const saved = localStorage.getItem('state');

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

  if (saved) {
    try {
      const parsed = JSON.parse(saved);

      // Validate structure
      if (typeof parsed !== 'object' || parsed === null) {
        throw new Error('Invalid state structure');
      }

      // Merge saved state with defaults, preserving existing values
      state = { ...defaultState, ...parsed };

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
        }

        // Fix deprecated field name
        if (state.user.autoAdvance) {
          state.user.autoAdvanceAfterRest = state.user.autoAdvance;
          delete state.user.autoAdvance;
          // Also remove from localStorage to prevent stale data
          localStorage.setItem('state', JSON.stringify(state));
        }
      }
    } catch (error) {
      console.error('Failed to parse saved state:', error);
      // Reset to default state on corruption
      state = { ...defaultState };
    }
  } else {
    // No saved state - user is undefined (triggers onboarding)
    state = { ...defaultState };
  }
}
