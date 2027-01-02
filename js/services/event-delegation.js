/**
 * Event Delegation Service
 * Centralized event handling to replace inline onclick handlers
 * Follows project conventions for event delegation
 */

import { getState, updateState } from './state.js';
import { saveForUndo } from './undo-service.js';
import { show } from './toast-service.js';
import { showConfirmation as showConfirmationModal } from './confirmation-modal.js';
import { formatWorkoutSummary } from '../utils/workout-summary.js';
import { deleteRoutine as dbDeleteRoutine, deleteWorkout } from './database.js';
import { routinesLoad } from './database.js';
import { storeSharedComments, loadSharedComments } from './database.js';
import { ValidationService } from './validation.js';
import { BODY_FAT_MIN, BODY_FAT_MAX } from '../constants.js';
import { renderSharedWorkoutView } from '../views/shared-workout-view.js';
import { t } from '../i18n.js';
import { logger } from '../utils/logger.js';

let handlers = [];
// H8 FIX: Promise queue to serialize mutations and prevent race conditions
let mutationQueue = Promise.resolve();

/**
 * Initialize all event delegation listeners
 * Call this once during app initialization in main.js
 * @param {HTMLElement} mainElement - The main #app container element
 */
export function initializeEventDelegation(mainElement) {
  // M-35: idempotency guard — never stack a second set of delegated listeners
  if (handlers.length > 0) {
    cleanupEventDelegation();
  }

  const navHandler = handleNavigationClick;
  const routineHandler = handleRoutinesClick;
  const exerciseHandler = handleExerciseClick;
  const profileHandler = handleProfileClick;
  const workoutHandler = handleWorkoutClick;
  const errorBoundaryHandler = handleErrorCodeClick;
  const formHandler = handleFormSubmit;
  const headerHandler = handleHeaderClicks;

  mainElement.addEventListener('click', navHandler);
  mainElement.addEventListener('click', routineHandler);
  mainElement.addEventListener('click', exerciseHandler);
  mainElement.addEventListener('click', profileHandler);
  mainElement.addEventListener('click', workoutHandler);
  mainElement.addEventListener('click', errorBoundaryHandler);
  mainElement.addEventListener('submit', formHandler);
  mainElement.addEventListener('click', headerHandler);

  handlers = [
    { el: mainElement, type: 'click', fn: navHandler },
    { el: mainElement, type: 'click', fn: routineHandler },
    { el: mainElement, type: 'click', fn: exerciseHandler },
    { el: mainElement, type: 'click', fn: profileHandler },
    { el: mainElement, type: 'click', fn: workoutHandler },
    { el: mainElement, type: 'click', fn: errorBoundaryHandler },
    { el: mainElement, type: 'submit', fn: formHandler },
    { el: mainElement, type: 'click', fn: headerHandler },
  ];
}

/**
 * Handle navigation clicks (hash changes)
 */
function handleNavigationClick(e) {
  const button = e.target.closest('[data-nav]');
  if (!button) return;

  e.preventDefault();
  const navTarget = button.dataset.nav;

  // Special case: "back" means go back in history
  if (navTarget === 'back') {
    window.history.back();
  } else {
    window.location.hash = navTarget;
  }
}

/**
 * Handle header clicks (theme toggle, locale toggle)
 * These are moved here from header.js to persist across header re-renders
 */
async function handleHeaderClicks(e) {
  const themeToggle = e.target.closest('#theme-toggle');
  if (themeToggle) {
    e.preventDefault();

    // H-08: single source of truth is state.settings.appearance.theme.
    // Resolve the current preference, toggle it, apply, and persist to state.
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    // Import once and cache for subsequent calls
    const [{ t }, themeUtils] = await Promise.all([
      import('../i18n.js'),
      import('../utils/theme.js'),
    ]);

    themeUtils.applyTheme(newTheme);

    const state = getState();
    updateState({
      settings: {
        ...(state.settings || {}),
        appearance: {
          ...(state.settings?.appearance || {}),
          theme: newTheme,
        },
      },
    });

    const icon = themeToggle.querySelector('.icon');
    if (icon) {
      icon.textContent = newTheme === 'dark' ? t('theme.light') : t('theme.dark');
    }
    return;
  }

  const localeToggle = e.target.closest('#locale-toggle');
  if (localeToggle) {
    e.preventDefault();
    const i18n = await import('../i18n.js');
    const locales = i18n.getAvailableLocales();
    const current = i18n.getLocale();
    const idx = locales.findIndex((l) => l.code === current);
    const next = locales[(idx + 1) % locales.length].code;
    i18n.setLocale(next);
    // localeChange event will be dispatched by setLocale
    // main.js listens for it and re-renders everything
    return;
  }
}

/**
 * Handle routine and workout clicks
 */
function handleRoutinesClick(e) {
  // Start routine button (from home-view)
  const startBtn = e.target.closest('[data-start-routine]');
  if (startBtn) {
    e.preventDefault();
    const routineIndex = startBtn.dataset.routineIndex ?? startBtn.dataset.programIndex;
    const programIndex = Number.parseInt(routineIndex, 10);

    // M-20: Add NaN guard before using index
    if (!Number.isFinite(programIndex)) {
      logger.warn('Invalid routine index:', routineIndex);
      return;
    }

    handleStartRoutinesFromHome(programIndex);
    return;
  }
}

/**
 * Start routine from home view featured routines
 */
function handleStartRoutinesFromHome(programIndex) {
  const state = getState();
  const routine = state?.routines?.[programIndex];

  if (routine) {
    updateState({
      activeWorkout: {
        routine: routine,
        progress: {},
        currentExerciseIndex: 0,
        currentSetIndex: 0,
        workoutMode: 'manual',
      },
    });
    window.location.hash = '#active-workout';
  }
}

/**
 * Handle edit routine action
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function handleEditRoutines(type, id) {
  updateState({
    editingRoutines: { type, id },
  });
  window.location.hash = '#builder';
}

/**
 * Handle copy routine action
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function handleCopyRoutines(type, id) {
  const state = getState();
  const exercises = state.exercises || [];

  let routine;
  if (type === 'routine') {
    routine = state.routines?.find((p) => String(p.id) === String(id));
  }

  if (!routine) {
    show(t('routines.not_found'), 'error');
    return;
  }

  // Build routine text
  let programText = `*${routine.name}*\n\n`;

  if (routine.warmup && routine.warmup.length > 0) {
    programText += `*${t('routines.warmup')}*\n`;
    routine.warmup.forEach((ex) => {
      const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
      programText += `- ${exercise ? exercise.name : t('routines.unknown')}: ${ex.sets} ${t('routines.sets')} ✕ ${ex.reps} ${t('routines.reps')} (${t('routines.rest')}: ${ex.restTime}s)\n`;
    });
    programText += '\n';
  }

  programText += `*${t('routines.exercises')}*\n`;
  routine.exercises.forEach((ex) => {
    const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
    programText += `- ${exercise ? exercise.name : t('routines.unknown')}: ${ex.sets} ${t('routines.sets')} ✕ ${ex.reps} ${t('routines.reps')} (${t('routines.rest')}: ${ex.restTime}s)\n`;
  });

  if (routine.cooldown && routine.cooldown.length > 0) {
    programText += `\n*${t('routines.cooldown')}*\n`;
    routine.cooldown.forEach((ex) => {
      const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
      programText += `- ${exercise ? exercise.name : t('routines.unknown')}: ${ex.sets} ${t('routines.sets')} ✕ ${ex.reps} ${t('routines.reps')} (${t('routines.rest')}: ${ex.restTime}s)\n`;
    });
  }

  // Copy to clipboard
  navigator.clipboard
    .writeText(programText)
    .then(() => {
      show(t('routines.copy_success'), 'success');
    })
    .catch((err) => {
      logger.error('Failed to copy:', err);
      show(t('routines.copy_failed'), 'error');
    });
}

/**
 * Handle exercise clicks
 */
function handleExerciseClick(e) {
  // Favorite toggle button (exercise-card-favorite class)
  const favBtn = e.target.closest('.exercise-card-favorite');
  if (favBtn) {
    e.preventDefault();
    e.stopPropagation();
    const exerciseId = favBtn.getAttribute('data-exercise-id');
    if (exerciseId) {
      handleToggleFavorite(exerciseId);
    }
    return;
  }

  // Favorite toggle (data-favorite attribute - for backward compatibility)
  const favBtnAttr = e.target.closest('[data-favorite]');
  if (favBtnAttr) {
    e.preventDefault();
    const exerciseId = favBtnAttr.dataset.favorite;
    handleToggleFavorite(exerciseId);
    return;
  }

  // Create Routine action (from home view)
  const createRoutinesBtn = e.target.closest('[data-action="create-routine"]');
  if (createRoutinesBtn) {
    e.preventDefault();
    e.stopPropagation();
    updateState({
      createNewRoutine: true,
      editingRoutines: null,
      editingModule: null,
    });
    window.location.hash = '#builder';
    return;
  }

  // IGNORE: Don't handle clicks on checkboxes in builder view
  // Checkboxes have data-exercise-id but shouldn't navigate to details
  if (e.target.closest('input[type="checkbox"][data-exercise-id]')) {
    return;
  }

  // Exercise card click (navigate to details)
  const exerciseCard = e.target.closest('[data-exercise-id]');
  if (exerciseCard) {
    e.preventDefault();
    const exerciseId = exerciseCard.dataset.exerciseId;
    window.location.hash = `#exercise/${exerciseId}`;
    return;
  }
}

/**
 * Toggle favorite for exercise
 */
function handleToggleFavorite(exerciseId) {
  const state = getState();
  const user = state.user || {};
  let favoriteExerciseIds = [...(user.favoriteExerciseIds || [])];

  // Normalize exerciseId to string for consistent comparison
  const normalizedId = String(exerciseId);

  // Toggle the exercise in favorites using String comparison
  if (favoriteExerciseIds.some((id) => String(id) === normalizedId)) {
    favoriteExerciseIds = favoriteExerciseIds.filter((id) => String(id) !== normalizedId);
  } else {
    favoriteExerciseIds.push(normalizedId);
  }

  updateState({ user: { ...user, favoriteExerciseIds } });
}

/**
 * Handle profile clicks
 */
function handleProfileClick(e) {
  // Delete metric button
  const deleteMetricBtn = e.target.closest('[data-delete-metric]');
  if (deleteMetricBtn) {
    e.preventDefault();
    const index = Number.parseInt(deleteMetricBtn.dataset.index, 10);
    if (!Number.isFinite(index)) return;
    handleDeleteMetric(index);
    return;
  }

  // Delete workout history button
  const deleteHistoryBtn = e.target.closest('[data-delete-workout]');
  if (deleteHistoryBtn) {
    e.preventDefault();
    const index = Number.parseInt(deleteHistoryBtn.dataset.index, 10);
    if (!Number.isFinite(index)) return;
    handleDeleteWorkoutHistory(index);
    return;
  }

  // Navigate to workout detail
  const workoutItem = e.target.closest('[data-workout-item]');
  if (workoutItem) {
    e.preventDefault();
    const index = Number.parseInt(workoutItem.dataset.index, 10);
    if (!Number.isFinite(index)) return;
    window.location.hash = `#workout-detail/${index}`;
    return;
  }
}

/**
 * Handle workout summary clicks
 */
function handleWorkoutClick(e) {
  // Share workout button (M-35: honor optional data-workout-id/index)
  const shareBtn = e.target.closest('[data-share-workout]');
  if (shareBtn) {
    e.preventDefault();
    handleShareWorkout(shareBtn);
    return;
  }
}

/**
 * Handle form submissions
 */
function handleFormSubmit(e) {
  // Body metrics form
  const bodyMetricsForm = e.target.closest('#body-metrics-form');
  if (bodyMetricsForm) {
    e.preventDefault();
    handleBodyMetricsSubmit(e.target);
    return;
  }

  // Comment form
  const commentForm = e.target.closest('#comment-form');
  if (commentForm) {
    e.preventDefault();
    handleCommentSubmit(e.target);
    return;
  }

  // Onboarding form - handled inline in onboarding-view.js, don't intercept
  const onboardingForm = e.target.closest('#onboarding-form');
  if (onboardingForm) {
    // Let the inline handler in onboarding-view.js handle this
    // Don't prevent default here
    return;
  }
}

/**
 * Handle error boundary button clicks
 */
function handleErrorCodeClick(e) {
  // Go home button (from error-boundary-service)
  const goHomeBtn = e.target.closest('[data-error-go-home]');
  if (goHomeBtn) {
    e.preventDefault();
    window.location.hash = '#';
    return;
  }

  // Reload page button (from error-boundary-service)
  const reloadBtn = e.target.closest('[data-error-reload]');
  if (reloadBtn) {
    e.preventDefault();
    location.reload();
    return;
  }
}

