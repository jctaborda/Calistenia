import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportUserData, getExportMetadata } from '../../js/services/export-import.js';
import { initializeState, updateState, getState } from '../../js/services/state.js';

// Mock database functions
vi.mock('../../js/services/database.js', () => ({
  routinesLoad: vi.fn(() => Promise.resolve([])),
  storeRoutines: vi.fn(() => Promise.resolve({ success: true })),
  modulesLoad: vi.fn(() => Promise.resolve({ modules: [], es: {} })),
  storeModules: vi.fn(() => Promise.resolve({ success: true })),
  exercisesLoad: vi.fn(() => Promise.resolve([])),
}));

// Mock workouts-db separately since json-export.js imports from there directly
vi.mock('../../js/services/database/workouts-db.js', () => ({
  loadWorkouts: vi.fn(() => Promise.resolve([])),
  storeWorkouts: vi.fn(() => Promise.resolve({ success: true, count: 0 })),
}));

describe('Workout Export Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    initializeState();
    vi.clearAllMocks();
  });

  it('should export workouts from IndexedDB', async () => {
    const { loadWorkouts } = await import('../../js/services/database/workouts-db.js');

    // Mock workouts in IndexedDB
    const mockWorkouts = [
      {
        id: 'workout-123-abc',
        date: '2024-01-01T10:00:00Z',
        routine: { name: 'Push Day', exercises: [] },
        exercises: [
          {
            exerciseId: 1,
            exerciseName: 'Push-Up',
            targetSets: 3,
            targetReps: 10,
            actualReps: [10, 10, 8],
            actualRepsWithWeight: [
              { reps: 10, weight: 0 },
              { reps: 10, weight: 0 },
              { reps: 8, weight: 0 },
            ],
          },
        ],
        setHistory: [],
      },
      {
        id: 'workout-456-def',
        date: '2024-01-02T10:00:00Z',
        routine: { name: 'Pull Day', exercises: [] },
        exercises: [],
        setHistory: [],
      },
    ];

    loadWorkouts.mockResolvedValue(mockWorkouts);

    const exported = await exportUserData();
    const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

    expect(exportData.workouts).toHaveLength(2);
    expect(exportData.workouts[0].id).toBe('workout-123-abc');
    expect(exportData.workouts[1].id).toBe('workout-456-def');
  });

  it('should return correct workout count in metadata', async () => {
    const { loadWorkouts } = await import('../../js/services/database/workouts-db.js');

    const mockWorkouts = [
      { id: 'workout-1', date: '2024-01-01', routine: {} },
      { id: 'workout-2', date: '2024-01-02', routine: {} },
      { id: 'workout-3', date: '2024-01-03', routine: {} },
    ];

    loadWorkouts.mockResolvedValue(mockWorkouts);

    const metadata = await getExportMetadata();

    expect(metadata.workoutCount).toBe(3);
    expect(metadata.version).toBe('1.0');
    expect(metadata.exportedAt).toBeDefined();
  });

  it('should handle empty workout list', async () => {
    const { loadWorkouts } = await import('../../js/services/database/workouts-db.js');

    loadWorkouts.mockResolvedValue([]);

    const exported = await exportUserData();
    const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

    expect(exportData.workouts).toHaveLength(0);
    expect(Array.isArray(exportData.workouts)).toBe(true);
  });

  it('should include workout with all required fields', async () => {
    const { loadWorkouts } = await import('../../js/services/database/workouts-db.js');

    const completeWorkout = {
      id: 'workout-complete-123',
      date: '2024-01-15T14:30:00Z',
      routine: {
        id: 1,
        name: 'Full Body Workout',
        exercises: [{ exerciseId: 1, sets: 3, reps: 10 }],
      },
      exercises: [
        {
          exerciseId: 1,
          exerciseName: 'Push-Up',
          targetSets: 3,
          targetReps: 10,
          actualReps: [12, 11, 10],
          actualRepsWithWeight: [
            { reps: 12, weight: 0 },
            { reps: 11, weight: 0 },
            { reps: 10, weight: 0 },
          ],
        },
      ],
      setHistory: [
        { duration: 45, actualRestTime: 60 },
        { duration: 42, actualRestTime: 55 },
        { duration: 40, actualRestTime: 0 },
      ],
    };

    loadWorkouts.mockResolvedValue([completeWorkout]);

    const exported = await exportUserData();
    const exportData = typeof exported === 'string' ? JSON.parse(exported) : exported;

    const workout = exportData.workouts[0];

    expect(workout.id).toBe('workout-complete-123');
    expect(workout.date).toBe('2024-01-15T14:30:00Z');
    expect(workout.routine).toBeDefined();
    expect(workout.exercises).toHaveLength(1);
    expect(workout.setHistory).toHaveLength(3);
  });
});
