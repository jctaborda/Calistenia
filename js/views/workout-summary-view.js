import { getState, updateState } from '../services/state.js';
import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { getUnlockedAchievements } from '../services/achievements.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { calculateTotalVolume } from '../utils/workout-stats.js';

// Get the current unit system for volume display
function getWeightUnit() {
  const state = getState();
  return state.settings?.units === 'imperial' ? 'lbs' : 'kg';
}

export function renderWorkoutSummaryView() {
  const main = document.getElementById('app');
  const { history = [] } = getState();

  // Get the most recent workout
  const lastWorkout = history.length > 0 ? history[history.length - 1] : null;

  // R-13 FIX: Use separateMetrics to properly distinguish weighted vs bodyweight volume
  // This prevents mixing kg·reps with bodyweight reps in a single total
  const volumeMetrics = lastWorkout
    ? calculateTotalVolume(lastWorkout, { separateMetrics: true, includeBodyweight: false })
    : { weightedVolume: 0, bodyweightVolume: 0, totalVolume: 0 };

  // Get unlocked achievements to display
  const unlockedAchievements = getUnlockedAchievements();

  main.innerHTML =
    renderHeader() +
    `
    <div class="card">
  <h1>${t('summary.complete_title')}</h1>
  
  ${lastWorkout ? `\n  <h2>${escapeHtml(lastWorkout.routine?.name || t('summary.custom_workout'))}</h2>\n  <p>${t('summary.completed_exercises', { count: lastWorkout.exercises?.length || 0 })}</p>\n  ${volumeMetrics.weightedVolume > 0 ? `<p class="volume-stats"><strong>${t('summary.total_volume')}</strong> ${volumeMetrics.weightedVolume} ${getWeightUnit()}</p>` : ''}\n  ` : ''}
  
  ${
    unlockedAchievements.length > 0
      ? `
  <div class="achievements-section">
  <h3>${t('summary.recent_achievements')}</h3>
  ${unlockedAchievements
    .slice(-5)
    .reverse()
    .map(
      (ach) => `
  <div class="achievement-item">
  <span class="achievement-emoji">${escapeHtml(ach.emoji)}</span>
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

  // Add difficulty rating event listeners with proper cleanup
  const difficultyButtons = main.querySelectorAll('.btn-difficulty');
  const handleDifficultyClick = (e) => {
    const btn = e.target.closest('.btn-difficulty');
    if (!btn) return;

    const rating = btn.getAttribute('data-rating');

    // Update adaptive suggestion based on rating
    showAdaptiveSuggestion(rating);

    // Save the rating to user state (for achievement checking)
    const state = getState();
    const user = state.user || {};
    updateState({ user: { ...user, lastDifficultyRating: rating } });

    // Hide buttons after selection
    difficultyButtons.forEach((b) => (b.disabled = true));
  };

  difficultyButtons.forEach((btn) => {
    btn.addEventListener('click', handleDifficultyClick);
  });

  // Clean up listeners on navigation away
  main._currentViewCleanup = () => {
    difficultyButtons.forEach((btn) => {
      btn.removeEventListener('click', handleDifficultyClick);
    });
  };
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