/**
 * ==================== ACTION HANDLERS ====================
 */

/**
 * Handle delete routine action
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export async function handleDeleteRoutines(type, id) {
  const state = getState();

  if (type === 'routine') {
    const routine = state.routines?.find((p) => String(p.id) === String(id));
    if (routine) {
      const confirmed = await showConfirmationModal(
        t('routines.delete_confirm', { name: routine.name }),
      );
      if (confirmed) {
        try {
          await saveForUndo('routine', routine, routine.id);
          await dbDeleteRoutine(routine.id);
          // Reload routines from IndexedDB and update state
          const refreshedRoutines = await routinesLoad();
          updateState({ routines: refreshedRoutines });
          show(t('routines.delete_success'), 'success');
          window.location.hash = '#routines';
        } catch (error) {
          logger.error('Failed to delete routine:', error);
          show(t('routines.delete_failed'), 'error');
        }
      }
    }
  }
}

/**
 * Handle delete metric action
 * H8 FIX: Re-read state immediately before writing to prevent race conditions
 */
function handleDeleteMetric(index) {
  showConfirmationModal(t('profile.delete_metric_confirm')).then(async (confirmed) => {
    if (!confirmed) return;

    // Serialize mutation to prevent parallel actions from losing updates
    mutationQueue = mutationQueue.then(async () => {
      // Re-read state immediately before writing (prevents stale snapshot)
      const state = getState();
      const user = { ...(state.user || {}) };
      const bodyMetrics = [...(user.bodyMetrics || [])];

      const metricToDelete = bodyMetrics[index];
      if (metricToDelete) {
        await saveForUndo('body-metric', metricToDelete, index);
      }

      bodyMetrics.splice(index, 1);
      user.bodyMetrics = bodyMetrics.map((metric, i) => ({
        ...metric,
        index: i,
      }));

      updateState({ user });
      // Re-render profile view
      import('../views/profile-view.js').then(({ renderProfileView }) => {
        renderProfileView();
      });
    });
  });
}

/**
 * Handle delete workout history action
 * H8 FIX: Re-read state immediately before writing to prevent race conditions
 */
async function handleDeleteWorkoutHistory(index) {
  const confirmed = await showConfirmationModal(t('profile.delete_workout_confirm'));
  if (!confirmed) return;

  // Serialize mutation to prevent parallel actions from losing updates
  mutationQueue = mutationQueue.then(async () => {
    // Re-read state immediately before writing (prevents stale snapshot)
    const state = getState();
    const historyItem = state.history?.[index];
    if (!historyItem) return;

    try {
      // Save for undo and persist deletion to IndexedDB
      await saveForUndo('workout-history', historyItem, index);
      await deleteWorkout(historyItem.id);

      // Update state with fresh read
      const freshState = getState();
      const newHistory = (freshState.history || []).filter((_, i) => i !== index);
      updateState({ history: newHistory });

      // Re-render profile view
      import('../views/profile-view.js').then(({ renderProfileView }) => {
        renderProfileView();
      });
    } catch (error) {
      logger.error('Failed to delete workout:', error);
      show(t('profile.delete_workout_failed') || 'Failed to delete workout', 'error');
    }
  });
}

/**
 * Handle share workout action
 * H8 FIX: Report share success based on actual outcome
 */
function handleShareWorkout(shareBtn = null) {
  const state = getState();
  const history = state.history || [];
  let lastWorkout = history.length > 0 ? history[history.length - 1] : null;

  if (shareBtn) {
    const idx = Number.parseInt(shareBtn.dataset.workoutIndex ?? shareBtn.dataset.index ?? '', 10);
    if (Number.isFinite(idx) && history[idx]) {
      lastWorkout = history[idx];
    } else if (shareBtn.dataset.workoutId) {
      lastWorkout =
        history.find((w) => w && String(w.id) === String(shareBtn.dataset.workoutId)) ||
        lastWorkout;
    }
  }

  if (!lastWorkout) {
    show(t('summary.no_workout_to_share'), 'info');
    return;
  }

  const workoutText = formatWorkoutSummary(lastWorkout);

  // Try Web Share API first (native sharing on mobile)
  if (navigator.share) {
    navigator
      .share({
        title: t('workout_detail.share'),
        text: workoutText,
      })
      .then(() => {
        // H8 FIX: Report based on actual share outcome
        show(t('summary.share_success') || 'Workout shared successfully', 'success');
      })
      .catch((err) => {
        // User cancelled share or share failed — fall back to clipboard
        if (err.name !== 'AbortError') {
          fallbackCopy(workoutText);
        }
      });
  } else {
    fallbackCopy(workoutText);
  }
}

