// js/services/error-handler.js - Standardized error handling with i18n support
import { t } from '../i18n.js';
import { logger } from '../utils/logger.js';
import { show } from './toast-service.js';

/**
 * Standardized error handler for async operations
 * Logs errors and shows user-friendly messages using i18n
 *
 * @param {Error} error - The error object
 * @param {string} messageKey - i18n key for the error message
 * @param {string} context - Optional context for logging (e.g., 'fetchExercises')
 */
export function handleError(error, messageKey, context = '') {
  const contextPrefix = context ? `[${context}] ` : '';
  logger.error(contextPrefix + messageKey + ':', error);

  const message = t(messageKey);
  show(message, 'error');
}

/**
 * Error handler that logs but doesn't show user message
 * Useful for non-critical errors that shouldn't interrupt the user
 *
 * @param {Error} error - The error object
 * @param {string} messageKey - i18n key for the error message
 * @param {string} context - Optional context for logging
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function logError(error, messageKey, context = '') {
  const contextPrefix = context ? `[${context}] ` : '';
  logger.error(contextPrefix + messageKey + ':', error);
}

/**
 * Create a standardized error message with details
 *
 * @param {string} messageKey - i18n key for the base message
 * @param {Error} error - Optional error object for details
 * @returns {string} Formatted error message
 * @deprecated This function uses exercise-form-specific key 'exercise_form.with_details'.
 * It's not generic and should not be used outside exercise form context.
 */
export function createErrorMessage(messageKey, error = null) {
  const message = t(messageKey);
  if (error && error.message) {
    return t('exercise_form.with_details', { message, details: String(error.message) });
  }
  return message;
}
