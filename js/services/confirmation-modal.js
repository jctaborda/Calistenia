// Confirmation modal service - replaces browser confirm() with a styled modal
// Used by SW update prompts and other confirmation flows

import { ValidationService } from './validation.js';
import { t } from '../i18n.js';

let activeFinish = null;

/**
 * Show a confirmation modal
 * @param {string} message - Confirmation message
 * @returns {Promise<boolean>} Resolves true if confirmed, false if cancelled
 */
export function showConfirmation(message) {
  return new Promise((resolve) => {
    // Never stack modals: closing a previous one resolves its promise as false
    if (activeFinish) {
      activeFinish(false);
    }

    const previousFocus = document.activeElement;

    const overlay = document.createElement('div');
    overlay.className = 'confirm-modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'confirm-modal-title');
    const escapedMessage = ValidationService.sanitizeText(message);
    overlay.innerHTML = `
      <div class="confirm-modal-content">
        <h2 id="confirm-modal-title">${t('common.confirm')}</h2>
        <p>${escapedMessage}</p>
        <div class="confirm-modal-actions">
          <button class="btn btn-secondary confirm-cancel">${t('common.cancel')}</button>
          <button class="btn btn-danger confirm-ok">${t('common.confirm')}</button>
        </div>
      </div>
    `;

    const cancelBtn = overlay.querySelector('.confirm-cancel');
    const okBtn = overlay.querySelector('.confirm-ok');

    let settled = false;
    let teardownObserver = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;

      document.removeEventListener('keydown', onKeydown);
      if (teardownObserver) {
        teardownObserver.disconnect();
        teardownObserver = null;
      }

      overlay.remove();
      activeFinish = null;

      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }

      resolve(result);
    };

    const onKeydown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    };
    document.addEventListener('keydown', onKeydown);

    cancelBtn.addEventListener('click', () => finish(false));
    okBtn.addEventListener('click', () => finish(true));

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        finish(false);
      }
    });

    // Resolve as false if the overlay is removed by anything other than
    // finish() (e.g. full-DOM teardown), so callers never hang forever.
    teardownObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.removedNodes) {
          if (node === overlay || (node.contains && node.contains(overlay))) {
            finish(false);
            return;
          }
        }
      }
    });
    teardownObserver.observe(document.body, { childList: true, subtree: true });

    document.body.appendChild(overlay);
    activeFinish = finish;

    okBtn.focus();
  });
}
