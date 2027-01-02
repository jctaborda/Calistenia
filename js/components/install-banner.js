/**
 * InstallBanner - Displays a banner prompting users to install the PWA
 */

import { t } from '../i18n.js';
import { installPromptService } from '../services/install-prompt-service.js';

/**
 * Render install banner HTML
 * @deprecated This function is only used internally by showInstallBanner. Kept for potential external use.
 */
export function renderInstallBanner() {
  return `
    <div id="install-banner" class="install-banner">
      <div class="install-banner-content">
        <span class="install-banner-icon">📲</span>
        <div class="install-banner-text">
          <strong>${t('install_banner.title')}</strong>
          <p>${t('install_banner.description')}</p>
        </div>
        <div class="install-banner-actions">
          <button id="install-banner-install" class="btn btn-primary btn-sm">
            ${t('install_banner.install')}
          </button>
          <button id="install-banner-dismiss" class="btn btn-secondary btn-sm">
            ${t('install_banner.later')}
          </button>
        </div>
      </div>
    </div>
  `;
}

// Cache version for install banner dismissal
const INSTALL_BANNER_VERSION = '1.0.0';
const INSTALL_BANNER_DISMISSED_KEY = 'pwa_install_banner_dismissed';

/**
 * Check if install banner was dismissed for current version
 * @returns {boolean}
 */
function isBannerDismissedForVersion() {
  // R-20 FIX: Guard localStorage access with try-catch for restricted storage environments
  try {
    const dismissed = localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY);
    if (!dismissed) return false;

    const data = JSON.parse(dismissed);
    return data.version === INSTALL_BANNER_VERSION;
  } catch (e) {
    // If localStorage is unavailable or JSON is corrupted, assume not dismissed
    return false;
  }
}

/**
 * Mark install banner as dismissed for current version
 */
function markBannerDismissed() {
  // R-20 FIX: Guard localStorage access with try-catch for restricted storage environments
  try {
    localStorage.setItem(
      INSTALL_BANNER_DISMISSED_KEY,
      JSON.stringify({
        version: INSTALL_BANNER_VERSION,
        timestamp: Date.now(),
      }),
    );
  } catch (e) {
    // If localStorage is unavailable, silently fail (banner will show again)
    console.warn('Could not save install banner dismissal:', e);
  }
}

/**
 * Show the install banner
 * @deprecated This function is only used internally via the pwaInstallPrompt event listener. Kept for potential external use.
 */
export function showInstallBanner() {
  // Check if app is already installed
  if (installPromptService.isAppInstalled()) {
    return;
  }

  // Check if banner was dismissed for this version
  if (isBannerDismissedForVersion()) {
    return;
  }

  // M19 FIX: Bail if banner already exists (prevent duplicates)
  if (document.getElementById('install-banner')) {
    return;
  }

  // Create and append banner to DOM
  const banner = document.createElement('div');
  banner.innerHTML = renderInstallBanner();
  const bannerEl = banner.firstElementChild;

  // Add to body
  document.body.appendChild(bannerEl);

  // Show banner (add visible class)
  requestAnimationFrame(() => {
    bannerEl.classList.add('visible');
  });

  // Store previous focus to restore when banner is dismissed
  const previousFocus = document.activeElement;

  // Wire up install button
  const installBtn = bannerEl.querySelector('#install-banner-install');
  if (installBtn) {
    installBtn.addEventListener('click', () => {
      // Hide banner
      bannerEl.classList.remove('visible');
      setTimeout(() => bannerEl.remove(), 300);

      // Mark as dismissed for this version
      markBannerDismissed();

      // Restore focus
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }

      // Accept the prompt so the service triggers the native OS dialog
      installPromptService.handleInstallChoice('accepted');
    });
  }

  // Wire up dismiss button
  const dismissBtn = bannerEl.querySelector('#install-banner-dismiss');
  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      // Hide banner
      bannerEl.classList.remove('visible');
      setTimeout(() => bannerEl.remove(), 300);

      // Mark as dismissed for this version
      markBannerDismissed();

      // Restore focus
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }

      // Notify the pending prompt so it resolves instead of timing out
      installPromptService.handleInstallChoice('dismissed');
    });
  }
}

/**
 * Hide the install banner
 * @deprecated This function is not used externally. Kept for potential external use.
 */
export function hideInstallBanner() {
  const banner = document.getElementById('install-banner');
  if (banner) {
    banner.classList.remove('visible');
    setTimeout(() => banner.remove(), 300);
  }
}

// Listen for custom install prompt event
document.addEventListener('pwaInstallPrompt', () => {
  showInstallBanner();
});
