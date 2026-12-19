import { getState, updateState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { getUnlockedAchievements } from '../services/achievements.js';
import { escapeHtml } from '../utils/html-helpers.js';

export function renderWorkoutSummaryView() {
  const main = document.getElementById('app');
  const { history = [] } = getState();

  // Get the most recent workout
  const lastWorkout = history.length > 0 ? history[history.length - 1] : null;

  // Calculate total volume (reps × weight) if weight data available
  const totalVolume = lastWorkout ? calculateTotalVolume(lastWorkout) : 0;

  // Get unlocked achievements to display
  const unlockedAchievements = getUnlockedAchievements();

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
  <h1>${t('summary.complete_title')}</h1>
  
  ${lastWorkout ? `\n  <h2>${lastWorkout.routine?.name || t('summary.custom_workout')}</h2>\n  <p>${t('summary.completed_exercises', { count: lastWorkout.exercises?.length || 0 })}</p>\n  ${totalVolume > 0 ? `<p class="volume-stats"><strong>${t('summary.total_volume')}</strong> ${totalVolume} kg</p>` : ''}\n  ` : ''}
  
  ${
    unlockedAchievements.length > 0
      ? `
  <div class="achievements-section">
  <h3>${t('summary.recent_achievements')}</h3>
  ${unlockedAchievements
    .slice(0, 5)
    .map(
      (ach) => `
  <div class="achievement-item">
  <span class="achievement-emoji">${ach.emoji}</span>
  <div class="achievement-details">
  <strong>${escapeHtml(ach.name)}</strong>
  <p>${escapeHtml(ach.description)}</p>
  </div>
  </div>
  `
    )
    .join('')}
  </div>
  `
      : ''
  }
  
  <h3 class="feedback-heading">${t('summary.feedback_heading')}</h3>
  <p class="feedback-instruction">${t('summary.feedback_instruction')}</p>
  
  <div class="difficulty-buttons">
  <button class="btn btn-difficulty btn-difficult-easy" data-rating="too_easy">
  😊 ${t('summary.rating_easy')}
  </button>
  <button class="btn btn-difficulty btn-difficulty-right" data-rating="just_right">
  😐 ${t('summary.rating_right')}
  </button>
  <button class="btn btn-difficulty btn-difficulty-hard" data-rating="too_hard">
  😓 ${t('summary.rating_hard')}
  </button>
  </div>
  
  <div id="adaptive-suggestion" class="adaptive-suggestion hidden"></div>
  
  <div class="summary-actions">
  <button class="btn share-workout-btn" data-share-workout>${t('summary.copy_clipboard')}</button>
  <button class="btn btn-secondary view-progress-btn" data-nav="#progress">${t('summary.view_progress')}</button>
  <button class="btn btn-secondary back-to-home-btn" data-nav="#home">${t('summary.back')}</button>
  <button class="btn btn-secondary view-profile-btn" data-nav="#profile">${t('summary.view_profile')}</button>
  </div>
    </div>
  `;

  // Add difficulty rating event listeners
  const difficultyButtons = main.querySelectorAll('.btn-difficulty');
  difficultyButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const rating = btn.getAttribute('data-rating');

      // Update adaptive suggestion based on rating
      showAdaptiveSuggestion(rating);

      // Save the rating to user state (for achievement checking)
      const state = getState();
      const user = state.user || {};
      user.lastDifficultyRating = rating;
      updateState({ user });

      // Hide buttons after selection
      difficultyButtons.forEach((b) => (b.disabled = true));
    });
  });

  // Export for router usage
}

function showAdaptiveSuggestion(rating) {
  const suggestionEl = document.getElementById('app').querySelector('#adaptive-suggestion');
  let message;

  switch (rating) {
    case 'too_easy':
      message = `
  <div class="suggestion-card">
  <h4>${t('summary.suggestion_easy_title')}</h4>
  <p>${t('summary.suggestion_easy_intro')}</p>
  <ul>
  <li>${t('summary.suggestion_easy_1')}</li>
  <li>${t('summary.suggestion_easy_2')}</li>
  <li>${t('summary.suggestion_easy_3')}</li>
  <li>${t('summary.suggestion_easy_4')}</li>
  </ul>
  </div>
  `;
      break;

    case 'just_right':
      message = `
  <div class="suggestion-card">
  <h4>${t('summary.suggestion_right_title')}</h4>
  <p>${t('summary.suggestion_right_desc')}</p>
  </div>
  `;
      break;

    case 'too_hard':
      message = `
  <div class="suggestion-card">
  <h4>${t('summary.suggestion_hard_title')}</h4>
  <p>${t('summary.suggestion_hard_intro')}</p>
  <ul>
  <li>${t('summary.suggestion_hard_1')}</li>
  <li>${t('summary.suggestion_hard_2')}</li>
  <li>${t('summary.suggestion_hard_3')}</li>
  <li>${t('summary.suggestion_hard_4')}</li>
  </ul>
  </div>
  `;
      break;
  }

  suggestionEl.innerHTML = message;
  suggestionEl.classList.remove('hidden');
}

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderWorkoutSummaryView };

/**
 * Calculate total volume (reps × weight) for workout
 * @param {Object} workout - Workout object
 * @returns {number} Total volume in kg
 */
function calculateTotalVolume(workout) {
  let totalVolume = 0;

  (workout.exercises || []).forEach((exercise) => {
    const sets =
      exercise.actualRepsWithWeight ||
      (exercise.actualReps ? exercise.actualReps.map((reps) => ({ reps })) : []);

    sets.forEach((set) => {
      const reps = typeof set === 'object' ? set.reps : set;
      const weight = typeof set === 'object' ? set.weight || 0 : 0;

      if (weight > 0) {
        totalVolume += reps * weight;
      }
    });
  });

  return totalVolume;
}
