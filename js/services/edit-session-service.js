/**
 * EditSessionService - Manages edit sessions with draft and dirty tracking
 * Prevents data loss by tracking unsaved changes and providing explicit save/cancel operations
 */

import { t } from '../i18n.js';
import { showConfirmation } from './confirmation-modal.js';
import { logger } from '../utils/logger.js';

export class EditSessionService {
  constructor() {
    this.currentSession = null;
    this.draft = null;
    this.original = null;
    this.isDirty = false;
    this.listeners = new Set();
  }

  /**
   * Start a new edit session
   * @param {string} type - Session type ('routine' | 'module' | 'exercise')
   * @param {Object} originalData - Original data to edit
   * @returns {Promise<boolean>} True if session started successfully
   */
  async startSession(type, originalData) {
    // H16 FIX: Use localized app confirmation modal instead of native confirm()
    if (this.isDirty && this.currentSession) {
      const confirmed = await showConfirmation(
        t('edit_session.unsaved_changes_warning') ||
          'You have unsaved changes. Are you sure you want to leave?',
      );
      if (!confirmed) {
        return false;
      }
    }

    this.currentSession = {
      type,
      id: originalData.id,
      startedAt: Date.now(),
    };

    this.original = this.deepClone(originalData);
    this.draft = this.deepClone(originalData);
    this.isDirty = false;

    this.notifyListeners();
    return true;
  }

  /**
   * Update the draft
   * @param {Object} updates - Updates to apply to the draft
   */
  updateDraft(updates) {
    if (!this.currentSession) {
      throw new Error('No active edit session');
    }

    this.draft = { ...this.draft, ...updates };
    this.isDirty = !this.deepEqual(this.draft, this.original);

    this.notifyListeners();
  }

  /**
   * Get the current draft
   * @returns {Object} Current draft data
   */
  getDraft() {
    return this.draft;
  }

  /**
   * Get the original data
   * @returns {Object} Original data
   */
  getOriginal() {
    return this.original;
  }

  /**
   * Check if there are unsaved changes
   * @returns {boolean} True if there are unsaved changes
   */
  hasUnsavedChanges() {
    return this.isDirty;
  }

  /**
   * Check if there's an active session
   * @returns {boolean} True if there's an active session
   */
  hasActiveSession() {
    return this.currentSession !== null;
  }

  /**
   * Get the current session info
   * @returns {Object|null} Current session info or null
   */
  getSession() {
    return this.currentSession;
  }

  /**
   * Save the session (commit changes)
   * @param {Function} saveFunction - Async function to save the draft
   * @returns {Promise<boolean>} True if save was successful
   */
  async saveSession(saveFunction) {
    if (!this.currentSession) {
      throw new Error('No active edit session');
    }

    try {
      await saveFunction(this.draft);

      // Update original to match draft
      this.original = this.deepClone(this.draft);
      this.isDirty = false;

      this.notifyListeners();
      return true;
    } catch (error) {
      logger.error('[EditSession] Save failed:', error);
      throw error;
    }
  }

  /**
   * Cancel the session (discard changes)
   * @returns {Promise<boolean>} True if session was cancelled successfully
   */
  async cancelSession() {
    if (!this.currentSession) {
      return true;
    }

    // H16 FIX: Use localized app confirmation modal instead of native confirm()
    if (this.isDirty) {
      const confirmed = await showConfirmation(
        t('edit_session.discard_changes_warning') ||
          'You have unsaved changes. Are you sure you want to discard them?',
      );
      if (!confirmed) {
        return false;
      }
    }

    this.currentSession = null;
    this.draft = null;
    this.original = null;
    this.isDirty = false;

    this.notifyListeners();
    return true;
  }

  /**
   * Add listener for session changes
   * @param {Function} listener - Callback function
   */
  addListener(listener) {
    this.listeners.add(listener);
  }

  /**
   * Remove listener
   * @param {Function} listener - Callback function to remove
   */
  removeListener(listener) {
    this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of session changes
   * @private
   */
  notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener({
          session: this.currentSession,
          draft: this.draft,
          original: this.original,
          isDirty: this.isDirty,
        });
      } catch (error) {
        logger.error('[EditSession] Listener error:', error);
      }
    });
  }

  /**
   * Deep clone object
   * @param {Object} obj - Object to clone
   * @returns {Object} Cloned object
   * @private
   */
  deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /**
   * Deep equal check
   * @param {Object} a - First object
   * @param {Object} b - Second object
   * @returns {boolean} True if objects are equal
   * @private
   */
  deepEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  /**
   * Cleanup all resources
   */
  cleanup() {
    this.currentSession = null;
    this.draft = null;
    this.original = null;
    this.isDirty = false;
    this.listeners.clear();
  }
}

// Export singleton instance
export const editSessionService = new EditSessionService();
