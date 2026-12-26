import { ACHIEVEMENT_SEVEN_DAYS_MS } from '../constants.js';

import { t } from '../i18n.js';
import { getState } from './state.js';
import { show } from './toast-service.js';
import { voiceCuesService } from './voice-cues-service.js';

// Achievement definitions. Names/descriptions live in i18n.js under
// `achievement.<id>.name` and `achievement.<id>.description`.
const ACHIEVEMENTS = {
  first_workout: { id: 'first_workout', emoji: '🥊' },
  week_consistent: { id: 'week_consistent', emoji: '🔥' },
  five_workouts: { id: 'five_workouts', emoji: '★' },
  ten_workouts: { id: 'ten_workouts', emoji: '💪' },
  pushup_master: { id: 'pushup_master', emoji: '🤸' },
  easy_breezy: { id: 'easy_breezy', emoji: '😌' },
  challenge_accepted: { id: 'challenge_accepted', emoji: '😓' },
  twenty_workouts: { id: 'twenty_workouts', emoji: '🦁' },
  fifty_workouts: { id: 'fifty_workouts', emoji: '👑' },
};

// IDs of push-up exercises in data/data.json (handstand/pike variations
// included). Locale-independent because exercise IDs are stable across
// language files, unlike names/skills.
const PUSH_UP_EXERCISE_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 26, 37]);

/**
 * Attach localized name/description to an achievement definition.
 */
function localizeAchievement(achievement) {
  if (!achievement) return achievement;
  return {
    ...achievement,
    name: t(`achievement.${achievement.id}.name`, achievement.id),
    description: t(`achievement.${achievement.id}.description`, ''),
  };
}

/**
 * Check for new achievements after workout completion
 * Returns { newlyUnlocked: [], newState: { user: {...} } } for proper state management
 *
 * @returns {object} { newlyUnlocked: Array, newState: object }
 */
export function checkAchievements() {
  const state = getState();
  const user = state.user || {};
  const history = state.history || [];
  const unlockedAchievements = user.unlockedAchievements || [];

  const newlyUnlocked = [];
  const newUnlockedIds = [...unlockedAchievements]; // Copy to avoid mutation

  const unlock = (achievement) => {
    newUnlockedIds.push(achievement.id);
    newlyUnlocked.push(localizeAchievement(achievement));
  };

  // Get workout count once for all checks
  const workoutCount = history.length;

  // Check first workout achievement
  // Use >= 1 to handle imported/bulk-merged history (multiple workouts at once)
  if (history.length >= 1 && !unlockedAchievements.includes('first_workout')) {
    unlock(ACHIEVEMENTS.first_workout);
  }

  // Check consistency: 3 workouts in a week (simple check)
  // Must check before five_workouts since it requires workoutCount >= 3
  if (workoutCount >= 3 && !unlockedAchievements.includes('week_consistent')) {
    const hasConsistentWeek = checkWeeklyConsistency(history);
    if (hasConsistentWeek) {
      unlock(ACHIEVEMENTS.week_consistent);
    }
  }

  // Check workout count achievements in ascending order
  if (workoutCount >= 5 && !unlockedAchievements.includes('five_workouts')) {
    unlock(ACHIEVEMENTS.five_workouts);
  }
  if (workoutCount >= 10 && !unlockedAchievements.includes('ten_workouts')) {
    unlock(ACHIEVEMENTS.ten_workouts);
  }
  if (workoutCount >= 20 && !unlockedAchievements.includes('twenty_workouts')) {
    unlock(ACHIEVEMENTS.twenty_workouts);
  }
  if (workoutCount >= 50 && !unlockedAchievements.includes('fifty_workouts')) {
    unlock(ACHIEVEMENTS.fifty_workouts);
  }

  // Check push-up master achievement
  const totalPushups = calculateTotalPushups(history);
  if (totalPushups >= 1000 && !unlockedAchievements.includes('pushup_master')) {
    unlock(ACHIEVEMENTS.pushup_master);
  }

  // Check difficulty feedback achievements
  if (!unlockedAchievements.includes('easy_breezy') && user.lastDifficultyRating === 'too_easy') {
    unlock(ACHIEVEMENTS.easy_breezy);
  }
  if (
    !unlockedAchievements.includes('challenge_accepted') &&
    user.lastDifficultyRating === 'too_hard'
  ) {
    unlock(ACHIEVEMENTS.challenge_accepted);
  }

  // Build new state with updated user
  const newState = {
    user: {
      ...user,
      unlockedAchievements: newUnlockedIds,
    },
  };

  // Show notifications for newly unlocked achievements
  if (newlyUnlocked.length > 0) {
    newlyUnlocked.forEach((ach) => {
      // Toast notification (toast-service stacks multiple toasts)
      show(
        `🏆 ${t('achievement.unlocked', { name: ach.name, description: ach.description })}`,
        'success',
      );

      // Voice cue
      if (voiceCuesService.isEnabled()) {
        voiceCuesService.speak(
          t('voice_cue.achievement_unlocked', {
            name: ach.name,
            description: ach.description,
          }),
        );
      }
    });
  }

  return { newlyUnlocked, newState };
}

