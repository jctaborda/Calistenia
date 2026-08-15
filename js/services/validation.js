import { EXERCISE_NAME_MAX_LENGTH, DESCRIPTION_MAX_LENGTH, NUMERIC_INPUT_MAX, TOAST_TIMEOUTS } from '../constants.js';
import { t } from '../i18n.js';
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
   * Validate exercise description
   * @param {string} value - Description to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateDescription(value) {
    if (!value || value.trim().length === 0) {
      return { valid: true, error: null }; // Optional field
    }
    
    if (value.length > DESCRIPTION_MAX_LENGTH) {
      return { valid: false, error: t('validation.description_max', { max: DESCRIPTION_MAX_LENGTH }) };
    }
    
    // Prevent HTML injection: descriptions are plain text, so angle brackets
    // are never legitimate (blocks `<script>`, `<img onerror=...>`, etc.)
    if (/[<>]/.test(value)) {
      return { valid: false, error: t('validation.invalid_chars') };
    }
    
    return { valid: true, error: null };
  }

  /**
   * Validate image URL or relative path
   * @param {string} url - Image URL or path to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static isValidImageUrl(url) {
    return this._isValidMediaUrl(url);
  }

  /**
   * Validate video URL or relative path
   * @param {string} url - Video URL or path to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static isValidVideoUrl(url) {
    return this._isValidMediaUrl(url);
  }

  /**
   * Shared validation for media URLs or relative paths
   * @param {string} url - Media URL or path to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static _isValidMediaUrl(url) {
    // Early return for empty/optional URLs
    if (!url || url === null || url === undefined || String(url).length === 0) {
      return { valid: true, error: null };
    }
    
    // Check if it's a valid absolute URL (http://, https://)
    try {
      if (String(url).startsWith('http://') || String(url).startsWith('https://')) {
        new URL(url);
        return { valid: true, error: null };
      }
    } catch (_) {
      // Not a valid URL, check if it's a relative path
    }

    // Accept relative paths like:
    // assets/images/exercises/image.jpg
    // /assets/images/exercises/image.jpg
    // ./images/foo.png or ../images/foo.png
    // The leading (?!\/\/) guard rejects protocol-relative URLs (//host),
    // which browsers would resolve against the current scheme. Query strings,
    // fragments, spaces, backslashes and angle brackets are all rejected.
    const relativePathPattern = /^(?!\/\/)\/?(?:\.{1,2}\/)?[a-zA-Z0-9][a-zA-Z0-9._\-/]*$/;
    
    if (relativePathPattern.test(url)) {
      return { valid: true, error: null };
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
      const isValidUrl = this.isValidImageUrl(image_url);
      if (!isValidUrl.valid) {
        errors.image_url = isValidUrl.error;
        hasErrors = true;
      }
    }

    const video_url = getField(formData, 'video_url');
    if (video_url && String(video_url).length > 0) {
      // Accept both absolute URLs and relative paths
      const isValidUrl = this.isValidVideoUrl(video_url);
      if (!isValidUrl.valid) {
        errors.video_url = isValidUrl.error;
        hasErrors = true;
      }
    }

    return {
      valid: !hasErrors,
      errors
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
   * @param {string} text - Text to sanitize
   * @returns {string} - Sanitized text safe for rendering in HTML
   */
  static sanitizeText(text) {
    if (typeof text !== 'string') return '';
    
    // Create a temporary div element
    const div = document.createElement('div');
    // Set textContent to escape all HTML entities automatically
    div.textContent = text;
    // Return the escaped HTML
    return div.innerHTML;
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
    const sanitizeString = (value) => (typeof value === 'string' ? this.sanitizeText(value) : value);

    return {
      ...exercise,
      name: sanitizeString(exercise.name),
      description: sanitizeString(exercise.description),
      skill: sanitizeString(exercise.skill),
      image_url: sanitizeString(exercise.image_url),
      video_url: sanitizeString(exercise.video_url),
      formCues: Array.isArray(exercise.formCues)
        ? exercise.formCues.map((cue) => this.sanitizeText(cue))
        : exercise.formCues,
      commonMistakes: Array.isArray(exercise.commonMistakes)
        ? exercise.commonMistakes.map((mistake) => this.sanitizeText(mistake))
        : exercise.commonMistakes
    };
  }

  /**
   * Validate HTML form element
   * @param {HTMLInputElement|HTMLSelectElement} element - Form element to validate
   * @returns {{valid: boolean, error: string|null}}
   */
  static validateFormField(element) {
    if (element.hasAttribute('required')) {
      const value = element.value.trim();
      if (!value) {
        return { valid: false, error: t('validation.required') };
      }
    }

    // Check HTML5 validation constraints
    if (element.type === 'number') {
      if (element.min !== undefined && parseFloat(element.value) < element.min) {
        return { valid: false, error: t('validation.min_value', { min: element.min }) };
      }
      if (element.max !== undefined && parseFloat(element.value) > element.max) {
        return { valid: false, error: t('validation.max_value', { max: element.max }) };
      }
    }

    if (element.minLength && element.value.length < element.minLength) {
      return { valid: false, error: t('validation.min_length', { min: element.minLength }) };
    }

    if (element.maxLength && element.value.length > element.maxLength) {
      return { valid: false, error: t('validation.max_length', { max: element.maxLength }) };
    }

    return { valid: true, error: null };
  }

  /**
   * Show validation error message in UI
   * @param {string} fieldName - Name of field with error
   * @param {string} message - Error message to display
   */
  static showError(fieldName, message) {
    const input = document.querySelector(`[name="${fieldName}"]`);
    if (!input) {
      // Fallback: show in global message area
      showMessage(message, 'error');
      return;
    }

    input.classList.add('error');

    // Guard against inputs with no parent element (e.g. detached DOM)
    const parent = input.parentElement;
    if (!parent) {
      showMessage(message, 'error');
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
    errorMessages.forEach(el => el.remove());
    
    const inputs = document.querySelectorAll('input.error, select.error, textarea.error');
    inputs.forEach(el => el.classList.remove('error'));
  }
}

// Helper function to show messages in form containers
function showMessage(text, type) {
  // Try to find message container in form sections
  const messageEls = document.querySelectorAll('#message');
  if (messageEls.length > 0) {
    const msgEl = messageEls[0];
    msgEl.textContent = text;
    msgEl.className = `message ${type}`;
    msgEl.style.display = 'block';
    
    setTimeout(() => {
      msgEl.style.display = 'none';
    }, TOAST_TIMEOUTS.info);
  } else {
    // Log error for debugging since there's no UI to show
    console.error(`Validation error: ${text}`);
  }
}
