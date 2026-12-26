import { describe, it, expect } from 'vitest';
import {
  calculateVolumeMetrics,
  calculateExerciseVolume,
  aggregateVolumeMetrics,
  formatVolume,
} from '../../js/utils/volume-calculator.js';

describe('volume-calculator', () => {
  describe('calculateVolumeMetrics', () => {
    it('should calculate weighted volume correctly', () => {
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

      const metrics = calculateVolumeMetrics(workout, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(900); // (10*50) + (8*50)
      expect(metrics.bodyweightVolume).toBe(0);
      expect(metrics.totalVolume).toBe(900);
      expect(metrics.weightedSets).toBe(2);
      expect(metrics.bodyweightSets).toBe(0);
      expect(metrics.totalSets).toBe(2);
    });

    it('should calculate bodyweight volume correctly', () => {
      const workout = {
        exercises: [
          {
            actualReps: [15, 12, 10],
          },
        ],
      };

      const metrics = calculateVolumeMetrics(workout, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(0);
      expect(metrics.bodyweightVolume).toBe(37); // 15 + 12 + 10
      expect(metrics.totalVolume).toBe(37);
      expect(metrics.weightedSets).toBe(0);
      expect(metrics.bodyweightSets).toBe(3);
      expect(metrics.totalSets).toBe(3);
    });

    it('should handle mixed weighted and bodyweight exercises', () => {
      const workout = {
        exercises: [
          {
            actualRepsWithWeight: [
              { reps: 10, weight: 60 },
              { reps: 8, weight: 60 },
            ],
          },
          {
            actualReps: [20, 15],
          },
        ],
      };

      const metrics = calculateVolumeMetrics(workout, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(1080); // (10*60) + (8*60)
      expect(metrics.bodyweightVolume).toBe(35); // 20 + 15
      expect(metrics.totalVolume).toBe(1115);
      expect(metrics.weightedSets).toBe(2);
      expect(metrics.bodyweightSets).toBe(2);
      expect(metrics.totalSets).toBe(4);
    });

    it('should exclude bodyweight when includeBodyweight is false', () => {
      const workout = {
        exercises: [
          {
            actualRepsWithWeight: [
              { reps: 10, weight: 50 },
            ],
          },
          {
            actualReps: [20, 15],
          },
        ],
      };

      const metrics = calculateVolumeMetrics(workout, {
        separateMetrics: true,
        includeBodyweight: false,
      });

      expect(metrics.weightedVolume).toBe(500);
      expect(metrics.bodyweightVolume).toBe(0);
      expect(metrics.totalVolume).toBe(500);
      expect(metrics.bodyweightSets).toBe(0);
    });

    it('should return single value when separateMetrics is false', () => {
      const workout = {
        exercises: [
          {
            actualRepsWithWeight: [
              { reps: 10, weight: 50 },
            ],
          },
        ],
      };

      const result = calculateVolumeMetrics(workout, { separateMetrics: false });

      expect(result).toBe(500);
    });

    it('should handle empty workout', () => {
      const workout = { exercises: [] };

      const metrics = calculateVolumeMetrics(workout, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(0);
      expect(metrics.bodyweightVolume).toBe(0);
      expect(metrics.totalVolume).toBe(0);
      expect(metrics.totalSets).toBe(0);
    });

    it('should handle workout with no exercises', () => {
      const workout = {};

      const metrics = calculateVolumeMetrics(workout, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(0);
      expect(metrics.bodyweightVolume).toBe(0);
      expect(metrics.totalVolume).toBe(0);
    });
  });

  describe('calculateExerciseVolume', () => {
    it('should calculate weighted exercise volume', () => {
      const exercise = {
        actualRepsWithWeight: [
          { reps: 10, weight: 50 },
          { reps: 8, weight: 50 },
        ],
      };

      const metrics = calculateExerciseVolume(exercise, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(900);
      expect(metrics.bodyweightVolume).toBe(0);
      expect(metrics.totalVolume).toBe(900);
      expect(metrics.isBodyweight).toBe(false);
      expect(metrics.sets).toBe(2);
    });

    it('should calculate bodyweight exercise volume', () => {
      const exercise = {
        actualReps: [15, 12, 10],
      };

      const metrics = calculateExerciseVolume(exercise, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(0);
      expect(metrics.bodyweightVolume).toBe(37);
      expect(metrics.totalVolume).toBe(37);
      expect(metrics.isBodyweight).toBe(true);
      expect(metrics.sets).toBe(3);
    });

    it('should return zero for empty exercise', () => {
      const exercise = {};

      const metrics = calculateExerciseVolume(exercise, { separateMetrics: true });

      expect(metrics.weightedVolume).toBe(0);
      expect(metrics.bodyweightVolume).toBe(0);
      expect(metrics.totalVolume).toBe(0);
      expect(metrics.sets).toBe(0);
    });
  });

  describe('aggregateVolumeMetrics', () => {
    it('should aggregate metrics across multiple workouts', () => {
      const workouts = [
        {
          exercises: [
            { actualRepsWithWeight: [{ reps: 10, weight: 50 }] },
          ],
        },
        {
          exercises: [
            { actualReps: [15, 12] },
          ],
        },
        {
          exercises: [
            { actualRepsWithWeight: [{ reps: 8, weight: 60 }] },
            { actualReps: [20] },
          ],
        },
      ];

      const totals = aggregateVolumeMetrics(workouts);

      expect(totals.weightedVolume).toBe(980); // (10*50) + (8*60)
      expect(totals.bodyweightVolume).toBe(47); // (15+12) + 20
      expect(totals.totalVolume).toBe(1027);
      expect(totals.weightedSets).toBe(2);
      expect(totals.bodyweightSets).toBe(3);
      expect(totals.totalSets).toBe(5);
      expect(totals.workoutCount).toBe(3);
    });

    it('should handle empty workout array', () => {
      const totals = aggregateVolumeMetrics([]);

      expect(totals.weightedVolume).toBe(0);
      expect(totals.bodyweightVolume).toBe(0);
      expect(totals.totalVolume).toBe(0);
      expect(totals.workoutCount).toBe(0);
    });
  });

  describe('formatVolume', () => {
    it('should format weighted volume with kg', () => {
      expect(formatVolume(500, false)).toBe('500 kg');
      expect(formatVolume(1500, false)).toBe('1.5K kg');
      expect(formatVolume(2000, false)).toBe('2K kg');
    });

    it('should format bodyweight volume with reps', () => {
      expect(formatVolume(50, true)).toBe('50 reps');
      expect(formatVolume(100, true)).toBe('100 reps');
    });

    it('should handle zero volume', () => {
      expect(formatVolume(0, false)).toBe('0');
      expect(formatVolume(0, true)).toBe('0');
    });
  });
});