import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../../js/services/state.js', () => ({
  getState: vi.fn(),
  updateState: vi.fn(),
}));

vi.mock('../../js/components/header.js', () => ({
  renderHeader: vi.fn(() => ''),
}));

vi.mock('../../js/i18n.js', () => ({
  t: vi.fn((key) => key),
}));

vi.mock('../../js/services/workout-timer-service.js', () => ({
  workoutTimerService: {
    startTimerCountingUp: vi.fn(() => ({ stop: vi.fn() })),
    cleanup: vi.fn(),
    renderHiitSection: vi.fn(() => ''),
    displayRestTimer: vi.fn(),
    startHIITTimer: vi.fn(),
  },
}));

vi.mock('../../js/services/workout-modals-service.js', () => ({
  workoutModalsService: {
    showSwapExerciseModal: vi.fn(),
    showAdjustSetsModal: vi.fn(),
    showToast: vi.fn(),
  },
}));

vi.mock('../../js/services/workout-workflow-service.js', () => ({
  workoutWorkflowService: {
    getPhaseInfo: vi.fn(() => ({ phase: 'workout', localIndex: 0 })),
    getExerciseData: vi.fn(() => ({ exerciseId: 1, sets: 3, reps: 10, restTime: 60 })),
    isHIITWorkout: vi.fn(() => false),
    completeSet: vi.fn(),
  },
}));

vi.mock('../../js/services/voice-cues-service.js', () => ({
  voiceCuesService: {
    isEnabled: vi.fn(() => false),
    speak: vi.fn(),
    announceNextExercise: vi.fn(),
    announceHIITWork: vi.fn(),
    announceHIITRest: vi.fn(),
  },
}));

vi.mock('../../js/services/feedback-service.js', () => ({
  feedbackService: {
    playRestComplete: vi.fn(),
  },
}));

vi.mock('../../js/services/toast-service.js', () => ({
  show: vi.fn(),
}));

vi.mock('../../js/services/ai-form-service.js', () => ({
  aiFormService: {
    start: vi.fn(),
    stop: vi.fn(),
    setPoseCallback: vi.fn(),
    setRepCallback: vi.fn(),
    setFormCallback: vi.fn(),
    getStats: vi.fn(() => ({ avgFormScore: 0 })),
  },
}));

vi.mock('../../js/components/ai-feedback-overlay.js', () => ({
  aiFeedbackOverlay: {
    init: vi.fn(),
    setVideo: vi.fn(),
    setPoseData: vi.fn(),
    setViolations: vi.fn(),
    setFormScore: vi.fn(),
    destroy: vi.fn(),
  },
}));

vi.mock('../../js/services/ai-config-service.js', () => ({
  getAIConfig: vi.fn(() => null),
}));

import { getState } from '../../js/services/state.js';
import { workoutModalsService } from '../../js/services/workout-modals-service.js';
import { renderActiveWorkoutView } from '../../js/views/active-workout-view.js';

describe('Active Workout View - Swap Exercise', () => {
  const routine = {
    name: 'Test Routine',
    warmup: [],
    exercises: [{ exerciseId: 1, sets: 3, reps: 10, restTime: 60 }],
    cooldown: [],
  };

  const exercises = [{ id: 1, name: 'Push-Up', difficulty: 'beginner' }];

  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '<div id="app"></div>';

    getState.mockReturnValue({
      activeWorkout: {
        routine,
        currentExerciseIndex: 0,
        currentSetIndex: 0,
        aiMode: false,
      },
      exercises,
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('opens the swap modal when the Swap button is clicked', () => {
    renderActiveWorkoutView();

    const swapBtn = document.querySelector('#swap-btn');
    expect(swapBtn).not.toBeNull();

    expect(() => swapBtn.click()).not.toThrow();

    expect(workoutModalsService.showSwapExerciseModal).toHaveBeenCalledWith(
      0,
      1,
      expect.objectContaining({ routine }),
      routine,
      exercises,
      'beginner',
      expect.objectContaining({ onClose: expect.any(Function) })
    );
  });
});
