/**
 * AI Form Service Tests
 * Tests for ai-form-service.js with mocked camera data
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AIServiceBase } from '../../js/services/ai-base.js';
import { MediaPipeHandsService } from '../../js/services/mediapipe-hands-service.js';
import { AiFormService } from '../../js/services/ai-form-service.js';

// Mock MediaPipe services
vi.mock('../../js/services/mediapipe-hands-service.js', () => ({
  MediaPipeHandsService: vi.fn().mockImplementation(() => ({
    initialize: vi.fn().mockResolvedValue(true),
    trackHands: vi.fn(),
    stop: vi.fn(),
    getLandmarks: vi.fn(),
  })),
}));

vi.mock('../../js/services/ai-base.js', () => ({
  AIServiceBase: vi.fn().mockImplementation(() => ({
    initialize: vi.fn().mockResolvedValue(true),
    stop: vi.fn(),
  })),
}));

describe('AiFormService', () => {
  let service;
  let mockRepCallback;
  let mockFormCallback;
  let mockVideoElement;

  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();

    // Create mock video element
    mockVideoElement = {
      videoWidth: 640,
      videoHeight: 480,
      currentTime: 0,
    };

    // Create service instance
    service = new AiFormService();

    // Setup mock callbacks
    mockRepCallback = vi.fn();
    mockFormCallback = vi.fn();

    service.setRepCallback(mockRepCallback);
    service.setFormCallback(mockFormCallback);
  });

  afterEach(() => {
    service.stop();
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      const result = await service.initialize(mockVideoElement);
      expect(result).toBe(true);
      expect(MediaPipeHandsService).toHaveBeenCalled();
    });

    it('should handle initialization failure', async () => {
      MediaPipeHandsService.mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(false),
      }));

      const result = await service.initialize(mockVideoElement);
      expect(result).toBe(false);
    });
  });

  describe('Rep Detection', () => {
    it('should detect reps correctly with valid landmark data', () => {
      // Simulate rep detection data
      const mockData = {
        landmarks: [
          { x: 0.3, y: 0.5, z: 0 }, // Left elbow - start position
          { x: 0.3, y: 0.3, z: 0 }, // Left elbow - up position
          { x: 0.3, y: 0.5, z: 0 }, // Left elbow - back to start
        ],
      };

      // Simulate rep detection
      service.processFrame(mockData);

      // Check that rep callback was called
      expect(mockRepCallback).toHaveBeenCalled();
    });

    it('should count multiple reps correctly', () => {
      const mockData = {
        landmarks: [
          { x: 0.3, y: 0.5, z: 0 },
          { x: 0.3, y: 0.3, z: 0 },
          { x: 0.3, y: 0.5, z: 0 },
          { x: 0.3, y: 0.3, z: 0 },
          { x: 0.3, y: 0.5, z: 0 },
        ],
      };

      // Process multiple frames
      for (let i = 0; i < 5; i++) {
        service.processFrame(mockData);
      }

      // Should detect at least 1 rep
      expect(mockRepCallback.mock.calls.length).toBeGreaterThan(0);
    });

    it('should ignore invalid landmark data', () => {
      // Invalid data - no landmarks
      service.processFrame({});

      // Invalid data - null landmarks
      service.processFrame({ landmarks: null });

      // Should not call callback with invalid data
      expect(mockRepCallback).not.toHaveBeenCalled();
    });
  });

  describe('Form Score Calculation', () => {
    it('should calculate form score from landmark angles', () => {
      const mockData = {
        landmarks: [
          { x: 0.3, y: 0.5, z: 0 }, // Shoulder
          { x: 0.3, y: 0.4, z: 0 }, // Elbow
          { x: 0.3, y: 0.5, z: 0 }, // Wrist
        ],
      };

      service.processFrame(mockData);

      const stats = service.getStats();
      expect(stats.avgFormScore).toBeDefined();
      expect(typeof stats.avgFormScore).toBe('number');
    });

    it('should return zero form score for invalid data', () => {
      service.processFrame({ landmarks: [] });

      const stats = service.getStats();
      expect(stats.avgFormScore).toBe(0);
    });
  });

  describe('State Management', () => {
    it('should maintain rep count across frames', () => {
      const mockData = {
        landmarks: [{ x: 0.3, y: 0.5, z: 0 }],
      };

      // Process multiple frames
      for (let i = 0; i < 3; i++) {
        service.processFrame(mockData);
      }

      const stats = service.getStats();
      expect(stats.repCount).toBeGreaterThanOrEqual(0);
    });

    it('should reset state on stop', () => {
      const mockData = {
        landmarks: [{ x: 0.3, y: 0.5, z: 0 }],
      };

      service.processFrame(mockData);
      service.stop();

      const stats = service.getStats();
      expect(stats.repCount).toBe(0);
    });
  });

  describe('Callback Handling', () => {
    it('should call rep callback with correct parameters', () => {
      const mockData = {
        landmarks: [{ x: 0.3, y: 0.5, z: 0 }],
      };

      service.processFrame(mockData);

      expect(mockRepCallback).toHaveBeenCalledWith(expect.any(Number), expect.any(Object));
    });

    it('should call form callback on form violation', () => {
      const mockViolation = {
        type: 'shoulder_drop',
        severity: 'medium',
        message_en: 'Shoulder drop detected',
        message_es: 'Caída de hombro detectada',
      };

      // Simulate form violation
      service.processFrame({
        landmarks: [{ x: 0.3, y: 0.5, z: 0 }],
        violations: [mockViolation],
      });

      expect(mockFormCallback).toHaveBeenCalledWith(mockViolation);
    });

    it('should handle missing callbacks gracefully', () => {
      const serviceWithoutCallbacks = new AiFormService();
      const mockData = {
        landmarks: [{ x: 0.3, y: 0.5, z: 0 }],
      };

      // Should not throw error
      expect(() => serviceWithoutCallbacks.processFrame(mockData)).not.toThrow();
    });
  });

  describe('Performance', () => {
    it('should process frames efficiently', () => {
      const mockData = {
        landmarks: Array(33)
          .fill()
          .map((_, i) => ({
            x: Math.random(),
            y: Math.random(),
            z: Math.random(),
          })),
      };

      const startTime = performance.now();

      // Process 100 frames
      for (let i = 0; i < 100; i++) {
        service.processFrame(mockData);
      }

      const endTime = performance.now();
      const totalTime = endTime - startTime;

      // Should process 100 frames in under 1 second
      expect(totalTime).toBeLessThan(1000);
    });
  });
});
