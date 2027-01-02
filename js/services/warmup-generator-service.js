/**
 * WarmUpGeneratorService - Generates dynamic warm-ups based on muscles targeted in a routine
 */

export class WarmUpGeneratorService {
  /**
   * Generate a warm-up routine based on muscles targeted in the main routine
   * @param {object} routine - The routine object with exercises array
   * @param {Array} exercises - Array of all available exercises to choose from
   * @param {Array} muscles - Array of muscle group data
   * @returns {Array} Array of warm-up exercises with sets, reps, and rest
   */
  generateWarmUp(routine, exercises, muscles) {
    if (!routine || !routine.exercises || routine.exercises.length === 0) {
      return [];
    }

    // Collect all targeted muscles from the routine
    const targetedMuscleIds = new Set();
    const muscleGroupCounts = {};

    routine.exercises.forEach((ex) => {
      const exercise = exercises.find((e) => String(e.id) === String(ex.exerciseId));
      if (exercise) {
        // Add primary muscles
        (exercise.muscles || []).forEach((muscleId) => {
          targetedMuscleIds.add(muscleId);
          muscleGroupCounts[muscleId] = (muscleGroupCounts[muscleId] || 0) + 1;
        });
        // Add secondary muscles
        (exercise.muscles_secondary || []).forEach((muscleId) => {
          targetedMuscleIds.add(muscleId);
          muscleGroupCounts[muscleId] = (muscleGroupCounts[muscleId] || 0) + 0.5;
        });
      }
    });

    // Sort muscles by frequency (most targeted first)
    const sortedMuscleIds = Object.entries(muscleGroupCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => parseInt(id));

    // Generate warm-up exercises for top 3-4 muscle groups
    const warmUpExercises = [];
    const selectedExerciseIds = new Set(); // H13 FIX: Deduplicate across muscles
    const maxWarmUpExercises = Math.min(sortedMuscleIds.length, 4);

    for (let i = 0; i < maxWarmUpExercises; i++) {
      const muscleId = sortedMuscleIds[i];
      const muscle = muscles ? muscles.find((m) => m.id === muscleId) : null;

      if (muscle) {
        const muscleWarmUp = this.getMuscleSpecificWarmUp(
          muscleId,
          exercises,
          muscles,
          selectedExerciseIds,
        );
        if (muscleWarmUp) {
          // H13 FIX: Skip if exercise already selected
          if (!selectedExerciseIds.has(String(muscleWarmUp.exerciseId))) {
            warmUpExercises.push(muscleWarmUp);
            selectedExerciseIds.add(String(muscleWarmUp.exerciseId));
          }
        }
      }
    }

    // Add general mobility warm-up if no specific exercises found
    if (warmUpExercises.length === 0) {
      return this.getGeneralWarmUp(exercises, muscles);
    }

    return warmUpExercises;
  }

  /**
   * Get warm-up exercises specific to a muscle group
   * @param {number} muscleId - Muscle group ID
   * @param {Array} exercises - All available exercises
   * @param {Array} muscles - Muscle data array
   * @param {Set} selectedExerciseIds - Already selected exercise IDs (for deduplication)
   * @returns {object|null} Warm-up exercise object or null
   */
  getMuscleSpecificWarmUp(muscleId, exercises, muscles, selectedExerciseIds = new Set()) {
    // H13 FIX: Resolve muscle from provided data, not hardcoded map
    const muscle = muscles ? muscles.find((m) => m.id === muscleId) : null;
    if (!muscle) return null;

    // Find beginner-level exercises that target this muscle
    const suitableExercises = exercises.filter((ex) => {
      const targetsMuscle =
        (ex.muscles || []).includes(muscleId) || (ex.muscles_secondary || []).includes(muscleId);
      const isBeginner = (ex.difficulty || []).includes(1);
      // H13 FIX: Exclude already selected exercises
      const notSelected = !selectedExerciseIds.has(String(ex.id));
      return targetsMuscle && isBeginner && notSelected;
    });

    if (suitableExercises.length === 0) {
      return null;
    }

    // Pick a random suitable exercise
    const exercise = suitableExercises[Math.floor(Math.random() * suitableExercises.length)];

    return {
      exerciseId: exercise.id,
      sets: 2,
      reps: '10-12',
      restTime: 30,
      name: exercise.name,
      // H13 FIX: Use localized muscle name from data
      muscleGroup: muscle.name || muscle.name_en || `Muscle ${muscleId}`,
    };
  }

  /**
   * Get general mobility warm-up exercises
   * @param {Array} exercises - All available exercises
   * @param {Array} muscles - Muscle data array
   * @returns {Array} Array of general warm-up exercises
   */
  getGeneralWarmUp(exercises, muscles) {
    // H13 FIX: Resolve muscles from data instead of hardcoded IDs
    // Find chest (id 4) and back/lats (id 12) from muscle data
    const chestMuscle = muscles?.find((m) => m.name_en === 'Chest' || m.id === 4);
    const backMuscle = muscles?.find((m) => m.name_en === 'Lats' || m.id === 12);

    const chestId = chestMuscle?.id;
    const backId = backMuscle?.id;

    const generalWarmUpIds = [
      // Find exercises that are good general warm-ups (beginner level, targeting chest or back)
      ...exercises
        .filter((ex) => {
          const isBeginner = (ex.difficulty || []).includes(1);
          const targetsChest = chestId && (ex.muscles || []).includes(chestId);
          const targetsBack = backId && (ex.muscles || []).includes(backId);
          return isBeginner && (targetsChest || targetsBack);
        })
        .slice(0, 2)
        .map((ex) => ex.id),
    ];

    if (generalWarmUpIds.length === 0) {
      // Fallback: just return an empty array
      return [];
    }

    return generalWarmUpIds.map((exerciseId) => ({
      exerciseId,
      sets: 2,
      reps: '10-12',
      restTime: 30,
    }));
  }

  /**
   * Get muscle data by ID
   * @param {number} muscleId - Muscle ID
   * @param {Array} muscles - Muscle data array
   * @returns {object|null} Muscle data
   */
  getMuscleById(muscleId, muscles = []) {
    // H13 FIX: Resolve from provided muscle data, not hardcoded map
    const muscle = muscles.find((m) => m.id === muscleId);
    if (muscle) {
      return muscle;
    }

    // Fallback: return minimal object if not found
    return {
      id: muscleId,
      name: `Muscle ${muscleId}`,
      name_en: `Muscle ${muscleId}`,
    };
  }

  /**
   * Get suggested warm-up duration in minutes
   * @param {Array} warmUpExercises - Array of warm-up exercises
   * @returns {number} Duration in minutes
   */
  getWarmUpDuration(warmUpExercises) {
    if (!warmUpExercises || warmUpExercises.length === 0) {
      return 5;
    }

    // Estimate: ~1-2 minutes per exercise including rest
    return Math.round(warmUpExercises.length * 1.5);
  }
}

// Export singleton instance
export const warmUpGeneratorService = new WarmUpGeneratorService();
