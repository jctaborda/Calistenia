// Tests for ID Generator Utility
import { describe, it, expect } from 'vitest';
import {
  generateId,
  generateModuleId,
} from '../../js/utils/id-utils.js';

describe('ID Generator Utility', () => {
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
  });

  describe('generateModuleId', () => {
    it('should generate a module ID with default prefix', () => {
      const id = generateModuleId();
      expect(id).toMatch(/^module-/);
    });

    it('should generate a module ID with custom prefix', () => {
      const id = generateModuleId('routine');
      expect(id).toMatch(/^routine-/);
    });

    it('should generate unique module IDs', () => {
      const id1 = generateModuleId();
      const id2 = generateModuleId();
      expect(id1).not.toBe(id2);
    });
  });
});
