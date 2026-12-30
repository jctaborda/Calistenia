import { describe, it, expect, vi } from 'vitest';
import { logger, setDebugMode } from '../../js/utils/logger.js';

describe('Logger Utility', () => {
  it('should not reference process.env (browser compatibility)', () => {
    // This test verifies that logger.js doesn't use process.env
    // which would cause ReferenceError in browsers
    const loggerSource = require('fs').readFileSync(
      require.resolve('../../js/utils/logger.js'),
      'utf8'
    );

    expect(loggerSource).not.toContain('process.env');
    expect(loggerSource).not.toContain('process.');
  });

  it('should initialize without errors', () => {
    expect(logger).toBeDefined();
    expect(typeof logger.log).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.debug).toBe('function');
  });

  it('should expose setDebugMode function', () => {
    expect(typeof setDebugMode).toBe('function');
  });

  it('should check hostname for development mode', () => {
    // In test environment, hostname is typically 'localhost' so debug is enabled
    // This test verifies the logger works correctly regardless of environment

    // Logger.log uses console.info, so spy on that
    const originalInfo = console.info;
    const infoSpy = vi.fn();
    console.info = infoSpy;

    logger.log('test message');

    // Restore
    console.info = originalInfo;

    // Logger should have been called (either because we're on localhost
    // or because debug override is set)
    expect(infoSpy).toHaveBeenCalled();
  });
});
