import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateId } from '../../js/utils/id-utils.js';

describe('generateId', () => {
  it('should generate a unique ID', () => {
    const id = generateId();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
  });

  it('should generate different IDs on consecutive calls', () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).not.toBe(id2);
  });

  it('should generate IDs with consistent format', () => {
    const id = generateId();
    // Should be either UUID format or timestamp-random format
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const timestampPattern = /^\d+-[a-z0-9]+$/;
    
    expect(uuidPattern.test(id) || timestampPattern.test(id)).toBe(true);
  });
});
