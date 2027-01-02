/**
 * UpdateBanner - Displays a banner prompting users to reload when a new version is available
 */

import { t } from '../i18n.js';
import { escapeHtml } from '../utils/html-helpers.js';

let waitingWorker = null;
let updateRequested = false;
let reloaded = false;

function reloadPageOnce() {
  if (reloaded) return;
  reloaded = true;
  window.location.reload();
}

/**
 * Ask the waiting worker to activate, then reload once it takes control.
 */
function activateWaitingWorker() {
  if (updateRequested) return;
  updateRequested = true;

  const sendSkipWaiting = (worker) => {
    if (!worker) {
      reloadPageOnce();
      return;
    }
    worker.postMessage({ type: 'SKIP_WAITING' });
    // Fallback in case controllerchange is not delivered.
    setTimeout(reloadPageOnce, 3000);
  };

  if (waitingWorker) {
    sendSkipWaiting(waitingWorker);
    return;
  }

  if (navigator.serviceWorker?.getRegistration) {
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        const worker = registration?.waiting;
        if (worker) waitingWorker = worker;
        sendSkipWaiting(worker);
      })
      .catch(() => reloadPageOnce());
  } else {
    reloadPageOnce();
  }
}

/**
 * Show the update banner
 * @deprecated This function is only used internally by setupSWUpdateListeners. Kept for potential external use.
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
        <strong>${escapeHtml(t('update_banner.title'))}</strong>
        <p>${escapeHtml(t('update_banner.description'))}</p>
      </div>
      <div class="update-banner-actions">
        <button id="update-banner-later" class="btn btn-secondary btn-sm">
          ${escapeHtml(t('update_banner.later'))}
        </button>
        <button id="update-banner-reload" class="btn btn-primary btn-sm">
          ${escapeHtml(t('update_banner.reload'))}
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
      activateWaitingWorker();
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
 * @deprecated This function is only used internally by showUpdateBanner. Kept for potential external use.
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
      waitingWorker = worker;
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
    waitingWorker = registration.waiting;
    showUpdateBanner();
  }

  registration.addEventListener('updatefound', () => {
    watchInstallingWorker(registration.installing);
    if (registration.waiting && navigator.serviceWorker.controller) {
      waitingWorker = registration.waiting;
      showUpdateBanner();
    }
  });

  // Handle the case where a worker is already installing when attached.
  if (registration.installing) {
    watchInstallingWorker(registration.installing);
  }
}

export function setupSWUpdateListeners() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateRequested) reloadPageOnce();
    });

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
