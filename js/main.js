import { initializeState, getState, updateState } from './services/state.js';
import { ErrorBoundaryService } from './services/error-boundary-service.js';
import { logger } from './utils/logger.js';
import {
  fetchExercises,
  fetchRoutines,
  fetchCategories,
  fetchEquipment,
  fetchMuscles,
  fetchDifficulties,
  fetchSkillModules,
  fetchAIConfigs,
} from './services/api.js';
import { showConfirmation } from './services/confirmation-modal.js';
import { renderSpinner, hideSpinner } from './components/spinner.js';
import { initializeDataCache, isCacheStale, syncDataCache } from './services/data-cache.js';
import { initUndoService } from './services/undo-service.js';
import { initializeEventDelegation } from './services/event-delegation.js';
import { installPromptService } from './services/install-prompt-service.js';
import { t } from './i18n.js';
import './components/install-banner.js';
import { setupSWUpdateListeners } from './components/update-banner.js';
import { registerGlobalErrorHandlers } from './services/error-boundary-service.js';
import { voiceCuesService } from './services/voice-cues-service.js';
import { routineSchedulingService } from './services/routine-scheduling-service.js';
import { invalidateAIConfigCache } from './services/ai-config-service.js';
import { clearToasts } from './services/toast-service.js';

// ==================== Root-Level Error Boundary ====================
// Top-level catch-all for any unhandled errors before/during routing
function installRootErrorHandler() {
  function showRootError(message) {
    const main = document.getElementById('app');
    if (main) {
      // Dynamic import to avoid static dependency on error-view
      import('./views/error-view.js')
        .then((module) => {
          main.innerHTML = module.renderErrorView(message);
        })
        .catch(async (err) => {
          logger.error('Failed to load error view:', err);
          // C9 FIX: Escape message to prevent XSS
          const { escapeHtml } = await import('./utils/html-helpers.js');
          main.innerHTML = '<div class="error-view"><h1>Error</h1><p>' + escapeHtml(message) + '</p></div>';
        });
    } else {
      // DOM not ready yet — wait for it
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          const m = document.getElementById('app');
          if (m) {
            import('./views/error-view.js')
              .then((module) => {
                m.innerHTML = module.renderErrorView(message);
              })
              .catch(async () => {
                // C9 FIX: Escape message to prevent XSS
                const { escapeHtml } = await import('./utils/html-helpers.js');
                m.innerHTML = '<div class="error-view"><h1>Error</h1><p>' + escapeHtml(message) + '</p></div>';
              });
          }
        },
        { once: true },
      );
    }
  }

  // Catch unhandled promise rejections - let error-boundary-service handle specific cases
  window.addEventListener('unhandledrejection', (event) => {
    logger.warn('Unhandled promise rejection:', event.reason);
  });

  // Catch uncaught synchronous errors - let error-boundary-service handle specific cases
  window.addEventListener('error', (event) => {
    logger.warn('Uncaught error:', event.error);
  });
}

installRootErrorHandler();

// Register global error handlers for comprehensive error tracking
registerGlobalErrorHandlers();

// Wait for complete cache initialization AND sync before starting router
async function initializeApp() {
  // M-25: wait for persisted state before applying appearance settings or
  // rendering the first route, so the UI never flashes defaults/onboarding.
  try {
    await initializeState();
  } catch (err) {
    logger.warn('Failed to initialize state:', err);
  }

  try {
    const initialState = getState();
    if (initialState.settings?.appearance?.fontSize) {
      // Dynamic import to avoid static dependency on settings-view
      import('./views/settings-view.js').then((module) => {
        module.applyFontSize(initialState.settings.appearance.fontSize);
      }).catch((err) => {
        logger.warn('Failed to load settings view for font size:', err);
      });
    }
  } catch (err) {
    logger.warn('Failed to apply initial appearance settings:', err);
  }

  // Initialize PWA install prompt service and SW listeners BEFORE awaiting network
  // This ensures beforeinstallprompt is captured even if it fires early
  installPromptService.init();
  setupSWUpdateListeners();

  // Register Service Worker and handle messages (non-blocking)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      logger.warn('[SW] Registration failed:', err);
    });

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'NAVIGATE') {
        window.location.hash = event.data.hash;
      }
    });
  }

  // M-17: signal readiness so index.html can reveal the app without a fixed
  // loading timeout. Do this BEFORE waiting for data cache so UI appears fast.
  document.body.classList.remove('loading');
  window.appReady = true;
  window.dispatchEvent(new CustomEvent('appReady'));

  // Start cache initialization once; render functions await this shared
  // promise before reading data (H-01).
  ensureDataCacheInitialized();

  // Start the router from locally cached state immediately. Server freshness
  // checks/sync run in the background so a slow/offline network never blocks
  // the first render.
  router();

  // Initialize voice cues service - defer to idle time to improve startup performance
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      voiceCuesService.initialize();
    }, { timeout: 2000 });
  } else {
    setTimeout(() => {
      voiceCuesService.initialize();
    }, 1000);
  }

  // Start periodic checks for scheduled workout reminders - defer to idle time
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      routineSchedulingService.startReminderCheck();
    }, { timeout: 3000 });
  } else {
    setTimeout(() => {
      routineSchedulingService.startReminderCheck();
    }, 2000);
  }

  // Periodically check for server-side data updates (stale cache detection)
  scheduleDataSyncCheck();

  // M-20: Initialize event delegation immediately (no timeout)
  // This ensures clicks work right away, not after 100ms delay
  const main = document.getElementById('app');
  if (main) {
    initializeEventDelegation(main);
  }

  // Wait for the shared cache initialization before marking boot complete.
  await ensureDataCacheInitialized();

  // Mark that initialization is complete to prevent double calls
  window.appInitialized = true;
}

// H-01 / M-46: single module-level initialization promise. Set before the
// first await so duplicate module evaluation cannot start a second app boot.
let appInitializationPromise = null;
let dataCacheInitializationPromise = null;

function ensureDataCacheInitialized() {
  if (!dataCacheInitializationPromise) {
    dataCacheInitializationPromise = initializeDataCache().catch((err) => {
      logger.warn('Failed to initialize data cache:', err);
    });
  }
  return dataCacheInitializationPromise;
}

if (!window.appInitialized && !appInitializationPromise) {
  appInitializationPromise = initializeApp();
}

// Shared promises for in-flight loads (dedupe concurrent calls)
const loadingPromises = {
  exercises: null,
  routines: null,
  modules: null,
  categories: null,
  equipment: null,
  muscles: null,
  difficulties: null,
  aiConfigs: null,
};

// Generic data loading helper — deduplicates ensure*Loaded pattern
function ensureDataLoaded(key, fetchFn, { showErrorView = false, errorMessage = '' } = {}) {
  if (loadingPromises[key]) return loadingPromises[key];

  const state = getState();
  const alreadyLoaded = Array.isArray(state[key]) ? state[key].length > 0 : state[key] !== null;

  if (!alreadyLoaded) {
    loadingPromises[key] = (async () => {
      try {
        // H-01: wait for the shared cache initialization (IDB/network) so a
        // cold start never fetches against empty cache and loops the router.
        await ensureDataCacheInitialized();
        const data = await fetchFn();
        updateState({ [key]: data });
      } catch (error) {
        logger.error('Failed to load ' + key + ':', error);
        if (showErrorView) {
          const main = document.getElementById('app');
          if (main) {
            // Dynamic import to avoid static dependency on error-view
            import('./views/error-view.js')
              .then((module) => {
                main.innerHTML = module.renderErrorView(
                  errorMessage || t('error.load_failed', { item: key }),
                );
              })
              .catch(() => {
                main.innerHTML =
                  '<div class="error-view"><h1>Error</h1><p>Failed to load ' + key + '</p></div>';
              });
          }
        }
      } finally {
        loadingPromises[key] = null;
      }
    })();
  }

  return loadingPromises[key] || Promise.resolve();
}

function ensureExercisesLoaded() {
  return ensureDataLoaded('exercises', fetchExercises, {
    showErrorView: true,
    errorMessage: t('error.load_exercises_failed'),
  });
}

function ensureRoutinesLoaded() {
  return ensureDataLoaded('routines', fetchRoutines, {
    showErrorView: true,
    errorMessage: t('error.load_routines_failed'),
  });
}

function ensureModulesLoaded() {
  return ensureDataLoaded('modules', fetchSkillModules);
}

function ensureCategoriesLoaded() {
  return ensureDataLoaded('categories', fetchCategories);
}

function ensureEquipmentLoaded() {
  return ensureDataLoaded('equipment', fetchEquipment);
}

function ensureMusclesLoaded() {
  return ensureDataLoaded('muscles', fetchMuscles);
}

function ensureDifficultiesLoaded() {
  return ensureDataLoaded('difficulties', fetchDifficulties);
}

function ensureAIConfigsLoaded() {
  return ensureDataLoaded('aiConfigs', fetchAIConfigs);
}

