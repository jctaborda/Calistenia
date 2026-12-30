import { renderHeader } from '../components/header.js';
import { getState, updateState } from '../services/state.js';
import { formatDate } from '../utils/date-formatter.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { getDifficultyColor } from '../utils/helpers.js';
import {
  formatNumber,
  getWorkoutTotalReps,
  calculateTotalPushUps,
  calculateCurrentStreak,
} from '../utils/workout-stats.js';

// Helper function to check if workout is completed
function isWorkoutCompleted(workout) {
  if (!workout) return false;
  // Workout is completed if it has a completion date
  return workout.completedDate || workout.completed === true;
}

// Helper function to get rating label
function getRatingLabel(rating) {
  // Handle string ratings from workout-summary-view (too_easy/just_right/too_hard)
  const stringLabels = {
    too_easy: 'beginner',
    just_right: 'intermediate',
    too_hard: 'advanced',
  };

  // Handle numeric ratings (1/2/3)
  const numericLabels = {
    1: 'Beginner',
    2: 'Intermediate',
    3: 'Advanced',
  };

  let raw;
  if (typeof rating === 'string' && stringLabels[rating]) {
    raw = stringLabels[rating];
  } else {
    raw = numericLabels[rating] || `Level ${rating}`;
  }

  // Use t() for dynamic lookup so it respects the current locale
  return t(`difficulty.${raw.toLowerCase()}`) || raw;
}

/**
 * Renders the home page view with welcome message, quick stats,
 * recent workouts, and featured content
 * @returns {Promise<string>} HTML string for home view
 */
