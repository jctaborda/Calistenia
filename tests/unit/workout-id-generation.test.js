import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateWorkoutId } from '../../js/utils/array.js';

describe('generateWorkoutId', () => {
  it('should generate a unique ID with workout prefix', () => {
    const id = generateWorkoutId();
    expect(id).toMatch(/^workout-\d+-[a-z0-9]+$/);
  });

  it('should generate different IDs on consecutive calls', () => {
    const id1 = generateWorkoutId();
    const id2 = generateWorkoutId();
    expect(id1).not.toBe(id2);
  });

  it('should include timestamp in ID', () => {
    const before = Date.now();
    const id = generateWorkoutId();
    const after = Date.now();

    // Extract timestamp from ID (format: workout-{timestamp}-{random})
    const parts = id.split('-');
    const timestamp = parseInt(parts[1]);

    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });
});
