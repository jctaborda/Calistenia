/**
 * UpdateBanner - Displays a banner prompting users to reload when a new version is available
 */

import { t } from '../i18n.js';

/**
 * Show the update banner
 */
export function showUpdateBanner() {
  // Check if banner already exists
  if (document.getElementById('update-banner')) {
    return;
  }

  // Create and append banner to DOM
  const banner = document.createElement('div');
  banner.id = 'update-banner';
  banner.className = 'update-banner';
  banner.setAttribute('role', 'alert');
  banner.setAttribute('aria-live', 'polite');
  
  banner.innerHTML = `
    <div class="update-banner-content">
      <span class="update-banner-icon">🔄</span>
      <div class="update-banner-text">
        <strong>${t('update_banner.title')}</strong>
        <p>${t('update_banner.description')}</p>
      </div>
      <div class="update-banner-actions">
        <button id="update-banner-later" class="btn btn-secondary btn-sm">
          ${t('update_banner.later')}
        </button>
        <button id="update-banner-reload" class="btn btn-primary btn-sm">
          ${t('update_banner.reload')}
        </button>
      </div>
    </div>
  `;

  // Add to body
  document.body.appendChild(banner);

  // Show banner (add visible class)
  requestAnimationFrame(() => {
    banner.classList.add('visible');
  });

  // Wire up reload button
  const reloadBtn = banner.querySelector('#update-banner-reload');
  if (reloadBtn) {
    reloadBtn.addEventListener('click', () => {
      // Reload the page immediately
      window.location.reload();
    });
  }

  // Wire up later button
  const laterBtn = banner.querySelector('#update-banner-later');
  if (laterBtn) {
    laterBtn.addEventListener('click', () => {
      hideUpdateBanner();
    });
  }
}

/**
 * Hide the update banner
 */
export function hideUpdateBanner() {
  const banner = document.getElementById('update-banner');
  if (banner) {
    banner.classList.remove('visible');
    setTimeout(() => banner.remove(), 300);
  }
}

/**
 * Setup Service Worker update listeners
 */
export function setupSWUpdateListeners() {
  if ('serviceWorker' in navigator) {
    // Listen for updates
    navigator.serviceWorker.addEventListener('updatefound', () => {
      const newWorker = navigator.serviceWorker.controller;
      if (newWorker) {
        // New service worker found, show update banner
        showUpdateBanner();
      }
    });

    // Listen for messages from service worker
    navigator.serviceWorker.addEventListener('message', (event) => {
      // Handle message from SW if needed
      if (event.data?.type === 'UPDATE_AVAILABLE') {
        showUpdateBanner();
      }
    });
  }
}
