// Tests for Workout Stats Utility
import { describe, it, expect } from 'vitest';
import {
  calculateWorkoutStats,
  calculateTotalVolume,
  getMostRecentWorkout,
  formatNumber,
  getTotalReps,
  getTotalRepsFromExercises,
  getWorkoutTotalReps,
  calculateTotalPushUps,
  calculateCurrentStreak,
} from '../../js/utils/workout-stats.js';

describe('Workout Stats Utility', () => {
  describe('calculateWorkoutStats', () => {
    it('should return zeros for empty workout', () => {
      const stats = calculateWorkoutStats({});
      expect(stats.totalDuration).toBe(0);
      expect(stats.totalSets).toBe(0);
      expect(stats.avgRestTime).toBe(0);
      expect(stats.totalWorkTime).toBe(0);
      expect(stats.totalRestTime).toBe(0);
    });

    it('should calculate stats from set history', () => {
      const workout = {
        setHistory: [
          { duration: 30, actualRestTime: 60 },
          { duration: 40, actualRestTime: 50 },
          { duration: 35, actualRestTime: 0 },
        ],
      };

      const stats = calculateWorkoutStats(workout);
      expect(stats.totalSets).toBe(3);
      expect(stats.totalWorkTime).toBe(105);
      expect(stats.totalRestTime).toBe(110);
      expect(stats.totalDuration).toBe(215);
      expect(stats.avgRestTime).toBeCloseTo(36.67, 1);
    });

    it('should handle missing setHistory', () => {
      const stats = calculateWorkoutStats({});
      expect(stats.totalSets).toBe(0);
    });
  });

  describe('calculateTotalVolume', () => {
    it('should return 0 for workout without exercises', () => {
      const volume = calculateTotalVolume({});
      expect(volume).toBe(0);
    });

    it('should calculate volume from exercises with weight', () => {
      const workout = {
        exercises: [
          {
            actualRepsWithWeight: [
              { reps: 10, weight: 50 },
              { reps: 8, weight: 50 },
            ],
          },
        ],
      };

      const volume = calculateTotalVolume(workout);
      expect(volume).toBe(900); // (10 * 50) + (8 * 50)
    });

    it('should handle exercises with actualReps only', () => {
      const workout = {
        exercises: [
          {
            actualReps: [10, 8, 12],
          },
        ],
      };

      const volume = calculateTotalVolume(workout);
      expect(volume).toBe(30); // Bodyweight: 10 + 8 + 12 = 30 reps
    });

    it('should handle mixed set formats', () => {
      const workout = {
        exercises: [
          {
            actualRepsWithWeight: [
              { reps: 10, weight: 50 },
              8, // Simple rep count
            ],
          },
        ],
      };

      const volume = calculateTotalVolume(workout);
      expect(volume).toBe(500); // Only weighted sets count
    });
  });

  describe('getMostRecentWorkout', () => {
    it('should return null for empty history', () => {
      const result = getMostRecentWorkout([]);
      expect(result).toBeNull();
    });

    it('should return null for null history', () => {
      const result = getMostRecentWorkout(null);
      expect(result).toBeNull();
    });

    it('should return last workout from history', () => {
      const history = [
        { id: 1, date: '2024-01-01' },
        { id: 2, date: '2024-01-02' },
        { id: 3, date: '2024-01-03' },
      ];

      const result = getMostRecentWorkout(history);
      expect(result.id).toBe(3);
    });
  });

  describe('formatNumber', () => {
    it('should format 0 as "0"', () => {
      expect(formatNumber(0)).toBe('0');
    });

    it('should format null/undefined as "0"', () => {
      expect(formatNumber(null)).toBe('0');
      expect(formatNumber(undefined)).toBe('0');
    });

    it('should format numbers below 1000 as-is', () => {
      expect(formatNumber(999)).toBe('999');
      expect(formatNumber(100)).toBe('100');
    });

    it('should format numbers >= 1000 with K suffix', () => {
      expect(formatNumber(1000)).toBe('1K');
      expect(formatNumber(1500)).toBe('1.5K');
      expect(formatNumber(2000)).toBe('2K');
      expect(formatNumber(10000)).toBe('10K');
    });
  });

  describe('getTotalReps', () => {
    it('should return 0 for empty progress', () => {
      expect(getTotalReps([])).toBe(0);
      expect(getTotalReps(null)).toBe(0);
    });

    it('should calculate total reps from progress', () => {
      const progress = [
        { reps: 10, sets: 3 },
        { reps: 8, sets: 2 },
      ];

      const total = getTotalReps(progress);
      expect(total).toBe(46); // (10 * 3) + (8 * 2)
    });

    it('should handle missing reps or sets', () => {
      const progress = [
        { reps: 10 }, // Missing sets
        { sets: 3 }, // Missing reps
        { reps: 5, sets: 2 },
      ];

      const total = getTotalReps(progress);
      expect(total).toBe(10); // Only the complete entry counts
    });
  });

  describe('getTotalRepsFromExercises', () => {
    it('should return 0 for empty exercises', () => {
      expect(getTotalRepsFromExercises([])).toBe(0);
      expect(getTotalRepsFromExercises(null)).toBe(0);
    });

    it('should calculate total reps from exercises', () => {
      const exercises = [
        { actualReps: [10, 8, 12] },
        { actualReps: [15, 10] },
      ];

      const total = getTotalRepsFromExercises(exercises);
      expect(total).toBe(55); // 10 + 8 + 12 + 15 + 10
    });

    it('should handle exercises without actualReps', () => {
      const exercises = [
        { actualReps: [10, 8] },
        {}, // No actualReps
        { actualReps: [12] },
      ];

      const total = getTotalRepsFromExercises(exercises);
      expect(total).toBe(30); // 10 + 8 + 12
    });
  });

  describe('getWorkoutTotalReps', () => {
    it('should return 0 for workout without progress or exercises', () => {
      expect(getWorkoutTotalReps({})).toBe(0);
    });

    it('should prefer progress array over exercises', () => {
      const workout = {
        progress: [{ reps: 10, sets: 3 }],
        exercises: [{ actualReps: [5, 5, 5] }],
      };

      const total = getWorkoutTotalReps(workout);
      expect(total).toBe(30); // From progress: 10 * 3
    });

    it('should fallback to exercises if progress is empty', () => {
      const workout = {
        progress: [],
        exercises: [{ actualReps: [10, 8, 12] }],
      };

      const total = getWorkoutTotalReps(workout);
      expect(total).toBe(30); // From exercises: 10 + 8 + 12
    });

    it('should handle both progress and exercises', () => {
      const workout = {
        progress: [{ reps: 10, sets: 2 }],
        exercises: [{ actualReps: [5, 5] }],
      };

      const total = getWorkoutTotalReps(workout);
      expect(total).toBe(20); // From progress: 10 * 2
    });
  });

  describe('calculateTotalPushUps', () => {
    it('should return 0 for empty history', () => {
      expect(calculateTotalPushUps([])).toBe(0);
      expect(calculateTotalPushUps(null)).toBe(0);
    });

    it('should identify push-ups by name', () => {
      const history = [
        {
          progress: [
            { exercise: { name: 'Push-up' }, reps: 10, sets: 3 },
            { exercise: { name: 'Pull-up' }, reps: 5, sets: 2 },
          ],
        },
      ];

      const total = calculateTotalPushUps(history);
      expect(total).toBe(30); // Only push-ups: 10 * 3
    });

    it('should identify push-ups by skill category', () => {
      const history = [
        {
          progress: [
            { exercise: { skill: 'push-up' }, reps: 10, sets: 2 },
            { exercise: { skill: 'pull-up' }, reps: 5, sets: 2 },
          ],
        },
      ];

      const total = calculateTotalPushUps(history);
      expect(total).toBe(20); // Only push-ups: 10 * 2
    });

    it('should identify push-ups by exercise ID range', () => {
      const history = [
        {
          progress: [
            { exercise: { id: '5' }, reps: 10, sets: 2 }, // In range 1-13
            { exercise: { id: '20' }, reps: 5, sets: 2 }, // Out of range
          ],
        },
      ];

      const total = calculateTotalPushUps(history);
      expect(total).toBe(20); // Only ID in range: 10 * 2
    });
  });

  describe('calculateCurrentStreak', () => {
    it('should return 0 for empty history', () => {
      expect(calculateCurrentStreak([])).toBe(0);
      expect(calculateCurrentStreak(null)).toBe(0);
    });

    it('should return 0 if no recent activity', () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 10);

      const history = [{ date: oldDate.toISOString() }];

      const streak = calculateCurrentStreak(history);
      expect(streak).toBe(0);
    });

    it('should calculate streak for consecutive days', () => {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const twoDaysAgo = new Date(today);
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

      const history = [
        { date: twoDaysAgo.toISOString() },
        { date: yesterday.toISOString() },
        { date: today.toISOString() },
      ];

      const streak = calculateCurrentStreak(history);
      expect(streak).toBe(3);
    });

    it('should break streak on gap', () => {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const threeDaysAgo = new Date(today);
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

      const history = [
        { date: threeDaysAgo.toISOString() },
        { date: yesterday.toISOString() },
        { date: today.toISOString() },
      ];

      const streak = calculateCurrentStreak(history);
      expect(streak).toBe(2); // Only yesterday and today
    });

    it('should handle same day multiple workouts', () => {
      const today = new Date();

      const history = [
        { date: today.toISOString() },
        { date: today.toISOString() },
        { date: today.toISOString() },
      ];

      const streak = calculateCurrentStreak(history);
      expect(streak).toBe(1); // Still just 1 day
    });
  });
});