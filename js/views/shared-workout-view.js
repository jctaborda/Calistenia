import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { formatDate } from '../utils/date-formatter.js';
import { loadSharedComments, loadSharedWorkout } from '../services/database.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { renderSpinner } from '../components/spinner.js';
import { renderErrorView } from './error-view.js';
import { logger } from '../utils/logger.js';

export async function renderSharedWorkoutView(workoutId) {
  const main = document.getElementById('app');

  // Register a cleanup hook so the router can discard stale async renders
  let active = true;
  main._currentViewCleanup = () => {
    active = false;
  };

  // M-01: Show loading state while fetching shared workout
  main.innerHTML = renderHeader() + renderSpinner();

  try {
    // W-23 FIX: Decode workout ID safely before DB lookup
    const decodedWorkoutId = decodeURIComponent(workoutId || '');
    // M-01: Load shared workout snapshot from IndexedDB (with legacy fallback)
    const workout = await loadSharedWorkout(decodedWorkoutId);
    if (!active) return;

    // M-01: Validate workout payload structure
    if (!workout || typeof workout !== 'object') {
      // H10 FIX: Use renderErrorView alone (it already includes renderHeader)
      main.innerHTML = renderErrorView(t('shared_workout.not_found'));
      return;
    }

    if (!workout.exercises || !Array.isArray(workout.exercises)) {
      // H10 FIX: Use renderErrorView alone (it already includes renderHeader)
      main.innerHTML = renderErrorView(t('shared_workout.malformed_data'));
      return;
    }

    // H10 FIX: Removed unreachable dead block (line 37 was unreachable due to early return above)

    // M-01: Load comments with error handling
    let sharedComments = [];
    try {
      sharedComments = await loadSharedComments(decodedWorkoutId);
      if (!Array.isArray(sharedComments)) {
        logger.warn('[SharedWorkoutView] Invalid comments payload, using empty array');
        sharedComments = [];
      }
    } catch (error) {
      logger.warn('[SharedWorkoutView] Failed to load comments:', error);
      // Continue without comments rather than failing entire view
    }

    // M-01: Use consistent date formatter (formatDate instead of formatWorkoutDate)
    const formattedDate = formatDate(workout.date, { mode: 'relative' });
    if (!active) return;

    main.innerHTML =
      renderHeader() +
      `
      <div class="card">
        <h1>${t('shared_workout.title')}</h1>
        <p>${t('shared_workout.shared_on')} ${formattedDate}</p>
        
        <h2>${escapeHtml(workout.routine?.name || '')}</h2>

        <div class="workout-details">
          ${(workout.exercises || [])
            .map(
              (ex, index) => `
            <div class="card shared-workout-card">
              <h3>${index + 1}. ${escapeHtml(ex.exerciseName || t('shared_workout.unknown_exercise'))}</h3>
              <p><strong>${t('shared_workout.target')}</strong> ${escapeHtml(t('shared_workout.sets_reps', { sets: ex.targetSets || 0, reps: ex.targetReps || 0 }))}</p>
              <p><strong>${t('shared_workout.completed')}</strong> ${
                Array.isArray(ex.actualReps) && ex.actualReps.length > 0
                  ? escapeHtml(t('shared_workout.reps_per_set', { reps: ex.actualReps.join(', ') }))
                  : t('shared_workout.not_logged')
              }</p>
            </div>
          `
            )
            .join('')}
        </div>
        
        <!-- Comment Section -->
        <div class="comments-section">
          <h3>${t('shared_workout.comments')}</h3>
          
          ${
            sharedComments.length > 0
              ? `
            <div class="comments-list">
              ${sharedComments
                .map(
                  (comment) => `
                <div class="comment">
                  <strong>${escapeHtml(comment.name || t('shared_workout.anonymous'))}</strong>
                  <p>${escapeHtml(comment.text || '')}</p>
                  <small>${formatDate(comment.date, { mode: 'relative' })}</small>
                </div>
              `
                )
                .join('')}
            </div>
          `
              : `<p class="comments-empty">${t('shared_workout.no_comments')}</p>`
          }
          
          <form id="comment-form" class="comment-form" data-workout-id="${escapeHtml(workoutId)}">
            <input type="text" id="comment-name" placeholder="${t('shared_workout.your_name')}" required 
                   class="comment-input">
            <textarea id="comment-text" placeholder="${t('shared_workout.write_comment')}" required 
                      rows="3" class="comment-input"></textarea>
            <button type="submit" class="btn">${t('shared_workout.post_comment')}</button>
          </form>
        </div>
        
        <div class="mt-2rem">
          <button class="btn btn-secondary" data-nav="#home">${t('shared_workout.back')}</button>
        </div>
      </div>
    `;

    // Handle comment form submission - delegation handles this, remove local handler
    // Comment form is handled by event-delegation.js
  } catch (error) {
    logger.error('[SharedWorkoutView] Failed to render:', error);
    // W-23 FIX: Check if view is still active before rendering error
    if (!active) return;
    // H10 FIX: Use renderErrorView alone (it already includes renderHeader)
    main.innerHTML = renderErrorView(t('shared_workout.load_error'));
  }
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderSharedWorkoutView };
