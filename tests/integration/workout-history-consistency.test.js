import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportUserData, importUserData, clearUserData } from '../../js/services/export-import.js';
import { initializeState, getState, updateState } from '../../js/services/state.js';

// Mock the database functions
let mockLoadWorkoutsResult = [];
let mockStoreWorkoutsCalls = [];
let mockDeleteWorkoutCalls = [];

vi.mock('../../js/services/database.js', () => ({
  loadWorkouts: vi.fn(() => Promise.resolve(mockLoadWorkoutsResult)),
  storeWorkout: vi.fn(() => Promise.resolve({ success: true })),
  storeWorkouts: vi.fn((workouts) => {
    mockStoreWorkoutsCalls.push(workouts);
    return Promise.resolve({ success: true, count: workouts.length });
  }),
  deleteWorkout: vi.fn((id) => {
    mockDeleteWorkoutCalls.push(id);
    return Promise.resolve({ success: true });
  }),
  clearDatabase: vi.fn(() => Promise.resolve({ success: true })),
  routinesLoad: vi.fn(() => Promise.resolve([])),
  storeRoutines: vi.fn(() => Promise.resolve({ success: true })),
  modulesLoad: vi.fn(() => Promise.resolve({ modules: [], es: {} })),
  storeModules: vi.fn(() => Promise.resolve({ success: true })),
  getDatabaseSize: vi.fn(() => Promise.resolve({ stores: { workouts: { size: 0 } } })),
  openDatabase: vi.fn(() =>
    Promise.resolve({
      objectStoreNames: {
        contains: vi.fn(() => true),
      },
      transaction: vi.fn(() => ({
        objectStore: vi.fn(() => ({
          clear: vi.fn(() => Promise.resolve()),
        })),
      })),
    })
  ),
  storeExercises: vi.fn(),
  exercisesLoad: vi.fn(() => Promise.resolve([])),
  deleteModule: vi.fn(),
  getModuleById: vi.fn(),
  storeCategories: vi.fn(),
  categoriesLoad: vi.fn(),
  storeEquipment: vi.fn(),
  equipmentLoad: vi.fn(),
  storeMuscles: vi.fn(),
  musclesLoad: vi.fn(),
  storeDifficulties: vi.fn(),
  difficultiesLoad: vi.fn(),
  storeDataVersion: vi.fn(),
  loadDataVersion: vi.fn(),
  saveDeletedItem: vi.fn(),
  getDeletedItemsByType: vi.fn(),
  getExerciseById: vi.fn(),
  DB_VERSION: 8,
  STORES: {
    EXERCISES: 'exercises',
    WORKOUTS: 'workouts',
    MODULES: 'modules',
    ROUTINES: 'routines',
    CATEGORIES: 'categories',
    EQUIPMENT: 'equipment',
    MUSCLES: 'muscles',
    DIFFICULTIES: 'difficulties',
    STATE: 'state',
    DELETED_ITEMS: 'deleted_items',
    DATA_VERSION: 'data_version',
    SHARED_COMMENTS: 'shared_comments',
    SHARED_WORKOUTS: 'shared_workouts',
  },
}));

vi.mock('../../js/services/modules-service.js', () => ({
  saveModules: vi.fn(() => Promise.resolve({ success: true })),
}));

vi.mock('../../js/services/routine-scheduling-service.js', () => ({
  routineSchedulingService: {
    stopReminderCheck: vi.fn(),
    scheduledWorkouts: [],
    saveScheduledWorkouts: vi.fn(),
  },
}));

describe('C-02: Workout History Consistency (Complete → Reload → Export → Clear → Import)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLoadWorkoutsResult = [];
    mockStoreWorkoutsCalls = [];
    mockDeleteWorkoutCalls = [];

    // Reset state
    initializeState();
  });

  it('should maintain consistency through complete workout lifecycle', async () => {
    // Step 1: Complete a workout (simulates workout-completion-view.js behavior)
    const workoutLog = {
      id: 'workout-1',
      routine: { name: 'Test Routine', exercises: [] },
      date: new Date().toISOString(),
      exercises: [],
      setHistory: [],
    };

    // Write to both state.history and IDB (as completion view does)
    updateState({ history: [workoutLog] });

    const { storeWorkout } = await import('../../js/services/database.js');
    await storeWorkout(workoutLog);

    // Verify state.history has the workout
    let state = getState();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].id).toBe('workout-1');

    // Step 2: Simulate reload (boot-time sync from IDB)
    // In real app, initializeState() would sync from IDB
    // For this test, we verify the sync logic works
    mockLoadWorkoutsResult = [workoutLog];
    await initializeState();

    state = getState();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].id).toBe('workout-1');

    // Step 3: Export data
    const exportJson = await exportUserData();
    const exported = JSON.parse(exportJson);

    expect(exported.workouts).toHaveLength(1);
    expect(exported.workouts[0].id).toBe('workout-1');

    // Step 4: Clear all user data
    const clearResult = await clearUserData();
    expect(clearResult.success).toBe(true);
    expect(clearResult.deleted.workouts).toBe(1);

    // Verify IDB workouts were deleted
    expect(mockDeleteWorkoutCalls).toContain('workout-1');

    // Verify state.history is cleared
    state = getState();
    expect(state.history).toHaveLength(0);

    // Reset mock to simulate empty IDB after clear
    mockLoadWorkoutsResult = [];

    // Step 5: Import the exported data back
    const importResult = await importUserData(exported);
    expect(importResult.success).toBe(true);
    expect(importResult.stats.workouts.imported).toBe(1);

    // Verify workouts were stored in IDB
    // Note: With IDB-only migration, there may be an additional call from initializeState()
    // that migrates localStorage data to IDB. We need to find the import call.
    const importCall = mockStoreWorkoutsCalls.find((call) =>
      call.some((w) => w.id === 'workout-1')
    );
    expect(importCall).toBeDefined();
    expect(importCall).toHaveLength(1);
    expect(importCall[0].id).toBe('workout-1');

    // Verify state.history was updated
    state = getState();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].id).toBe('workout-1');
  });

  it('should handle duplicate workouts during import', async () => {
    const workout1 = {
      id: 'workout-1',
      routine: { name: 'Test Routine' },
      date: new Date().toISOString(),
      exercises: [],
      setHistory: [],
    };

    const workout2 = {
      id: 'workout-2',
      routine: { name: 'Test Routine 2' },
      date: new Date().toISOString(),
      exercises: [],
      setHistory: [],
    };

    // Set up existing workouts in IDB
    mockLoadWorkoutsResult = [workout1];

    // Try to import both workouts (one is duplicate)
    const importData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      workouts: [workout1, workout2],
      routines: [],
      skillModules: [],
    };

    const result = await importUserData(importData);

    expect(result.success).toBe(true);
    expect(result.stats.workouts.imported).toBe(1); // Only workout2
    expect(result.stats.workouts.skipped).toBe(1); // workout1 skipped

    // Verify only the new workout was stored
    expect(mockStoreWorkoutsCalls).toHaveLength(1);
    expect(mockStoreWorkoutsCalls[0]).toHaveLength(1);
    expect(mockStoreWorkoutsCalls[0][0].id).toBe('workout-2');
  });

  it('should clear all user stores during clearUserData', async () => {
    const workout = {
      id: 'workout-1',
      routine: { name: 'Test Routine' },
      date: new Date().toISOString(),
      exercises: [],
      setHistory: [],
    };

    mockLoadWorkoutsResult = [workout];
    updateState({ history: [workout] });

    const result = await clearUserData();

    expect(result.success).toBe(true);
    expect(result.deleted.workouts).toBe(1);

    // Verify workout was deleted from IDB
    expect(mockDeleteWorkoutCalls).toContain('workout-1');

    // Verify state was reset
    const state = getState();
    expect(state.history).toHaveLength(0);
    expect(state.activeWorkout).toBeNull();

    // Verify routine scheduling was cleared
    const { routineSchedulingService } =
      await import('../../js/services/routine-scheduling-service.js');
    expect(routineSchedulingService.stopReminderCheck).toHaveBeenCalled();
  });

  it('should preserve workout IDs through export/import cycle', async () => {
    const workouts = [
      {
        id: 'workout-1',
        routine: { name: 'Routine 1' },
        date: '2024-01-01T00:00:00.000Z',
        exercises: [],
        setHistory: [],
      },
      {
        id: 'workout-2',
        routine: { name: 'Routine 2' },
        date: '2024-01-02T00:00:00.000Z',
        exercises: [],
        setHistory: [],
      },
    ];

    mockLoadWorkoutsResult = workouts;
    updateState({ history: workouts });

    // Export
    const exportJson = await exportUserData();
    const exported = JSON.parse(exportJson);

    expect(exported.workouts).toHaveLength(2);
    expect(exported.workouts.map((w) => w.id)).toEqual(['workout-1', 'workout-2']);

    // Clear
    await clearUserData();

    // Reset mock to simulate empty IDB after clear
    mockLoadWorkoutsResult = [];

    // Import
    const importResult = await importUserData(exported);
    expect(importResult.success).toBe(true);
    expect(importResult.stats.workouts.imported).toBe(2);

    // Verify both workouts were stored with correct IDs
    expect(mockStoreWorkoutsCalls).toHaveLength(1);
    const storedWorkouts = mockStoreWorkoutsCalls[0];
    expect(storedWorkouts).toHaveLength(2);
    expect(storedWorkouts.map((w) => w.id)).toEqual(['workout-1', 'workout-2']);

    // Verify state.history has both workouts
    const state = getState();
    expect(state.history).toHaveLength(2);
    expect(state.history.map((w) => w.id)).toEqual(['workout-1', 'workout-2']);
  });

  it('should handle import with existing workouts in state.history', async () => {
    const existingWorkout = {
      id: 'workout-1',
      routine: { name: 'Existing Routine' },
      date: '2024-01-01T00:00:00.000Z',
      exercises: [],
      setHistory: [],
    };

    const newWorkout = {
      id: 'workout-2',
      routine: { name: 'New Routine' },
      date: '2024-01-02T00:00:00.000Z',
      exercises: [],
      setHistory: [],
    };

    // Set up existing state
    updateState({ history: [existingWorkout] });
    mockLoadWorkoutsResult = [existingWorkout];

    // Import data with both existing and new workout
    const importData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      workouts: [existingWorkout, newWorkout],
      routines: [],
      skillModules: [],
    };

    const result = await importUserData(importData);

    expect(result.success).toBe(true);
    expect(result.stats.workouts.imported).toBe(1); // Only new workout
    expect(result.stats.workouts.skipped).toBe(1); // Existing skipped

    // Verify only new workout was stored in IDB
    expect(mockStoreWorkoutsCalls).toHaveLength(1);
    expect(mockStoreWorkoutsCalls[0]).toHaveLength(1);
    expect(mockStoreWorkoutsCalls[0][0].id).toBe('workout-2');

    // Verify state.history has both workouts
    const state = getState();
    expect(state.history).toHaveLength(2);
    expect(state.history.map((w) => w.id).sort()).toEqual(['workout-1', 'workout-2']);
  });
});