/**
 * Check if user has worked out at least 3 times in the last 7 days
 */
function checkWeeklyConsistency(history) {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - ACHIEVEMENT_SEVEN_DAYS_MS);

  let countInWeek = 0;
  for (const workout of history) {
    const workoutDate = new Date(workout.date);
    if (workoutDate >= sevenDaysAgo && workoutDate <= now) {
      countInWeek++;
    }
  }

  return countInWeek >= 3;
}

/**
 * Determine whether an exercise is a push-up variation.
 * Prefers stable exercise IDs; falls back to movement/tags metadata and a
 * multilingual name check for user-created exercises.
 */
function isPushUpExercise(exercise) {
  if (!exercise || typeof exercise !== 'object') return false;

  const rawId = exercise.exerciseId ?? exercise.id;
  const numericId = Number(rawId);
  if (Number.isFinite(numericId) && PUSH_UP_EXERCISE_IDS.has(numericId)) {
    return true;
  }

  const movement = String(exercise.movement || '').toLowerCase();
  if (movement === 'push-up' || movement === 'pushup') return true;

  if (Array.isArray(exercise.tags)) {
    const tags = exercise.tags.map((tag) => String(tag).toLowerCase());
    if (tags.includes('push-up') || tags.includes('pushup') || tags.includes('push_up')) {
      return true;
    }
  }

  const name = String(exercise.exerciseName || exercise.name || '').toLowerCase();
  return /push[\s-]?up|flexi[oó]n|lagartija/.test(name);
}

function toFiniteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

/**
 * Sum push-up reps tracked in workout.setHistory (preferred when entries carry
 * per-set reps + exerciseId). Returns { reps, hasReps }.
 *
 * NOTE: Native active-workout setHistory entries only contain timing data
 * (exerciseIndex/setIndex/completedAt/duration/restTime/actualRestTime),
 * not reps or exerciseId. This branch is only useful for imported data
 * or future enhancements that enrich setHistory with rep counts.
 * The fallback to sumPushupsFromExercises handles native logs correctly.
 */
function sumPushupsFromSetHistory(workout) {
  const setHistory = Array.isArray(workout.setHistory) ? workout.setHistory : [];
  let reps = 0;
  let hasReps = false;

  for (const entry of setHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const setReps = toFiniteNumber(entry.reps);
    if (setReps <= 0) continue;
    if (isPushUpExercise(entry)) {
      reps += setReps;
      hasReps = true;
    }
  }

  return { reps, hasReps };
}

function sumPushupsFromExercises(workout) {
  let total = 0;

  for (const ex of workout.exercises || []) {
    if (!isPushUpExercise(ex)) continue;

    if (Array.isArray(ex.actualRepsWithWeight)) {
      total += ex.actualRepsWithWeight.reduce((sum, set) => sum + toFiniteNumber(set?.reps), 0);
    } else if (Array.isArray(ex.actualReps)) {
      total += ex.actualReps.reduce((sum, reps) => sum + toFiniteNumber(reps), 0);
    }
  }

  return total;
}

/**
 * Calculate total push-ups from workout history.
 * Uses stable exercise IDs + metadata, and counts numeric reps from setHistory
 * when available, otherwise from the logged exercise sets.
 */
function calculateTotalPushups(history) {
  let total = 0;

  for (const workout of history) {
    if (!workout || typeof workout !== 'object') continue;

    const { reps, hasReps } = sumPushupsFromSetHistory(workout);
    if (hasReps) {
      total += reps;
    } else {
      total += sumPushupsFromExercises(workout);
    }
  }

  return total;
}

/**
 * Get all unlocked achievements with their details
 */
export function getUnlockedAchievements() {
  const state = getState();
  const user = state.user || {};
  const unlockedIds = user.unlockedAchievements || [];

  return unlockedIds.map((id) => localizeAchievement(ACHIEVEMENTS[id])).filter(Boolean);
}

/**
 * Get all available achievements and whether they are unlocked
 */
export function getAllAchievementStatus() {
  const state = getState();
  const user = state.user || {};
  const unlockedIds = user.unlockedAchievements || [];

  return Object.values(ACHIEVEMENTS).map((achievement) => ({
    ...localizeAchievement(achievement),
    unlocked: unlockedIds.includes(achievement.id),
  }));
}
