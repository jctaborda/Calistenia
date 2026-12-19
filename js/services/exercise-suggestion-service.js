/**
 * ExerciseSuggestionService - Provides exercise substitution suggestions based on muscle group and difficulty
 */

import { t } from '../i18n.js';

const DIFFICULTY_LEVELS = ['beginner', 'intermediate', 'advanced'];
const DIFFICULTY_BY_ID = { 1: 'beginner', 2: 'intermediate', 3: 'advanced' };
const UNKNOWN_RANK = 999;

/**
 * Normalize a difficulty value into a level name ('beginner' | 'intermediate' | 'advanced').
 * Accepts the data.json shape (array of ids, e.g. [2]) as well as plain strings.
 * @param {string|number|Array} difficulty - Raw difficulty value
 * @returns {string} Normalized level name or empty string if unknown
 */
function normalizeDifficulty(difficulty) {
  if (Array.isArray(difficulty)) {
    return DIFFICULTY_BY_ID[Number(difficulty[0])] || '';
  }
  if (typeof difficulty === 'number') {
    return DIFFICULTY_BY_ID[difficulty] || '';
  }
  const value = String(difficulty || '')
    .trim()
    .toLowerCase();
  if (/^\d+$/.test(value)) {
    return DIFFICULTY_BY_ID[Number(value)] || '';
  }
  return value;
}

/**
 * Rank a normalized level for sorting (lower rank = easier, unknown levels sort last).
 * @param {string} level - Normalized level name
 * @returns {number} Sort rank
 */
function difficultyRank(level) {
  const index = DIFFICULTY_LEVELS.indexOf(level);
  return index === -1 ? UNKNOWN_RANK : index;
}

export class ExerciseSuggestionService {
  /**
   * Get suggested exercises to replace a given exercise
   * @param {number} originalExerciseId - ID of the exercise being replaced
   * @param {Array} exercises - All available exercises
   * @param {number|string|Array} currentDifficulty - Current exercise difficulty level
   * @returns {Array} Array of suggested exercises
   */
  getSuggestedSubstitutions(originalExerciseId, exercises, currentDifficulty) {
    if (!Array.isArray(exercises)) return [];

    const originalExercise = exercises.find((e) => String(e.id) === String(originalExerciseId));

    if (!originalExercise) {
      return [];
    }

    // Get muscle groups targeted by original exercise
    const targetMuscleIds = new Set([
      ...(originalExercise.muscles || []),
      ...(originalExercise.muscles_secondary || []),
    ]);

    // Find exercises that target the same muscle groups
    const matchingExercises = exercises.filter((ex) => {
      // Skip the original exercise
      if (String(ex.id) === String(originalExerciseId)) return false;

      // Check if exercise targets any of the same muscle groups
      const targetsSameMuscles =
        (ex.muscles || []).some((muscleId) => targetMuscleIds.has(muscleId)) ||
        (ex.muscles_secondary || []).some((muscleId) => targetMuscleIds.has(muscleId));

      return targetsSameMuscles;
    });

    // Sort by difficulty closeness to the current/original difficulty first.
    // Lower rank = easier; known difficulties always sort before unknown ones.
    const originalLevel = normalizeDifficulty(originalExercise.difficulty);
    const baseLevel = normalizeDifficulty(currentDifficulty) || originalLevel;
    const baseRank = difficultyRank(baseLevel);

    matchingExercises.sort((a, b) => {
      const aLevel = normalizeDifficulty(a.difficulty);
      const bLevel = normalizeDifficulty(b.difficulty);
      const aRank = difficultyRank(aLevel);
      const bRank = difficultyRank(bLevel);
      const aKnown = aRank !== UNKNOWN_RANK;
      const bKnown = bRank !== UNKNOWN_RANK;

      if (aKnown !== bKnown) return aKnown ? -1 : 1;

      if (baseRank !== UNKNOWN_RANK && aKnown && bKnown) {
        const aDistance = Math.abs(aRank - baseRank);
        const bDistance = Math.abs(bRank - baseRank);
        if (aDistance !== bDistance) return aDistance - bDistance;
      }

      if (aRank !== bRank) return aRank - bRank;
      return 0;
    });

    // Return top 5 suggestions
    return matchingExercises.slice(0, 5).map((ex) => ({
      ...ex,
      suggestionReason: this.getSuggestionReason(originalExercise, ex, currentDifficulty),
    }));
  }