// ==================== Render Route Map ====================
// Centralized map of routes to their async render functions and args
const renderRoutes = {
  '#onboarding': {
    view: 'onboarding-view.js',
    fn: 'renderOnboardingView',
    args: [],
    awaitRender: true,
  },
  '#home': { view: 'home-view.js', fn: 'renderHomeView', args: [], awaitRender: true },
  '#exercises': {
    view: 'exercises-view.js',
    fn: 'renderExercisesView',
    args: [],
    awaitRender: true,
  },
  '#routines': { view: 'routines-view.js', fn: 'renderRoutinesView', args: [], awaitRender: true },
  '#active-workout': {
    view: 'active-workout-view.js',
    fn: 'renderActiveWorkoutView',
    args: [],
    awaitRender: true,
  },
  '#workout-completion': {
    view: 'workout-completion-view.js',
    fn: 'renderWorkoutCompletionView',
    args: [],
    awaitRender: true,
  },
  '#summary': {
    view: 'workout-summary-view.js',
    fn: 'renderWorkoutSummaryView',
    args: [],
    awaitRender: true,
  },
  '#profile': { view: 'profile-view.js', fn: 'renderProfileView', args: [], awaitRender: true },
  '#settings': { view: 'settings-view.js', fn: 'renderSettingsView', args: [], awaitRender: true },
  '#progress': { view: 'progress-view.js', fn: 'renderProgressView', args: [], awaitRender: true },
  '#export-import': {
    view: 'export-import-view.js',
    fn: 'renderExportImportView',
    args: [],
    awaitRender: true,
  },
  '#builder': { view: 'builder-view.js', fn: 'renderBuilderView', args: [], awaitRender: true },
  '#skill-modules': {
    view: 'skill-modules-view.js',
    fn: 'renderSkillModulesView',
    args: [],
    awaitRender: true,
  },
  '#skills-tree': {
    view: 'skills-tree-view.js',
    fn: 'renderSkillsTreeView',
    args: [],
    awaitRender: true,
  },
};

// Routes with dynamic parameters
// `args` is an array of parts[] indices to pass as params, or a function
// receiving the split path that returns the params array.
const paramRoutes = {
  '#exercise/': {
    view: 'exercise-details-view.js',
    fn: 'renderExerciseDetailsView',
    args: [1],
    awaitRender: true,
  },
  '#routine-details/': {
    view: 'routine-details-view.js',
    fn: 'renderRoutineDetailsView',
    args: (parts) => (parts.length === 3 ? [parts[1], parts[2]] : ['routine', parts[1]]),
    awaitRender: true,
  },
  '#skill-module/': {
    view: 'skill-module-detail-view.js',
    fn: 'renderSkillModuleDetailView',
    args: [1],
    awaitRender: true,
  },
  '#shared-workout/': {
    view: 'shared-workout-view.js',
    fn: 'renderSharedWorkoutView',
    args: [1],
    awaitRender: true,
  },
  '#workout-detail/': {
    view: 'workout-detail-view.js',
    fn: 'renderWorkoutDetailView',
    args: (parts) => {
      const index = parseInt(parts[1]);
      // Validate index is a non-negative integer
      if (isNaN(index) || index < 0) {
        return [null]; // Will trigger "not found" error in view
      }
      return [index];
    },
    awaitRender: true,
  },
  '#ai-workout/': { view: 'ai-workout-view.js', fn: 'render', args: [1], awaitRender: true },
};

/**
 * Resolve a hash to its route config and extract parameters
 */
function resolveRoute(hash) {
  // Exact matches first
  if (renderRoutes[hash]) {
    return { ...renderRoutes[hash], params: [] };
  }

  // Check param-based routes
  const cleanHash = hash.replace('#', '');
  const parts = cleanHash.split('/');

  for (const [prefix, config] of Object.entries(paramRoutes)) {
    if (hash.startsWith(prefix)) {
      const args =
        typeof config.args === 'function'
          ? config.args(parts)
          : config.args.map((index) => parts[index]);

      return { ...config, params: args };
    }
  }

  return null;
}

// Render token to prevent stale renders from rapid navigation/locale changes
let currentRenderToken = 0;

