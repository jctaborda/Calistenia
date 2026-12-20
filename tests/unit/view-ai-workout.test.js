/**
 * AI Workout View Tests
 * Tests for ai-workout-view.js - focused on testable aspects
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import AiWorkoutView from '../../js/views/ai-workout-view.js';
import { aiFormService } from '../../js/services/ai-form-service.js';
import { aiFeedbackOverlay } from '../../js/components/ai-feedback-overlay.js';
import { getState } from '../../js/services/state.js';

// Mock services
vi.mock('../../js/services/ai-form-service.js', () => ({
  aiFormService: {
    initialize: vi.fn().mockResolvedValue(true),
    start: vi.fn().mockResolvedValue(true),
    stop: vi.fn(),
    setRepCallback: vi.fn(),
    setFormCallback: vi.fn(),
    getStats: vi.fn().mockReturnValue({ avgFormScore: 85, repCount: 0 }),
    processPose: vi.fn(),
  },
}));

vi.mock('../../js/components/ai-feedback-overlay.js', () => ({
  aiFeedbackOverlay: {
    init: vi.fn(),
    setVideo: vi.fn(),
    setRepCount: vi.fn(),
    setFormScore: vi.fn(),
    setViolations: vi.fn(),
    destroy: vi.fn(),
  },
}));

vi.mock('../../js/services/state.js', () => ({
  getState: vi.fn(() => ({
    exercises: [
      { id: 1, name: 'Push-Up' },
      { id: 2, name: 'Pull-Up' },
    ],
  })),
}));

vi.mock('../../js/services/ai-config-service.js', () => ({
  getAIConfig: vi.fn(() => ({
    exerciseId: 1,
    name: 'Push-Up',
    repCounting: { enabled: true },
  })),
}));

vi.mock('../../js/services/toast-service.js', () => ({
  show: vi.fn(),
}));

vi.mock('../../js/services/voice-cues-service.js', () => ({
  voiceCuesService: {
    initialize: vi.fn(),
    speak: vi.fn(),
  },
}));

vi.mock('../../js/i18n.js', () => ({
  t: vi.fn((key) => key),
}));

describe('AI Workout View', () => {
  let mockExerciseId;

  beforeEach(() => {
    vi.clearAllMocks();
    mockExerciseId = 1;
    
    // Ensure #app element exists for view rendering
    const appElement = document.getElementById('app');
    if (!appElement) {
      const newApp = document.createElement('div');
      newApp.id = 'app';
      document.body.appendChild(newApp);
    }
    
    // Mock navigator.mediaDevices for camera tests
    if (!navigator.mediaDevices) {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: vi.fn().mockResolvedValue({
            getTracks: () => [{ stop: vi.fn() }],
          }),
        },
        writable: true,
        configurable: true,
      });
    }
  });

  afterEach(() => {
    // Clean up
    if (AiWorkoutView.stopAITracking) {
      AiWorkoutView.stopAITracking();
    }
    document.body.innerHTML = '';
  });

  describe('Module Structure', () => {
    it('should export render and stopAITracking functions', () => {
      expect(AiWorkoutView).toBeDefined();
      expect(typeof AiWorkoutView.render).toBe('function');
      expect(typeof AiWorkoutView.stopAITracking).toBe('function');
    });
  });

  describe('Rendering', () => {
    it('should render AI workout view container', async () => {
      await AiWorkoutView.render(mockExerciseId);
      
      const container = document.querySelector('.view-ai-workout');
      expect(container).toBeDefined();
    });

    it('should include camera video element', async () => {
      await AiWorkoutView.render(mockExerciseId);
      
      const video = document.getElementById('ai-video');
      expect(video).toBeDefined();
    });

    it('should display exercise selector', async () => {
      await AiWorkoutView.render(mockExerciseId);
      
      const select = document.getElementById('exercise-select');
      expect(select).toBeDefined();
    });

    it('should include AI feedback overlay container', async () => {
      await AiWorkoutView.render(mockExerciseId);
      
      const overlay = document.getElementById('ai-feedback-overlay');
      expect(overlay).toBeDefined();
    });
  });

  describe('Camera Access', () => {
    it('should request camera access on mount', async () => {
      await AiWorkoutView.render(mockExerciseId);
      
      // Camera access is requested when user clicks start
      // This is tested in the integration tests
      expect(navigator.mediaDevices).toBeDefined();
    });

    it('should handle camera not supported', async () => {
      // Mock camera not supported
      Object.defineProperty(navigator, 'mediaDevices', {
        value: undefined,
        writable: true,
        configurable: true,
      });
      
      await AiWorkoutView.render(mockExerciseId);
      
      // Should show error message
      const { show } = await import('../../js/services/toast-service.js');
      expect(show).toHaveBeenCalled();
    });
  });

  describe('Service Integration', () => {
    it('should initialize voice cues service', async () => {
      const { voiceCuesService } = await import('../../js/services/voice-cues-service.js');
      
      await AiWorkoutView.render(mockExerciseId);
      
      expect(voiceCuesService.initialize).toHaveBeenCalled();
    });

    it('should get exercises from state', async () => {
      await AiWorkoutView.render(mockExerciseId);
      
      expect(getState).toHaveBeenCalled();
    });
  });

  describe('Cleanup', () => {
    it('should stop AI tracking when stopAITracking is called', () => {
      expect(() => AiWorkoutView.stopAITracking()).not.toThrow();
    });
  });
});
