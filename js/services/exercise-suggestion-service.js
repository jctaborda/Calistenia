/**
 * ExerciseSuggestionService - Provides exercise substitution suggestions based on muscle group and difficulty
 */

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
  return String(difficulty || '');
}

/**
 * Rank a normalized level for sorting (unknown levels sort last).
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
   * @param {number} currentDifficulty - Current exercise difficulty level
   * @returns {Array} Array of suggested exercises
   */
  getSuggestedSubstitutions(originalExerciseId, exercises, currentDifficulty) {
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

    // Sort by difficulty match first, then by popularity (you could add a popularity metric)
    const currentLevel = normalizeDifficulty(currentDifficulty);
    matchingExercises.sort((a, b) => {
      const aLevel = normalizeDifficulty(a.difficulty);
      const bLevel = normalizeDifficulty(b.difficulty);
      const aDiffOrder = difficultyRank(aLevel);
      const bDiffOrder = difficultyRank(bLevel);

      // Prioritize same difficulty
      if (aLevel === bLevel) {
        return 0;
      }

      // If current is intermediate, prefer beginner or advanced equally
      if (currentLevel === 'intermediate') {
        const aDistance = Math.abs(aDiffOrder - difficultyRank(currentLevel));
        const bDistance = Math.abs(bDiffOrder - difficultyRank(currentLevel));
        return aDistance - bDistance;
      }

      return aDiffOrder - bDiffOrder;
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
   * @param {string} currentDifficulty - Current difficulty level
   * @returns {string} Reason text
   */
  getSuggestionReason(originalExercise, suggestion, currentDifficulty) {
    const originalDiffIndex = DIFFICULTY_LEVELS.indexOf(
      normalizeDifficulty(originalExercise.difficulty)
    );
    const suggestionDiffIndex = DIFFICULTY_LEVELS.indexOf(
      normalizeDifficulty(suggestion.difficulty)
    );

    let reason = '';

    if (originalDiffIndex === -1 || suggestionDiffIndex === -1) {
      reason = 'Alternative difficulty';
    } else {
      const diffDifference = suggestionDiffIndex - originalDiffIndex;
      if (diffDifference === 0) {
        reason = 'Same difficulty level';
      } else if (diffDifference === 1) {
        reason = 'Slightly easier alternative';
      } else if (diffDifference === -1) {
        reason = 'Slightly harder alternative';
      } else if (diffDifference > 1) {
        reason = 'Much easier alternative';
      } else {
        reason = 'Much harder alternative';
      }
    }

    // Add muscle group info
    const sharedMuscles = (suggestion.muscles || []).filter(
      (m) =>
        (originalExercise.muscles || []).includes(m) ||
        (originalExercise.muscles_secondary || []).includes(m)
    );

    if (sharedMuscles.length > 0) {
      reason += ` - targets ${sharedMuscles.length} same muscle group(s)`;
    }

    return reason;
  }

  /**
   * Filter suggestions by difficulty preference
   * @param {Array} suggestions - Array of suggested exercises
   * @param {string} difficultyPreference - 'easier', 'same', 'harder'
   * @returns {Array} Filtered suggestions
   */
  filterByDifficulty(suggestions, difficultyPreference) {
    return suggestions.filter((ex) => {
      if (difficultyPreference === 'same') {
        return ex.difficulty === 'same'; // This would need to be passed in
      } else if (difficultyPreference === 'easier') {
        return difficultyRank(normalizeDifficulty(ex.difficulty)) <= difficultyRank('intermediate');
      } else if (difficultyPreference === 'harder') {
        return difficultyRank(normalizeDifficulty(ex.difficulty)) >= difficultyRank('intermediate');
      }
      return true;
    });
  }
}

// Export singleton instance
export const exerciseSuggestionService = new ExerciseSuggestionService();
