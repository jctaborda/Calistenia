import {
  EXERCISE_NAME_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  NUMERIC_INPUT_MAX,
  TOAST_TIMEOUTS,
} from '../constants.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../utils/html-helpers.js';
import { logger } from '../utils/logger.js';
/**
 * ValidationService - Provides comprehensive form validation utilities
 * Centralized validation logic for all forms in the application
 */

export class ValidationService {
  /**
   * Validate exercise name (required, non-empty)
   * @param {string} value - Exercise name to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateExerciseName(value) {
    if (!value || value.trim().length === 0) {
      return { valid: false, error: t('validation.name_required') };
    }

    if (value.trim().length < 2) {
      return { valid: false, error: t('validation.name_min') };
    }

    if (value.length > EXERCISE_NAME_MAX_LENGTH) {
      return { valid: false, error: t('validation.name_max', { max: EXERCISE_NAME_MAX_LENGTH }) };
    }

    // Prevent HTML injection: names are plain text, so angle brackets are
    // never legitimate (blocks `<script>`, `<img onerror=...>`, etc.)
    if (/[<>]/.test(value)) {
      return { valid: false, error: t('validation.invalid_chars') };
    }

    return { valid: true, error: null };
  }

  /**
   * Validate user name for onboarding (allows single characters)
   * @param {string} value - User name to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateUserName(value) {
    if (!value || value.trim().length === 0) {
      return { valid: false, error: t('validation.name_required') };
    }

    // Allow single character names for user profile
    if (value.trim().length > EXERCISE_NAME_MAX_LENGTH) {
      return { valid: false, error: t('validation.name_max', { max: EXERCISE_NAME_MAX_LENGTH }) };
    }

    // Prevent HTML injection: names are plain text, so angle brackets are
    // never legitimate (blocks `<script>`, `<img onerror=...>`, etc.)
    if (/[<>]/.test(value)) {
      return { valid: false, error: t('validation.invalid_chars') };
    }

    return { valid: true, error: null };
  }

  /**
   * Validate exercise description
   * @param {string} value - Description to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateDescription(value) {
    if (!value || value.trim().length === 0) {
      return { valid: true, error: null }; // Optional field
    }

    if (value.length > DESCRIPTION_MAX_LENGTH) {
      return {
        valid: false,
        error: t('validation.description_max', { max: DESCRIPTION_MAX_LENGTH }),
      };
    }

    // Prevent HTML injection: descriptions are plain text, so angle brackets
    // are never legitimate (blocks `<script>`, `<img onerror=...>`, etc.)
    if (/[<>]/.test(value)) {
      return { valid: false, error: t('validation.invalid_chars') };
    }

    return { valid: true, error: null };
  }

  /**
   * Validate a media URL or relative path (used for images and videos)
   * @param {string} url - Media URL or path to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static isValidMediaUrl(url) {
    return this._isValidMediaUrl(url);
  }

  /**
   * Shared validation for media URLs or relative paths
   * @param {string} url - Media URL or path to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static _isValidMediaUrl(url) {
    // Early return for empty/optional URLs
    if (url === null || url === undefined) {
      return { valid: true, error: null };
    }

    const raw = String(url).trim();
    if (raw.length === 0) {
      return { valid: true, error: null };
    }

    // M-13: Reject protocol-relative URLs, backslashes, angle brackets and control
    // characters. Query strings, fragments and encoded/literal spaces are
    // valid and handled by URL parsing below.
    if (
      raw.startsWith('//') ||
      /[<>\\]/.test(raw) ||
      /[\u0000-\u001f\u007f]/.test(raw)
    ) {
      return { valid: false, error: t('validation.url_invalid') };
    }

    try {
      const base =
        typeof window !== 'undefined' && window.location?.origin
          ? `${window.location.origin}/`
          : 'https://localhost/';
      const parsed = new URL(raw, base);

      // M-13: Accept http, https, and data URLs (for base64 encoded images)
      if (
        parsed.protocol === 'http:' ||
        parsed.protocol === 'https:'
      ) {
        return { valid: true, error: null };
      }

      // M-03: Strict data URL validation - only allow safe image types with size limit
      if (parsed.protocol === 'data:') {
        // Only allow raster image formats, never SVG/HTML/scripts
        const dataUrlMatch = raw.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i);
        if (!dataUrlMatch) {
          return { valid: false, error: t('validation.url_invalid') };
        }
        // Size limit: 5MB base64 encoded (~3.75MB raw)
        if (raw.length > 5 * 1024 * 1024) {
          return { valid: false, error: t('validation.url_invalid') };
        }
        return { valid: true, error: null };
      }
    } catch {
      // Fall through to the invalid result below
    }

    return { valid: false, error: t('validation.url_invalid') };
  }

  /**
   * Validate form fields collectively
   * @param {FormData|Object} formData - Form data object or plain object with field values
   * @returns {{valid: boolean, errors: object}}
   */
  static validateExerciseForm(formData) {
    // Normalize: accept both FormData and plain objects
    function getField(obj, key) {
      if (obj instanceof FormData) {
        return obj.get(key);
      }
      if (obj && typeof obj === 'object') {
        return obj[key];
      }
      return undefined;
    }

    const errors = {};
    let hasErrors = false;

    // Required fields
    const nameValidation = this.validateExerciseName(getField(formData, 'name'));
    if (!nameValidation.valid) {
      errors.name = nameValidation.error;
      hasErrors = true;
    }

    const descriptionValidation = this.validateDescription(getField(formData, 'description'));
    if (!descriptionValidation.valid) {
      errors.description = descriptionValidation.error;
      hasErrors = true;
    }

    // Required fields
    if (!getField(formData, 'skill') || String(getField(formData, 'skill')).trim() === '') {
      errors.skill = t('validation.skill_required');
      hasErrors = true;
    }

    // Validate URL fields (optional but must be valid URLs or relative paths)
    const image_url = getField(formData, 'image_url');
    if (image_url && String(image_url).length > 0) {
      // Accept both absolute URLs and relative paths
      const isValidUrl = this.isValidMediaUrl(image_url);
      if (!isValidUrl.valid) {
        errors.image_url = isValidUrl.error;
        hasErrors = true;
      }
    }

    const video_url = getField(formData, 'video_url');
    if (video_url && String(video_url).length > 0) {
      // Accept both absolute URLs and relative paths
      const isValidUrl = this.isValidMediaUrl(video_url);
      if (!isValidUrl.valid) {
        errors.video_url = isValidUrl.error;
        hasErrors = true;
      }
    }

    return {
      valid: !hasErrors,
      errors,
    };
  }