async function renderHomeView() {
  const state = getState();
  const user = state.user || { name: t('home.default_name') };
  const history = state.history || [];
  const achievements = state.user?.achievements || [];

  // Get last 5 completed workouts for recent activity
  const recentWorkouts = history.slice(-5).reverse();

  // Calculate quick stats
  const totalWorkouts = history.length;
  const totalPushUps = calculateTotalPushUps(history);
  const currentStreak = calculateCurrentStreak(history);

  const main = document.getElementById('app');
  main.innerHTML =
    renderHeader() +
    `
    <div class="home-container">
  <!-- Welcome Section -->
  <section class="welcome-section">
  <h1>${t('home.welcome', { name: escapeHtml(user.name) })}! 👋</h1>
  <p class="subtitle">${t('home.subtitle')}</p>
  </section>

  <!-- Quick Stats Cards -->
  <section class="stats-grid">
  <div class="stat-card">
  <div class="stat-icon-wrapper">
    <svg class="stat-icon" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3.5 18.49l6-5.49 4 4h11v-2.5H14l-4-4-4.5 4.01L3.5 18.5z"/>
      <path d="M20 4H4v2h16V4z"/>
    </svg>
  </div>
  <div class="stat-info">
  <span class="stat-number">${totalWorkouts}</span>
  <span class="stat-label">${t('home.stats.total_workouts')}</span>
  </div>
  </div>
  
  <div class="stat-card">
  <div class="stat-icon-wrapper">
    <svg class="stat-icon" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z"/>
    </svg>
  </div>
  <div class="stat-info">
  <span class="stat-number">${currentStreak}</span>
  <span class="stat-label">${t('home.stats.streak')}</span>
  </div>
  </div>
  
  <div class="stat-card">
  <div class="stat-icon-wrapper">
    <svg class="stat-icon" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.57 14.86L22 13.43 20.57 12 17 15.57 8.43 7l3.57-3.43L10.57 2 7 5.57 5.57 4.14 4.14 5.57 5.57 7 2 12.57 3.43 14 7 10.43 15.57 19 12 22.57 13.43 24 14.86 22.57 18.43 19l3.57 3.57L24 21.17 20.57 17.71 17 21.29 15.57 19.86z"/>
    </svg>
  </div>
  <div class="stat-info">
  <span class="stat-number">${formatNumber(totalPushUps)}</span>
  <span class="stat-label">${t('home.stats.pushups')}</span>
  </div>
  </div>
  
  <div class="stat-card">
  <div class="stat-icon-wrapper">
    <svg class="stat-icon" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
    </svg>
  </div>
  <div class="stat-info">
  <span class="stat-number">${achievements.length}</span>
  <span class="stat-label">${t('home.stats.achievements')}</span>
  </div>
  </div>
  </section>

  <!-- t('home.quick_actions.title') -->
  <section class="quick-actions">
  <h2 class="card-title">${t('home.quick_actions.title')}</h2>
  <div class="action-grid">
  <button class="action-card" data-nav="#routines" aria-label="${t('home.quick_actions.start_routine.aria')}">
  <svg class="action-icon" viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
  </svg>
  <span class="action-title">${t('home.quick_actions.start_routine.title')}</span>
  <span class="action-desc">${t('home.quick_actions.start_routine.desc')}</span>
  </button>
  
  <button class="action-card" data-action="create-routine" aria-label="${t('home.quick_actions.create_routine.aria')}">
  <svg class="action-icon" viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
  </svg>
  <span class="action-title">${t('home.quick_actions.create_routine.title')}</span>
  <span class="action-desc">${t('home.quick_actions.create_routine.desc')}</span>
  </button>
  <button class="action-card" data-nav="#skills-tree" aria-label="${t('home.quick_actions.skill_tree.aria')}">
  <svg class="action-icon" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 17.3l6.18-3.73L21 12l-5.5-4.33L17 4l-5 3-5-3-.5 3.67L3 12l2.82 1.57z"/>
  </svg>
  <span class="action-title">${t('home.quick_actions.skill_tree.title')}</span>
  <span class="action-desc">${t('home.quick_actions.skill_tree.desc')}</span>
  </button>
  
  <button class="action-card" data-nav="#exercises" aria-label="${t('home.quick_actions.browse_exercises.aria')}">
  <svg class="action-icon" viewBox="0 0 24 24" fill="currentColor">
    <path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/>
  </svg>
  <span class="action-title">${t('home.quick_actions.browse_exercises.title')}</span>
  <span class="action-desc">${t('home.quick_actions.browse_exercises.desc')}</span>
  </button>
  </div>
  </section>

  <!-- t('home.featured.title') -->
  ${
  state.routines && state.routines.length > 0
    ? `
  <section class="featured-section">
  <h2 class="card-title">${t('home.featured.title')}</h2>
  <div class="programs-grid">
  ${state.routines
    .slice(0, 3)
    .map(
      (routine) => `
  <div class="routine-card">
  <div class="routine-header">
  <h3>${escapeHtml(routine.name)}</h3>
  <span class="difficulty-badge difficulty-${escapeHtml(getDifficultyColor(routine.difficulty))}">${escapeHtml(routine.difficulty || t('exercises.intermediate'))}</span>
  </div>
  <p class="routine-desc">${escapeHtml(routine.description || t('home.featured.routine_default_desc'))}</p>
  <div class="routine-stats">
  <span>📅 ${routine.duration || `${t('routine_details.duration')}: 30 min`}</span>
  <span>💪 ${t('home.featured.exercises_count', { count: routine.exercises?.length || 0 })}</span>
  ${routine.category ? `<span class="routine-meta-item">📁 ${escapeHtml(state.categories?.find((c) => String(c.id) === String(routine.category))?.name || routine.category)}</span>` : ''}
  </div>
  <button class="btn btn-primary" data-start-routine data-routine-index="${state.routines.indexOf(routine)}">${t('home.featured.start')}</button>
  `,
    )
    .join('')}
  </div>
  </section>
  `
    : ''
}

  <!-- t('home.recent.title') -->
  <section class="recent-section">
  <h2 class="card-title">${t('home.recent.title')}</h2>
  ${
  recentWorkouts.length > 0
    ? `
  <div class="workout-history">
  ${recentWorkouts
    .map(
      (workout) => `
  <div class="workout-item">
  <div class="workout-header">
  <span class="workout-title">${escapeHtml(workout.routine?.name || t('summary.custom_workout'))}</span>
  <span class="workout-date">${formatDate(workout.date)}</span>
  </div>
  <div class="workout-details">
  <span class="badge">💪 ${t('home.recent.total_reps', { count: getWorkoutTotalReps(workout) })}</span>
  ${workout.rating ? `<span class="badge rating-${workout.rating}">${getRatingLabel(workout.rating)}</span>` : ''}
  </div>
  </div>
  `,
    )
    .join('')}
  </div>
  `
    : `
  <div class="no-data">
  <p>${t('home.no_workouts')}</p>
  <button class="btn btn-primary" data-nav="#routines">${t('home.no_workouts.cta')}</button>
  </div>
  `
}
  </section>

  <!-- Motivational Quote -->
  <section class="quote-section">
  <blockquote>${t('home.quote')}</blockquote>
  <cite>${t('home.quote_author')}</cite>
  </section>
    </div>
  `;
}

// Export as function for direct imports AND add render property for wrapView compatibility
export { renderHomeView };
export default { render: renderHomeView };
