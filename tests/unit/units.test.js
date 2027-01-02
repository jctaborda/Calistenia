// tests/unit/units.test.js - Unit tests for shared unit conversion utilities
import { describe, it, expect, beforeEach } from 'vitest';
import { getWeightUnit, convertWeightToDisplay, convertWeightToKg, formatWeight } from '../../js/utils/units.js';
import { getState, updateState } from '../../js/services/state.js';

describe('units.js', () => {
  beforeEach(() => {
    // Reset state to metric units before each test
    updateState({ settings: { units: 'metric' } });
  });

  describe('getWeightUnit', () => {
    it('should return "kg" for metric units', () => {
      updateState({ settings: { units: 'metric' } });
      expect(getWeightUnit()).toBe('kg');
    });

    it('should return "lb" for imperial units', () => {
      updateState({ settings: { units: 'imperial' } });
      expect(getWeightUnit()).toBe('lb');
    });

    it('should default to "kg" when settings are undefined', () => {
      updateState({ settings: undefined });
      expect(getWeightUnit()).toBe('kg');
    });
  });

  describe('convertWeightToDisplay', () => {
    it('should return same weight for metric units', () => {
      updateState({ settings: { units: 'metric' } });
      expect(convertWeightToDisplay(10)).toBe(10);
      expect(convertWeightToDisplay(0)).toBe(0);
      expect(convertWeightToDisplay(5.5)).toBe(5.5);
    });

    it('should convert kg to lb for imperial units', () => {
      updateState({ settings: { units: 'imperial' } });
      // 10 kg = 22.0462 lb, rounded to 22.0
      expect(convertWeightToDisplay(10)).toBe(22.0);
      // 1 kg = 2.20462 lb, rounded to 2.2
      expect(convertWeightToDisplay(1)).toBe(2.2);
      // 0 kg = 0 lb
      expect(convertWeightToDisplay(0)).toBe(0);
    });

    it('should handle decimal weights correctly', () => {
      updateState({ settings: { units: 'imperial' } });
      // 2.5 kg = 5.51155 lb, rounded to 5.5
      expect(convertWeightToDisplay(2.5)).toBe(5.5);
    });
  });

  describe('convertWeightToKg', () => {
    it('should return same weight for metric units', () => {
      updateState({ settings: { units: 'metric' } });
      expect(convertWeightToKg(10)).toBe(10);
      expect(convertWeightToKg(0)).toBe(0);
      expect(convertWeightToKg(5.5)).toBe(5.5);
    });

    it('should convert lb to kg for imperial units', () => {
      updateState({ settings: { units: 'imperial' } });
      // 22 lb = 10.0 kg (approximate)
      expect(convertWeightToKg(22)).toBe(10.0);
      // 2.2 lb = 1.0 kg (approximate)
      expect(convertWeightToKg(2.2)).toBe(1.0);
      // 0 lb = 0 kg
      expect(convertWeightToKg(0)).toBe(0);
    });

    it('should handle decimal weights correctly', () => {
      updateState({ settings: { units: 'imperial' } });
      // 5.5 lb = 2.5 kg (approximate)
      expect(convertWeightToKg(5.5)).toBe(2.5);
    });
  });

  describe('formatWeight', () => {
    it('should format weight with kg unit for metric', () => {
      updateState({ settings: { units: 'metric' } });
      expect(formatWeight(10)).toBe('10 kg');
      expect(formatWeight(5.5)).toBe('5.5 kg');
      expect(formatWeight(0)).toBe('0 kg');
    });

    it('should format weight with lb unit for imperial', () => {
      updateState({ settings: { units: 'imperial' } });
      // 10 kg = 22.0 lb
      expect(formatWeight(10)).toBe('22 lb');
      // 5.5 kg = 12.1 lb
      expect(formatWeight(5.5)).toBe('12.1 lb');
    });

    it('should respect unit override parameter', () => {
      updateState({ settings: { units: 'metric' } });
      // Override to lb
      expect(formatWeight(10, 'lb')).toBe('22 lb');
      // Override to kg
      expect(formatWeight(10, 'kg')).toBe('10 kg');
    });

    it('should handle zero weight', () => {
      updateState({ settings: { units: 'metric' } });
      expect(formatWeight(0)).toBe('0 kg');
      
      updateState({ settings: { units: 'imperial' } });
      expect(formatWeight(0)).toBe('0 lb');
    });
  });

  describe('round-trip conversions', () => {
    it('should maintain accuracy through round-trip conversions', () => {
      updateState({ settings: { units: 'imperial' } });
      
      // Start with kg, convert to lb, convert back to kg
      const originalKg = 10;
      const inLb = convertWeightToDisplay(originalKg);
      const backToKg = convertWeightToKg(inLb);
      
      // Should be close to original (within rounding tolerance)
      expect(backToKg).toBeCloseTo(originalKg, 1);
    });

    it('should handle various weights in round-trip', () => {
      updateState({ settings: { units: 'imperial' } });
      
      const testWeights = [1, 2.5, 5, 10, 20, 50, 100];
      
      testWeights.forEach((kg) => {
        const inLb = convertWeightToDisplay(kg);
        const backToKg = convertWeightToKg(inLb);
        expect(backToKg).toBeCloseTo(kg, 1);
      });
    });
  });
});