  /**
   * Get the reason why an exercise is suggested
   * @param {object} originalExercise - Original exercise
   * @param {object} suggestion - Suggested exercise
   * @param {string} currentDifficulty - Current difficulty level (fallback)
   * @returns {string} Reason text
   */
  getSuggestionReason(originalExercise, suggestion, currentDifficulty) {
    const originalLevel =
      normalizeDifficulty(originalExercise?.difficulty) || normalizeDifficulty(currentDifficulty);
    const suggestionLevel = normalizeDifficulty(suggestion?.difficulty);
    const originalDiffIndex = DIFFICULTY_LEVELS.indexOf(originalLevel);
    const suggestionDiffIndex = DIFFICULTY_LEVELS.indexOf(suggestionLevel);

    let reason;

    if (originalDiffIndex === -1 || suggestionDiffIndex === -1) {
      reason = t('suggestion.reason.alternative_difficulty');
    } else {
      // Lower rank = easier. Compare suggestion against the original exercise.
      const diffDifference = suggestionDiffIndex - originalDiffIndex;
      if (diffDifference === 0) {
        reason = t('suggestion.reason.same_difficulty');
      } else if (diffDifference === -1) {
        reason = t('suggestion.reason.slightly_easier');
      } else if (diffDifference === 1) {
        reason = t('suggestion.reason.slightly_harder');
      } else if (diffDifference < 0) {
        reason = t('suggestion.reason.much_easier');
      } else {
        reason = t('suggestion.reason.much_harder');
      }
    }

    // Add muscle group info (primary + secondary on both sides)
    const originalMuscles = new Set([
      ...(originalExercise?.muscles || []),
      ...(originalExercise?.muscles_secondary || []),
    ]);
    const suggestionMuscles = new Set([
      ...(suggestion?.muscles || []),
      ...(suggestion?.muscles_secondary || []),
    ]);
    const sharedCount = [...suggestionMuscles].filter((m) => originalMuscles.has(m)).length;

    if (sharedCount > 0) {
      reason += ` - ${t('suggestion.reason.muscles', { count: sharedCount })}`;
    }

    return reason;
  }

  /**
   * Filter suggestions by difficulty preference
   * @param {Array} suggestions - Array of suggested exercises
   * @param {string} difficultyPreference - 'easier', 'same', 'harder'
   * @param {string|number|Array} [referenceDifficulty] - Baseline difficulty to compare against
   * @returns {Array} Filtered suggestions
   */
  filterByDifficulty(suggestions, difficultyPreference, referenceDifficulty) {
    if (!Array.isArray(suggestions)) return [];

    const preference = String(difficultyPreference || '')
      .trim()
      .toLowerCase();
    if (!['same', 'easier', 'harder'].includes(preference)) {
      return suggestions.slice();
    }

    const referenceRank = difficultyRank(normalizeDifficulty(referenceDifficulty));

    return suggestions.filter((ex) => {
      const rank = difficultyRank(normalizeDifficulty(ex?.difficulty));
      if (rank === UNKNOWN_RANK) return false;

      if (referenceRank === UNKNOWN_RANK) {
        // Backwards-compatible fallback when no baseline is supplied: use the
        // intermediate midpoint so two-argument callers still get useful lists.
        if (preference === 'same') return false;
        if (preference === 'easier') return rank <= difficultyRank('intermediate');
        return rank >= difficultyRank('intermediate');
      }

      if (preference === 'same') return rank === referenceRank;
      if (preference === 'easier') return rank < referenceRank;
      return rank > referenceRank;
    });
  }
}

// Export singleton instance
export const exerciseSuggestionService = new ExerciseSuggestionService();
