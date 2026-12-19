import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../../js/services/ai-form-service.js', () => ({
  aiFormService: {
    start: vi.fn(),
    stop: vi.fn(),
    setPoseCallback: vi.fn(),
    setRepCallback: vi.fn(),
    setFormCallback: vi.fn(),
    getStats: vi.fn(() => ({ avgFormScore: 0, repCount: 0 })),
  },
}));

vi.mock('../../js/components/ai-feedback-overlay.js', () => ({
  aiFeedbackOverlay: {
    init: vi.fn(),
    setVideo: vi.fn(),
    setPoseData: vi.fn(),
    setFormScore: vi.fn(),
    setViolations: vi.fn(),
    destroy: vi.fn(),
  },
}));

vi.mock('../../js/services/toast-service.js', () => ({
  show: vi.fn(),
}));

vi.mock('../../js/services/voice-cues-service.js', () => ({
  voiceCuesService: {
    speak: vi.fn(),
  },
}));

vi.mock('../../js/i18n.js', () => ({
  t: vi.fn((key) => key),
}));

vi.mock('../../js/services/state.js', () => ({
  getState: vi.fn(() => ({
    exercises: [{ id: 1, name: 'Push-Up', reps: 10 }],
  })),
}));

vi.mock('../../js/services/ai-config-service.js', () => ({
  getAIConfig: vi.fn(),
}));

import AiWorkoutView from '../../js/views/ai-workout-view.js';
import { aiFormService } from '../../js/services/ai-form-service.js';
import { getAIConfig } from '../../js/services/ai-config-service.js';
import { show } from '../../js/services/toast-service.js';

describe('AI Workout View - AI config', () => {
  const aiConfig = {
    exerciseId: 1,
    repCounting: { enabled: true },
    formAnalysis: { rules: [] },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    AiWorkoutView.stopAITracking();
    document.body.innerHTML = '<div id="app"></div>';

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(),
      },
    });
  });

  afterEach(() => {
    AiWorkoutView.stopAITracking();
    document.body.innerHTML = '';
  });

  it('passes the exercise AI config to AIFormService.start()', async () => {
    getAIConfig.mockReturnValue(aiConfig);
    aiFormService.start.mockResolvedValue({ video: {}, canvas: {} });

    await AiWorkoutView.render(1);
    document.getElementById('ai-start-camera-btn').click();

    await vi.waitFor(() => {
      expect(aiFormService.start).toHaveBeenCalledWith(
        expect.objectContaining({
          exerciseId: 1,
          aiConfig,
          mode: 'reps',
        })
      );
    });
  });

  it('shows a message and does not start the camera when no AI config exists', async () => {
    getAIConfig.mockReturnValue(null);

    await AiWorkoutView.render(1);
    document.getElementById('ai-start-camera-btn').click();

    await vi.waitFor(() => {
      expect(show).toHaveBeenCalledWith('ai_config_unavailable', 'error');
    });

    expect(aiFormService.start).not.toHaveBeenCalled();
  });
});