async function router() {
  // Increment render token to invalidate any in-flight renders
  const renderToken = ++currentRenderToken;

  // M-14: Clear toasts on route change to prevent stale notifications
  clearToasts();

  // Cleanup any existing view listeners before rendering new view (prevents memory leaks)
  const main = document.getElementById('app');
  if (main) {
    // Call cleanup function if exists (set by previous view)
    if (main._currentViewCleanup && typeof main._currentViewCleanup === 'function') {
      main._currentViewCleanup();
      delete main._currentViewCleanup;
    }
  }

  // Get fresh state
  const state = getState();
  const hash = window.location.hash;

  // Force first-run onboarding before loading any data.
  const needsOnboarding = !state.user?.onboardingCompleted;
  if (needsOnboarding && !hash.startsWith('#shared-workout/')) {
    if (hash !== '#onboarding') {
      window.location.hash = '#onboarding';
      return;
    }

    // Show onboarding view directly without loading all data
    const main = document.getElementById('app');
    if (main) {
      const viewModule = await import('./views/onboarding-view.js');
      const wrapped = ErrorBoundaryService.wrapView(viewModule, 'onboarding-view.js');
      if (wrapped.render) {
        await wrapped.render();
      }
    }
    return;
  }

  // Completed users should not be able to land on the onboarding screen.
  if (!needsOnboarding && hash === '#onboarding') {
    window.location.hash = '#home';
    return;
  }

  // Load data if needed (only if not onboarding)
  // Use explicit initialized flags instead of checking array lengths
  const needsInitialLoad = !state.exercises || state.exercises.length === 0;

  if (needsInitialLoad) {
    const main = document.getElementById('app');
    if (!main) return;

    // FIX: Progressive rendering - show home shell FIRST, hydrate data in background
    // This improves perceived performance by making the UI appear instantly
    main.innerHTML = renderSpinner();

    // Render home view immediately with spinner overlay
    const homeModule = await import('./views/home-view.js');

    // Check if render token is still valid (prevents stale renders)
    if (renderToken !== currentRenderToken) return;

    const wrappedHome = ErrorBoundaryService.wrapView(homeModule, 'home-view.js');
    if (wrappedHome.render) {
      await wrappedHome.render();
    }

    // Load data asynchronously in the background (non-blocking)
    // Only exercises/routines are truly required on boot; others can be lazy-loaded
    Promise.all([
      ensureExercisesLoaded(),
      ensureRoutinesLoaded(),
      // Lazy-load the rest on background
      ensureModulesLoaded(),
      ensureCategoriesLoaded(),
      ensureEquipmentLoaded(),
      ensureMusclesLoaded(),
      ensureDifficultiesLoaded(),
      ensureAIConfigsLoaded(),
    ])
      .then(() => {
        // Only re-render if still on the same route and data actually loaded
        if (window.location.hash !== hash) return;
        if (renderToken !== currentRenderToken) return; // Check render token
        if (!getState().exercises || getState().exercises.length === 0) return;
        router();
      })
      .catch((err) => {
        logger.error('[Router] Background data loading failed:', err);
      });

    hideSpinner();
    return;
  }

  try {
    // Module admin routes (use dynamic imports, not static)
    if (hash === '#exercise-form' || hash.startsWith('#exercise-form?')) {
      const { renderExerciseForm } = await import('./views/exercise-form-view.js');
      await renderExerciseForm();
      return;
    }
    if (hash === '#module-admin' || hash.startsWith('#module-admin/')) {
      const { renderModuleAdminView } = await import('./views/module-admin-view.js');
      if (hash === '#module-admin') {
        await renderModuleAdminView(null);
      } else {
        const parts = hash.split('/');
        // Module IDs can be strings (e.g., "module-abc123") or numbers
        // Don't parseInt - pass raw string ID to support custom module IDs
        const moduleId = parts.length > 1 && parts[1] ? parts[1] : null;
        await renderModuleAdminView(moduleId);
      }
      return;
    }

    // Default to home on empty hash
    if (hash === '') {
      window.location.hash = '#home';
      return;
    }

    // Error/404 fallback
    if (hash.startsWith('#error')) {
      const main = document.getElementById('app');
      if (main) {
        // Dynamic import to avoid static dependency on error-view
        import('./views/error-view.js')
          .then((module) => {
            main.innerHTML = module.renderErrorView(t('error.page_not_found'));
          })
          .catch(() => {
            main.innerHTML = '<div class="error-view"><h1>404</h1><p>Page not found</p></div>';
          });
      }
      return;
    }

    // Resolve and render route
    const routeConfig = resolveRoute(hash);
    if (!routeConfig) {
      const main = document.getElementById('app');
      if (main) {
        // Dynamic import to avoid static dependency on error-view
        import('./views/error-view.js')
          .then((module) => {
            main.innerHTML = module.renderErrorView(t('error.page_not_found'));
          })
          .catch(() => {
            main.innerHTML = '<div class="error-view"><h1>404</h1><p>Page not found</p></div>';
          });
      }
      return;
    }

    // Lazy-load the view module and render with error boundary
    const viewModule = await import(`./views/${routeConfig.view}`);

    // Check if render token is still valid (prevents stale renders)
    if (renderToken !== currentRenderToken) return;

    const wrapped = ErrorBoundaryService.wrapView(viewModule, routeConfig.view);

    if (wrapped.render) {
      await wrapped.render(...routeConfig.params);
    }
  } catch (error) {
    logger.error('Router error:', error);
    const main = document.getElementById('app');
    if (main) {
      // Dynamic import to avoid static dependency on error-view
      import('./views/error-view.js')
        .then((module) => {
          main.innerHTML = module.renderErrorView(t('error.message'));
        })
        .catch(() => {
          main.innerHTML =
            '<div class="error-view"><h1>Error</h1><p>' + t('error.message') + '</p></div>';
        });
    }
  }
}

