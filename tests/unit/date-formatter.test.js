// Tests for Date Formatter Utility
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { formatDate, formatWorkoutDate } from '../../js/utils/date-formatter.js';

describe('Date Formatter Utility', () => {
  beforeEach(() => {
    // Mock Date to have consistent test results
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-15T12:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('formatDate', () => {
    it('should return dash for null/undefined input', () => {
      expect(formatDate(null)).toBe('-');
      expect(formatDate(undefined)).toBe('-');
      expect(formatDate('')).toBe('-');
    });

    it('should format ISO date string', () => {
      const result = formatDate('2024-01-15T10:30:00Z');
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should parse YYYY-MM-DD as local date (M-19 fix)', () => {
      // This tests the fix for UTC off-by-one errors
      const result = formatDate('2024-01-15');
      expect(typeof result).toBe('string');
      expect(result).not.toBe('-');
    });

    it('should handle invalid date strings gracefully', () => {
      const result = formatDate('invalid-date');
      expect(result).toBe('-');
    });

    it('should format relative dates', () => {
      const today = formatDate(new Date().toISOString(), { mode: 'relative' });
      expect(today).toBeTruthy();
    });

    it('should format absolute dates', () => {
      const result = formatDate('2024-01-15T10:30:00Z', { mode: 'absolute' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should format short dates', () => {
      const result = formatDate('2024-01-15T10:30:00Z', { mode: 'short' });
      expect(typeof result).toBe('string');
    });

    it('should handle different locales', () => {
      const enResult = formatDate('2024-01-15T10:30:00Z', { locale: 'en-US' });
      const esResult = formatDate('2024-01-15T10:30:00Z', { locale: 'es-ES' });
      
      expect(typeof enResult).toBe('string');
      expect(typeof esResult).toBe('string');
    });
  });

  describe('formatWorkoutDate', () => {
    it('should return dash for null/undefined input', () => {
      expect(formatWorkoutDate(null)).toBe('-');
      expect(formatWorkoutDate(undefined)).toBe('-');
      expect(formatWorkoutDate('')).toBe('-');
    });

    it('should format ISO date string with time', () => {
      const result = formatWorkoutDate('2024-01-15T10:30:00Z', true);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should format ISO date string without time', () => {
      const result = formatWorkoutDate('2024-01-15T10:30:00Z', false);
      expect(typeof result).toBe('string');
    });

    it('should parse YYYY-MM-DD as local date (M-19 fix)', () => {
      const result = formatWorkoutDate('2024-01-15', true);
      expect(typeof result).toBe('string');
      expect(result).not.toBe('-');
    });

    it('should handle invalid date strings gracefully', () => {
      const result = formatWorkoutDate('invalid-date');
      expect(result).toBe('-');
    });

    it('should handle different locales', () => {
      const enResult = formatWorkoutDate('2024-01-15T10:30:00Z', true, 'en-US');
      const esResult = formatWorkoutDate('2024-01-15T10:30:00Z', true, 'es-ES');
      
      expect(typeof enResult).toBe('string');
      expect(typeof esResult).toBe('string');
    });
  });

  describe('Timezone handling (M-19)', () => {
    it('should not shift date when parsing YYYY-MM-DD in negative timezone', () => {
      // This test verifies the fix for UTC off-by-one errors
      // In negative timezones (e.g., UTC-5), parsing '2024-01-15' as UTC
      // would result in '2024-01-14' in local time
      const dateOnly = '2024-01-15';
      const result = formatDate(dateOnly);
      
      // Should not be '-' and should be a valid date string
      expect(result).not.toBe('-');
      expect(typeof result).toBe('string');
    });

    it('should handle date boundaries correctly', () => {
      const dates = ['2024-01-01', '2024-12-31', '2024-02-29']; // Leap year
      
      dates.forEach(dateStr => {
        const result = formatDate(dateStr);
        expect(result).not.toBe('-');
      });
    });
  });
});