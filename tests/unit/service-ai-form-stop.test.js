import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AIFormService } from '../../js/services/ai-form-service.js';

describe('AIFormService.stop()', () => {
  let service;
  let track;

  beforeEach(() => {
    service = new AIFormService();
    track = { stop: vi.fn() };
    service.video = {
      srcObject: { getTracks: () => [track] },
      remove: vi.fn(),
    };
    service.canvas = {};
    service.canvasCtx = {};
    service.aiConfig = { repCounting: { enabled: true } };
    service.lastViolationTimes = { old: 1 };
  });

  it('does not throw when pose.close() returns undefined', () => {
    service.pose = { close: vi.fn(() => undefined) };

    expect(() => service.stop()).not.toThrow();

    expect(track.stop).toHaveBeenCalled();
    expect(service.pose).toBeNull();
    expect(service.video).toBeNull();
    expect(service.aiConfig).toBeNull();
    expect(service.lastViolationTimes).toEqual({});
  });

  it('still stops the camera tracks when pose.close() throws', () => {
    service.pose = {
      close: vi.fn(() => {
        throw new Error('pose close failed');
      }),
    };

    expect(() => service.stop()).not.toThrow();

    expect(track.stop).toHaveBeenCalled();
    expect(service.pose).toBeNull();
    expect(service.video).toBeNull();
  });

  it('swallows a rejected close() promise', async () => {
    service.pose = { close: vi.fn(() => Promise.reject(new Error('close rejected'))) };

    expect(() => service.stop()).not.toThrow();

    await Promise.resolve();
    expect(track.stop).toHaveBeenCalled();
    expect(service.pose).toBeNull();
  });
});