function fallbackCopy(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        show(t('summary.copy_success'), 'success');
      })
      .catch(() => {
        prompt(t('summary.copy_fallback'), text);
      });
  } else {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      show(t('summary.copy_success'), 'success');
    } catch {
      prompt(t('summary.copy_fallback'), text);
    }
    document.body.removeChild(textArea);
  }
}

function handleBodyMetricsSubmit(form) {
  const weightInput = form.querySelector('#weight');
  const bodyFatInput = form.querySelector('#bodyFat');

  // Validate input is a proper number before parsing (reject '12abc' as invalid)
  const weightStr = weightInput.value.trim();
  const bodyFatStr = bodyFatInput.value.trim();

  // Strict validation: must be a valid number string (no trailing garbage)
  if (!/^\d+(\.\d+)?$/.test(weightStr)) {
    show(t('profile.weight_validation'), 'error');
    return;
  }

  const weight = parseFloat(weightStr);

  // Validate weight using ValidationService
  const weightValidation = ValidationService.validateNumber(weight.toString());
  if (!weightValidation.valid) {
    show(weightValidation.error, 'error');
    return;
  }

  // Validate body fat if provided using constants
  let bodyFat = null;
  if (bodyFatStr !== '') {
    // Strict validation: must be a valid number string
    if (!/^\d+(\.\d+)?$/.test(bodyFatStr)) {
      show(t('profile.body_fat_validation'), 'error');
      return;
    }

    bodyFat = parseFloat(bodyFatStr);
    const bodyFatValidation = ValidationService.validateNumber(bodyFat.toString());
    if (!bodyFatValidation.valid) {
      show(bodyFatValidation.error, 'error');
      return;
    }
    if (bodyFat < BODY_FAT_MIN || bodyFat > BODY_FAT_MAX) {
      show(t('profile.body_fat_range'), 'error');
      return;
    }
  }

  const state = getState();
  const user = { ...(state.user || {}) };
  const bodyMetrics = [...(user.bodyMetrics || [])];

  bodyMetrics.push({
    date: new Date().toISOString(),
    weight,
    bodyFat,
    index: bodyMetrics.length,
  });
  user.bodyMetrics = bodyMetrics;

  updateState({ user });

  // Clear form and re-render
  weightInput.value = '';
  bodyFatInput.value = '';

  // Re-render profile view
  import('../views/profile-view.js').then(({ renderProfileView }) => {
    renderProfileView();
  });
}

async function handleCommentSubmit(form) {
  const nameInput = form.querySelector('#comment-name');
  const textInput = form.querySelector('#comment-text');
  const name = nameInput.value.trim();
  const text = textInput.value.trim();

  if (!name || !text) {
    show(t('shared_workout.enter_name_comment'), 'error');
    return;
  }

  const workoutId = form.dataset.workoutId;
  if (!workoutId) {
    logger.error('Workout ID not found on comment form');
    return;
  }

  // Load existing comments from IndexedDB
  let comments;
  try {
    comments = await loadSharedComments(workoutId);
  } catch (error) {
    logger.error('Error loading comments from IndexedDB:', error);
    comments = [];
  }

  comments.push({
    // Store raw values; escape only when rendering to avoid double-escaping.
    name,
    text,
    date: new Date().toISOString(),
  });

  // Save back to IndexedDB
  try {
    await storeSharedComments(workoutId, comments);
  } catch (error) {
    logger.error('Error saving comments to IndexedDB:', error);
    show(t('shared_workout.comment_save_error') || 'Failed to save comment.', 'error');
    return;
  }

  // Clear form and re-render
  nameInput.value = '';
  textInput.value = '';

  // Trigger re-render by dispatching state change
  renderSharedWorkoutView(workoutId);
}

/**
 * Get current editing module (for undo save)
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function setCurrentEditingModule(module) {
  window.currentEditingModule = module;
}

/**
 * Clean up all event listeners and release references
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function cleanupEventDelegation() {
  handlers.forEach(({ el, type, fn }) => {
    el.removeEventListener(type, fn);
  });
  handlers = [];
}
