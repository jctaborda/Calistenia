import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { formatWorkoutDate, formatDate } from '../utils/date-formatter.js';
import { loadSharedComments, loadSharedWorkout } from '../services/database.js';
import { escapeHtml } from '../utils/html-helpers.js';

export async function renderSharedWorkoutView(workoutId) {
  const main = document.getElementById('app');

  // M-14: load shared workout snapshot from IndexedDB (with legacy fallback)
  const workout = await loadSharedWorkout(workoutId);

  if (!workout) {
    main.innerHTML =
      renderHeader() +
      `
       <div class="card">
         <h1>${t('shared_workout.not_found')}</h1>
         <p>${t('shared_workout.not_found_desc')}</p>
         <button class="btn" data-nav="#home">${t('shared_workout.back')}</button>
       </div>
     `;
    return;
  }

  const sharedComments = await loadSharedComments(workoutId);

  // Format date
  const formattedDate = formatWorkoutDate(workout.date, true);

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
            <h3>${index + 1}. ${escapeHtml(ex.exerciseName)}</h3>
            <p><strong>${t('shared_workout.target')}</strong> ${escapeHtml(t('shared_workout.sets_reps', { sets: ex.targetSets, reps: ex.targetReps }))}</p>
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
                <strong>${escapeHtml(comment.name)}</strong>
                <p>${escapeHtml(comment.text)}</p>
                <small>${formatDate(comment.date)}</small>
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
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderSharedWorkoutView };
