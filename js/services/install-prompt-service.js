/**
 * InstallPromptService - Handles PWA installation prompts and tracking
 * Manages beforeinstallprompt events and tracks install analytics
 */

import { logger } from '../utils/logger.js';
import { t } from '../i18n.js';

const INSTALL_PROMPT_STORAGE_KEY = 'pwa_install_prompt_shown';
const INSTALL_EVENT_STORAGE_KEY = 'pwa_install_event';
const ENGAGEMENT_THRESHOLD = 3; // Number of visits before showing install prompt

class InstallPromptService {
  constructor() {
    this.deferredPrompt = null;
    this.installShown = false;
    this.visitCount = this.getVisitCount();
    this.userEngaged = false;
  }

  /**
   * H16 FIX: Safe localStorage access with try/catch for restricted storage
   * @param {string} key - Storage key
   * @returns {string|null} Storage value or null
   */
  _safeGetItem(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      logger.warn('[InstallPromptService] localStorage read failed:', error);
      return null;
    }
  }

  /**
   * H16 FIX: Safe localStorage access with try/catch for restricted storage
   * @param {string} key - Storage key
   * @param {string} value - Storage value
   */
  _safeSetItem(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      logger.warn('[InstallPromptService] localStorage write failed:', error);
    }
  }

  /**
   * H16 FIX: Safe JSON parse with fallback
   * @param {string} str - JSON string
   * @param {*} fallback - Fallback value if parse fails
   * @returns {*} Parsed value or fallback
   */
  _safeJsonParse(str, fallback = null) {
    try {
      return JSON.parse(str);
    } catch (error) {
      logger.warn('[InstallPromptService] JSON parse failed:', error);
      return fallback;
    }
  }

  /**
   * Initialize service - attach event listeners
   */
  init() {
    // Listen for beforeinstallprompt event
    window.addEventListener('beforeinstallprompt', (e) => {
      // Prevent Chrome 67 and earlier from automatically showing the prompt
      e.preventDefault();
      // Stash the event so it can be triggered later
      this.deferredPrompt = e;
      this.checkEngagementAndShowPrompt();
    });

    // Listen for app installed event
    window.addEventListener('appinstalled', () => {
      this.trackInstall();
      this.deferredPrompt = null;
    });

    // Track user engagement (workouts, exercise views, etc.)
    this.trackUserEngagement();

    // Check if we should show the prompt on subsequent visits
    this.checkEngagementAndShowPrompt();
  }

  /**
   * Get visit count from localStorage
   */
  getVisitCount() {
    // H16 FIX: Use safe localStorage access
    const count = this._safeGetItem('pwa_visit_count');
    const newCount = count ? parseInt(count, 10) + 1 : 1;
    this._safeSetItem('pwa_visit_count', String(newCount));
    return newCount;
  }

  /**
   * Track user engagement actions
   */
  trackUserEngagement() {
    // Listen for workout completion (high engagement signal)
    document.addEventListener('workoutCompleted', () => {
      this.userEngaged = true;
      this.checkEngagementAndShowPrompt();
    });

    // Listen for exercise views (medium engagement signal)
    document.addEventListener('exerciseViewed', () => {
      this.checkEngagementAndShowPrompt();
    });

    // Listen for routine starts (medium engagement signal)
    document.addEventListener('routineStarted', () => {
      this.checkEngagementAndShowPrompt();
    });
  }

  /**
   * Check if engagement threshold is met and show prompt
   */
  checkEngagementAndShowPrompt() {
    // Only show if:
    // 1. We have a deferred prompt (browser supports installation)
    // 2. We haven't already shown the prompt
    // 3. We've met engagement threshold (visits or user actions)
    if (!this.deferredPrompt || this.installShown) {
      return;
    }

    // Show prompt if user has engaged OR we've hit visit threshold
    if (this.userEngaged || this.visitCount >= ENGAGEMENT_THRESHOLD) {
      this.showInstallPrompt();
    }
  }

  /**
   * Show the install prompt
   */
  async showInstallPrompt() {
    if (!this.deferredPrompt || this.installShown) {
      return false;
    }

    // M-40: respect persisted "already shown" flag so we never dispatch a
    // banner that the install-banner component will suppress.
    // H16 FIX: Use safe localStorage access
    if (this._safeGetItem(INSTALL_PROMPT_STORAGE_KEY) === 'true') {
      this.installShown = true;
      return false;
    }

    this.installShown = true;
    this._safeSetItem(INSTALL_PROMPT_STORAGE_KEY, 'true');
    this._recordPromptShown();

    try {
      // H16 FIX: Set up choice promise BEFORE dispatching prompt to prevent race
      // where user clicks before resolver is registered
      const choicePromise = this.waitForUserChoice();

      // Display custom install UI (you should implement this in your view)
      this.promptUser();

      // Wait for user decision
      const choice = await choicePromise;

      if (choice === 'accepted') {
        this.deferredPrompt.prompt();
        await this.deferredPrompt.userChoice;
        this.deferredPrompt = null;
        return true;
      } else {
        return false;
      }
    } catch (err) {
      logger.error('[InstallPromptService] Error showing install prompt:', err);
      return false;
    }
  }

  /**
   * Prompt user with custom UI - override this to show your own banner/modal
   */
  promptUser() {
    // H16 FIX: Use localized message from i18n
    const message =
      t('install_prompt.message') || 'Install Calisthenics Mastery for offline access!';

    // Dispatch event that views can listen to
    document.dispatchEvent(
      new CustomEvent('pwaInstallPrompt', {
        detail: { message },
      }),
    );
  }

  /**
   * Wait for user to accept or dismiss the prompt
   */
  waitForUserChoice() {
    return new Promise((resolve) => {
      // Set a timeout in case user never responds
      const timeout = setTimeout(() => {
        // Clear pending state and hide the banner so UI matches the result
        this.installChoiceResolver = null;
        this.installTimeout = null;
        const banner = document.getElementById('install-banner');
        if (banner) {
          banner.classList.remove('visible');
          banner.remove();
        }
        resolve('dismissed');
      }, 30000); // 30 second timeout

      // Store the resolver for the prompt to use
      this.installChoiceResolver = resolve;
      this.installTimeout = timeout;
    });
  }

  /**
   * Handle user's install choice
   */
  handleInstallChoice(choice) {
    if (this.installChoiceResolver) {
      clearTimeout(this.installTimeout);
      this.installChoiceResolver(choice);
      this.installChoiceResolver = null;
      this.installTimeout = null;
    }
  }

  /**
   * Track installation event for analytics
   */
  trackInstall() {
    const installData = {
      timestamp: Date.now(),
      platform: navigator.userAgentData?.platform || navigator.platform || 'unknown',
      userAgent: navigator.userAgent,
      url: window.location.href,
    };
    // H16 FIX: Use safe localStorage access
    this._safeSetItem(INSTALL_EVENT_STORAGE_KEY, JSON.stringify(installData));

    // Dispatch analytics event
    document.dispatchEvent(
      new CustomEvent('pwaInstallTrack', {
        detail: installData,
      }),
    );
  }

  /**
   * Get analytics data
   */
  _recordPromptShown() {
    try {
      const shown = Number(this._safeGetItem('pwa_install_prompt_count') || '0') + 1;
      this._safeSetItem('pwa_install_prompt_count', String(shown));
    } catch {
      // ignore storage errors
    }
  }

  getAnalytics() {
    const visitCount = this.visitCount;
    // H16 FIX: Use safe localStorage access and JSON parsing
    const installShown = this._safeGetItem(INSTALL_PROMPT_STORAGE_KEY) === 'true';
    const installEvent = this._safeGetItem(INSTALL_EVENT_STORAGE_KEY);
    const installed = this.isAppInstalled();
    const promptsShown = Number(this._safeGetItem('pwa_install_prompt_count') || '0');
    const installedFlag = installEvent ? 1 : 0;
    const conversionRate =
      promptsShown > 0 ? `${((installedFlag / promptsShown) * 100).toFixed(2)}%` : '0%';

    return {
      visitCount,
      installShown,
      promptsShown,
      installEvent: installEvent ? this._safeJsonParse(installEvent, null) : null,
      installed,
      conversionRate,
    };
  }

  /**
   * Check if app is installed (standalone mode)
   */
  isAppInstalled() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  /**
   * Reset install prompt state (for testing)
   */
  reset() {
    this.deferredPrompt = null;
    this.installShown = false;
    // H16 FIX: Use safe localStorage access
    try {
      localStorage.removeItem(INSTALL_PROMPT_STORAGE_KEY);
      localStorage.removeItem('pwa_visit_count');
      localStorage.removeItem('pwa_install_prompt_count');
    } catch (error) {
      logger.warn('[InstallPromptService] localStorage cleanup failed:', error);
    }
  }
}

// Export singleton instance
export const installPromptService = new InstallPromptService();

// Export for direct use in views
export default installPromptService;
