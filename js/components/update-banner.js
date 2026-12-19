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
function watchInstallingWorker(worker) {
  if (!worker) return;
  const handleStateChange = () => {
    // Show the banner only once the new worker is installed and an existing
    // controller is active (i.e. this is an update, not a first install).
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      showUpdateBanner();
    }
  };
  if (worker.state === 'installed') {
    handleStateChange();
  } else {
    worker.addEventListener('statechange', handleStateChange);
  }
}

function watchRegistration(registration) {
  if (!registration) return;

  // A waiting worker may already exist from a previous visit.
  if (registration.waiting && navigator.serviceWorker.controller) {
    showUpdateBanner();
  }

  registration.addEventListener('updatefound', () => {
    watchInstallingWorker(registration.installing);
  });

  // Handle the case where a worker is already installing when attached.
  if (registration.installing) {
    watchInstallingWorker(registration.installing);
  }
}

export function setupSWUpdateListeners() {
  if ('serviceWorker' in navigator) {
    // Listen for the active registration's update lifecycle. `updatefound`
    // fires on the ServiceWorkerRegistration, not on navigator.serviceWorker.
    navigator.serviceWorker.ready.then(watchRegistration).catch(() => {});

    // Listen for messages from service worker
    navigator.serviceWorker.addEventListener('message', (event) => {
      // Handle message from SW if needed
      if (event.data?.type === 'UPDATE_AVAILABLE') {
        showUpdateBanner();
      }
    });
  }
}