  /**
   * Validate numeric inputs in forms
   * @param {string} value - Numeric string to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateNumber(value) {
    if (value === '' || value === null || value === undefined) {
      return { valid: true, error: null }; // Empty is OK (handled elsewhere)
    }

    // Strict numeric check: reject partial numbers like '12abc' that
    // parseFloat would silently accept as 12.
    const num = Number(String(value).trim());

    if (!Number.isFinite(num)) {
      return { valid: false, error: t('validation.number_invalid') };
    }

    if (num < 0) {
      return { valid: false, error: t('validation.number_negative') };
    }

    if (num > NUMERIC_INPUT_MAX) {
      return { valid: false, error: t('validation.number_max', { max: NUMERIC_INPUT_MAX }) };
    }

    return { valid: true, error: null };
  }

  /**
   * Sanitize text by escaping HTML entities to prevent XSS attacks
   * DEPRECATED: Use escapeHtml() from html-helpers.js instead for better performance.
   * This method is kept for backward compatibility but delegates to escapeHtml().
   * @param {string} text - Text to sanitize
   * @returns {string} - Sanitized text safe for rendering in HTML
   */
  static sanitizeText(text) {
    // Delegate to pure escapeHtml function (no DOM element creation)
    return escapeHtml(text);
  }

  /**
   * Sanitize an exercise object by escaping all user-controlled fields
   * @param {Object} exercise - Exercise object to sanitize
   * @returns {Object} - Sanitized exercise object
   */
  static sanitizeExercise(exercise) {
    if (!exercise || typeof exercise !== 'object') return exercise;

    // Only sanitize string fields; preserve non-string/non-array values
    // instead of blanking them so data is never silently corrupted.
    const sanitizeString = (value) =>
      typeof value === 'string' ? this.sanitizeText(value) : value;
    // W-13 FIX: Sanitize scalar strings to prevent XSS via non-array formCues/commonMistakes
    const sanitizeStringArray = (value) => {
      if (Array.isArray(value)) {
        return value.map((item) => (typeof item === 'string' ? this.sanitizeText(item) : item));
      }
      // If a scalar string was passed (legacy/imported/admin data), wrap and sanitize
      if (typeof value === 'string' && value.trim()) {
        return [this.sanitizeText(value)];
      }
      return [];
    };

    return {
      ...exercise,
      name: sanitizeString(exercise.name),
      description: sanitizeString(exercise.description),
      skill: sanitizeString(exercise.skill),
      image_url: sanitizeString(exercise.image_url),
      video_url: sanitizeString(exercise.video_url),
      formCues: sanitizeStringArray(exercise.formCues),
      commonMistakes: sanitizeStringArray(exercise.commonMistakes),
    };
  }

  /**
   * Validate HTML form element
   * @param {HTMLInputElement|HTMLSelectElement} element - Form element to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateFormField(element) {
    const value = typeof element.value === 'string' ? element.value : '';

    if (element.hasAttribute('required')) {
      if (!value.trim()) {
        return { valid: false, error: t('validation.required') };
      }
    }

    // Check HTML5 validation constraints.
    if (element.type === 'number' && value.trim() !== '') {
      const numericValue = Number(value);
      const min = parseFloat(element.min);
      const max = parseFloat(element.max);
      if (Number.isFinite(numericValue)) {
        if (Number.isFinite(min) && numericValue < min) {
          return { valid: false, error: t('validation.min_value', { min: element.min }) };
        }
        if (Number.isFinite(max) && numericValue > max) {
          return { valid: false, error: t('validation.max_value', { max: element.max }) };
        }
      }
    }

    // HTMLInputElement.minLength/maxLength default to -1 when the attribute is
    // absent, so only enforce explicit positive limits on non-empty values.
    if (value.length > 0) {
      const minLength = Number(element.minLength);
      if (Number.isFinite(minLength) && minLength > 0 && value.length < minLength) {
        return { valid: false, error: t('validation.min_length', { min: minLength }) };
      }

      const maxLength = Number(element.maxLength);
      if (Number.isFinite(maxLength) && maxLength > 0 && value.length > maxLength) {
        return { valid: false, error: t('validation.max_length', { max: maxLength }) };
      }
    }

    return { valid: true, error: null };
  }

  /**
   * Show validation error message in UI
   * @param {string} fieldName - Name of field with error
   * @param {string} message - Error message to display
   */
  static showError(fieldName, message, container = document) {
    const root =
      container && typeof container.querySelector === 'function' ? container : document;
    const input = root.querySelector(`[name="${fieldName}"]`);
    if (!input) {
      // Fallback: show in the message area scoped to this container/view
      showMessage(message, 'error', root);
      return;
    }

    input.classList.add('error');

    // Guard against inputs with no parent element (e.g. detached DOM)
    const parent = input.parentElement;
    if (!parent) {
      showMessage(message, 'error', root);
      return;
    }

    // Remove existing error message
    const existingError = parent.querySelector('.error-message');
    if (existingError) {
      existingError.remove();
    }

    // Add error message element
    const errorMsg = document.createElement('div');
    errorMsg.className = 'error-message';
    errorMsg.textContent = message;
    parent.appendChild(errorMsg);
  }

  /**
   * Clear validation errors for a field
   * @param {string} fieldName - Name of field to clear
   */
  static clearError(fieldName) {
    const input = document.querySelector(`[name="${fieldName}"]`);
    if (input && input.parentElement) {
      input.classList.remove('error');
      const existingError = input.parentElement.querySelector('.error-message');
      if (existingError) {
        existingError.remove();
      }
    }
  }

  /**
   * Clear all validation errors in form
   */
  static clearAllErrors() {
    const errorMessages = document.querySelectorAll('.error-message');
    errorMessages.forEach((el) => el.remove());

    const inputs = document.querySelectorAll('input.error, select.error, textarea.error');
    inputs.forEach((el) => el.classList.remove('error'));
  }
}

// Helper function to show messages in form containers
const messageTimers = new WeakMap();

function showMessage(text, type, container = document) {
  const scope =
    container && typeof container.querySelectorAll === 'function' ? container : document;
  let messageEls = Array.from(scope.querySelectorAll('#message'));
  if (messageEls.length === 0 && scope !== document) {
    messageEls = Array.from(document.querySelectorAll('#message'));
  }

  if (messageEls.length > 0) {
    // Prefer an open modal, otherwise the most recently rendered view/form
    // (the first #message in the DOM often belongs to a hidden previous view).
    const activeModal = messageEls.find((el) =>
      el.closest('.modal:not(.hidden), [role="dialog"]:not(.hidden)'),
    );
    const msgEl = activeModal || messageEls[messageEls.length - 1];

    const previousTimer = messageTimers.get(msgEl);
    if (previousTimer) clearTimeout(previousTimer);

    msgEl.textContent = text;
    msgEl.className = `message ${type}`;
    msgEl.style.display = 'block';

    const timer = setTimeout(() => {
      msgEl.style.display = 'none';
      messageTimers.delete(msgEl);
    }, TOAST_TIMEOUTS.info);
    messageTimers.set(msgEl, timer);
  } else {
    // Log error for debugging since there's no UI to show
    logger.error(`Validation error: ${text}`);
  }
}
