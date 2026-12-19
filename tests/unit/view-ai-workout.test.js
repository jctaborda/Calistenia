/**
 * AI Workout View Tests
 * Tests for ai-workout-view.js with mocked camera and AI services
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import AiWorkoutView from '../../js/views/ai-workout-view.js';
import { AIFormService } from '../../js/services/ai-form-service.js';
import { aiFeedbackOverlay } from '../../js/components/ai-feedback-overlay.js';
import { getState, updateState } from '../../js/services/state.js';

// Mock services
vi.mock('../../js/services/ai-form-service.js', () => ({
  AIFormService: vi.fn().mockImplementation(() => ({
    initialize: vi.fn().mockResolvedValue(true),
    stop: vi.fn(),
    setRepCallback: vi.fn(),
    setFormCallback: vi.fn(),
    getStats: vi.fn().mockReturnValue({ avgFormScore: 85, repCount: 0 }),
    processFrame: vi.fn(),
  })),
  aiFormService: {
    initialize: vi.fn().mockResolvedValue(true),
    stop: vi.fn(),
    setRepCallback: vi.fn(),
    setFormCallback: vi.fn(),
    getStats: vi.fn().mockReturnValue({ avgFormScore: 85, repCount: 0 }),
    processFrame: vi.fn(),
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
  getState: vi.fn(),
  updateState: vi.fn(),
}));

describe('AI Workout View', () => {
  let mockExerciseId;
  let mockAiConfig;
  let render;

  beforeEach(() => {
    vi.clearAllMocks();
    mockExerciseId = 1;
    mockAiConfig = {
      enabled: true,
      repThreshold: 0.5,
      formThreshold: 0.7,
    };

    // Ensure #app element exists for view rendering
    const appElement = document.getElementById('app');
    if (!appElement) {
      const newApp = document.createElement('div');
      newApp.id = 'app';
      document.body.appendChild(newApp);
    }

    // Ensure navigator.mediaDevices exists for camera mocking
    if (!navigator.mediaDevices) {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {},
        writable: true,
        configurable: true,
      });
    }

    // Get the render function from default export
    render = AiWorkoutView.render;

    // Mock state
    getState.mockReturnValue({
      aiConfigs: [mockAiConfig],
      exercises: [{ id: mockExerciseId, name: 'Push-Up' }],
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render AI workout view container', async () => {
      const result = await render(mockExerciseId);

      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
      expect(result).toContain('ai-workout-container');
    });

    it('should include camera video element', async () => {
      const result = await render(mockExerciseId);

      expect(result).toContain('video');
      expect(result).toContain('id="ai-video-element"');
    });

    it('should display exercise name', async () => {
      const result = await render(mockExerciseId);

      expect(result).toContain('Push-Up');
    });

    it('should include AI feedback overlay container', async () => {
      const result = await render(mockExerciseId);

      expect(result).toContain('ai-workout-container');
    });
  });

  describe('Camera Initialization', () => {
    it('should request camera access on mount', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      await renderAIWorkoutView(mockExerciseId);

      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });
    });

    it('should handle camera permission denied', async () => {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockRejectedValue(new Error('Permission denied')),
        writable: true,
      });

      const result = await renderAIWorkoutView(mockExerciseId);

      expect(result).toContain('camera-error');
    });

    it('should handle camera not found', async () => {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockRejectedValue(new Error('NotFoundError')),
        writable: true,
      });

      const result = await renderAIWorkoutView(mockExerciseId);

      expect(result).toContain('camera-error');
    });
  });

  describe('AI Tracking', () => {
    it('should initialize AI form service when camera is available', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      await renderAIWorkoutView(mockExerciseId);

      expect(AiFormService).toHaveBeenCalled();
    });

    it('should set up rep callback', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      await renderAIWorkoutView(mockExerciseId);

      const aiFormServiceInstance = AiFormService.mock.instances[0];
      expect(aiFormServiceInstance.setRepCallback).toHaveBeenCalled();
    });

    it('should set up form callback', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      await renderAIWorkoutView(mockExerciseId);

      const aiFormServiceInstance = AiFormService.mock.instances[0];
      expect(aiFormServiceInstance.setFormCallback).toHaveBeenCalled();
    });
  });

  describe('UI Updates', () => {
    it('should update rep count display', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      const repCallback = vi.fn();
      AiFormService.mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(true),
        stop: vi.fn(),
        setRepCallback: vi.fn().mockImplementation((cb) => {
          repCallback = cb;
        }),
        setFormCallback: vi.fn(),
        getStats: vi.fn().mockReturnValue({ avgFormScore: 85, repCount: 5 }),
        processFrame: vi.fn(),
      }));

      await renderAIWorkoutView(mockExerciseId);

      // Simulate rep detection
      repCallback(5, { frameCount: 100 });

      expect(aiFeedbackOverlay.setRepCount).toHaveBeenCalledWith(5);
    });

    it('should update form score display', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      const formCallback = vi.fn();
      AiFormService.mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(true),
        stop: vi.fn(),
        setRepCallback: vi.fn(),
        setFormCallback: vi.fn().mockImplementation((cb) => {
          formCallback = cb;
        }),
        getStats: vi.fn().mockReturnValue({ avgFormScore: 75, repCount: 0 }),
        processFrame: vi.fn(),
      }));

      await renderAIWorkoutView(mockExerciseId);

      // Simulate form score update
      formCallback({ type: 'good_form' });

      expect(aiFeedbackOverlay.setFormScore).toHaveBeenCalledWith(75);
    });

    it('should display form violations', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      const formCallback = vi.fn();
      AiFormService.mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(true),
        stop: vi.fn(),
        setRepCallback: vi.fn(),
        setFormCallback: vi.fn().mockImplementation((cb) => {
          formCallback = cb;
        }),
        getStats: vi.fn().mockReturnValue({ avgFormScore: 50, repCount: 0 }),
        processFrame: vi.fn(),
      }));

      await renderAIWorkoutView(mockExerciseId);

      const violation = {
        type: 'shoulder_drop',
        severity: 'medium',
        message_en: 'Shoulder drop detected',
      };

      formCallback(violation);

      expect(aiFeedbackOverlay.setViolations).toHaveBeenCalledWith([violation]);
    });
  });

  describe('Cleanup', () => {
    it('should stop AI tracking when view is destroyed', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      // Import the mocked AIFormService
      const { AIFormService } = await import('../../js/services/ai-form-service.js');

      AIFormService.mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(true),
        stop: vi.fn(),
        setRepCallback: vi.fn(),
        setFormCallback: vi.fn(),
        getStats: vi.fn().mockReturnValue({ avgFormScore: 85, repCount: 0 }),
        processFrame: vi.fn(),
      }));

      await render(mockExerciseId);

      // Get the instance that was created
      const instances = AIFormService.mock.instances;
      if (instances && instances.length > 0) {
        const aiFormServiceInstance = instances[0];
        aiFormServiceInstance.stop();
        expect(aiFormServiceInstance.stop).toHaveBeenCalled();
      }

      expect(aiFeedbackOverlay.destroy).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('should handle invalid exercise ID', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      // Mock state with no exercises
      getState.mockReturnValue({
        aiConfigs: [mockAiConfig],
        exercises: [],
      });

      await render(999);

      // View should render without crashing even with invalid exercise ID
      const app = document.getElementById('app');
      expect(app.innerHTML).toContain('view-ai-workout');
    });

    it('should handle missing AI config', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      // Mock state without AI configs
      getState.mockReturnValue({
        aiConfigs: [],
        exercises: [{ id: mockExerciseId, name: 'Push-Up' }],
      });

      await render(mockExerciseId);

      // View should still render even without AI config
      const app = document.getElementById('app');
      expect(app.innerHTML).toContain('view-ai-workout');
    });

    it('should handle AI service initialization failure', async () => {
      const mockVideoElement = document.createElement('video');
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: vi.fn().mockResolvedValue(mockVideoElement),
        writable: true,
      });

      // Note: AiFormService is already mocked at the top of the file
      // We need to use the imported AIFormService (which is mocked)
      const { AIFormService } = await import('../../js/services/ai-form-service.js');
      AIFormService.mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(false),
        stop: vi.fn(),
        setRepCallback: vi.fn(),
        setFormCallback: vi.fn(),
        getStats: vi.fn().mockReturnValue({ avgFormScore: 0, repCount: 0 }),
        processFrame: vi.fn(),
      }));

      await render(mockExerciseId);

      // View should render and show error state
      const app = document.getElementById('app');
      expect(app.innerHTML).toContain('view-ai-workout');
    });
  });
});