// ==================== H-06 FIX: Beforeunload Handler ====================
window.addEventListener('beforeunload', (e) => {
  const state = getState();
  if (state.activeWorkout) {
    e.preventDefault();
    e.returnValue = '';
    return '';
  }
});

// Listen for hash changes and route accordingly
window.addEventListener('hashchange', async (event) => {
  const oldUrl = event.oldURL;
  const newUrl = event.newURL;

  // M-23: Check if we're navigating away from active workout
  const oldHash = oldUrl ? oldUrl.split('#')[1] : '';
  const newHash = newUrl ? newUrl.split('#')[1] : '';

  // If leaving active workout, use safe navigation with lock
  if (oldHash === 'active-workout' && newHash !== 'active-workout') {
    const state = getState();
    if (state.activeWorkout) {
      // Guard against re-entrant navigation while confirmation is pending
      if (window._navigationLock) {
        return;
      }
      window._navigationLock = true;
      try {
        const confirmed = await showConfirmation(t('active_workout.confirm_leave'));

        if (!confirmed) {
          // Prevent navigation by restoring the hash
          window.location.hash = '#active-workout';
          return;
        }
      } finally {
        window._navigationLock = false;
      }
    }
  }

  await router();
});

// Listen for locale changes and re-render the current view + header
document.addEventListener('localeChange', async () => {
  try {
    const dataCache = await import('./services/data-cache.js');
    await dataCache.reloadCacheForLocale();

    // H-18: invalidate locale-keyed AI config cache before reloading configs.
    invalidateAIConfigCache();

    // Reload all data from IndexedDB (parallelized)
    const api = await import('./services/api.js');
    const [exercises, routines, categories, equipment, muscles, difficulties, modules, aiConfigs] =
      await Promise.all([
        api.fetchExercises(),
        api.fetchRoutines(),
        api.fetchCategories(),
        api.fetchEquipment(),
        api.fetchMuscles(),
        api.fetchDifficulties(),
        api.fetchSkillModules(),
        api.fetchAIConfigs(),
      ]);
    updateState({
      exercises,
      routines,
      categories,
      equipment,
      muscles,
      difficulties,
      modules,
      aiConfigs,
    });
  } catch (err) {
    logger.warn('Could not reload data on locale change:', err);
  }

  // Re-render current view once (no hash juggling / double route cycles)
  await router();
});

// Initialize undo service after main app is ready
initUndoService();

// ==================== Background Data Sync Check ====================
// Periodically check for data updates when online
let lastCheckTime = 0;
const CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

async function checkForDataUpdates() {
  // Only check if we're online
  if (!navigator.onLine) {
    return;
  }

  // Record the check time at the start so periodic checks are not skipped (H-13)
  lastCheckTime = Date.now();

  try {
    // isCacheStale() compares the server's dataVersion (fetched with a
    // cache-busting query) against the version stored in IndexedDB.
    if (await isCacheStale()) {
      const { show } = await import('./services/toast-service.js');
      show(t('data_sync.updating'), 'info');

      // Sync the cache from network
      const synced = await syncDataCache();
      if (synced) {
        const { loadDataToState } = await import('./services/data-cache.js');
        await loadDataToState();
        // Re-render current view to reflect updates
        await router();
        show(t('data_sync.success'), 'success');
      }
    }
  } catch (error) {
    logger.warn('[DataSync] Error checking for updates:', error);
  }
}

let dataSyncInterval = null;

function scheduleDataSyncCheck() {
  if (lastCheckTime === 0) {
    checkForDataUpdates();
  }

  if (dataSyncInterval) return;
  dataSyncInterval = setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    if (Date.now() - lastCheckTime >= CHECK_INTERVAL_MS) {
      checkForDataUpdates();
    }
  }, CHECK_INTERVAL_MS);
}

// Listen for online/offline events
window.addEventListener('online', () => {
  checkForDataUpdates();
});
