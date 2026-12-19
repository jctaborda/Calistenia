import { TOAST_TIMEOUTS } from '../constants.js';
import { t } from '../i18n.js';

// Default timeouts by type (in ms)
const DEFAULT_TIMEOUTS = TOAST_TIMEOUTS;
const MAX_VISIBLE_TOASTS = 3;

/**
 * Active toasts (oldest first) and queued toasts waiting for a slot.
 * Each active entry: { element, timeoutId }
 */
const activeToasts = [];
const pendingQueue = [];

function getContainer() {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    document.body.appendChild(container);
  }
  return container;
}

function removeToast(entry) {
  if (!entry) return;
  if (entry.timeoutId) {
    clearTimeout(entry.timeoutId);
    entry.timeoutId = null;
  }
  const index = activeToasts.indexOf(entry);
  if (index !== -1) {
    activeToasts.splice(index, 1);
  }
  if (entry.element?.parentNode) {
    entry.element.remove();
  }
  // Show the next queued toast, if any
  while (activeToasts.length < MAX_VISIBLE_TOASTS && pendingQueue.length > 0) {
    const next = pendingQueue.shift();
    displayToast(next.message, next.type, next.options);
  }
}

function getDismissLabel() {
  try {
    if (typeof t === 'function') {
      return t('toast.dismiss') || 'Dismiss';
    }
  } catch {
    // i18n may be partially mocked in tests
  }
  return 'Dismiss';
}

function displayToast(message, type, options) {
  const container = getContainer();

  const toast = document.createElement('div');
  toast.className = `app-toast toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const span = document.createElement('span');
  span.textContent = message;
  toast.appendChild(span);

  // Optional action button (e.g. "Go to Profile" for quota errors)
  if (options.action && typeof options.action.onClick === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'app-toast__action';
    actionBtn.textContent = options.action.label || '';
    actionBtn.addEventListener('click', () => {
      options.action.onClick();
      removeToast(entry);
    });
    toast.appendChild(actionBtn);
  }

  // Accessible dismiss affordance
  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'app-toast__dismiss';
  dismissBtn.setAttribute('aria-label', getDismissLabel());
  dismissBtn.textContent = '×';
  toast.appendChild(dismissBtn);

  container.appendChild(toast);

  const entry = { element: toast, timeoutId: null };
  activeToasts.push(entry);

  dismissBtn.addEventListener('click', () => removeToast(entry));

  const duration = options.duration ?? DEFAULT_TIMEOUTS[type] ?? DEFAULT_TIMEOUTS.info;
  entry.timeoutId = setTimeout(() => removeToast(entry), duration);
}

/**
 * Show a toast notification. Up to three toasts are visible at once; any
 * additional notifications are queued and shown as slots free up.
 * @param {string} message - The message to display
 * @param {string} type - Toast type: 'info', 'success', 'warning', 'error'
 * @param {number|{duration?: number, action?: {label: string, onClick: Function}}} [options]
 *   Optional custom duration in ms, or an options object.
 */
export function show(message, type = 'info', options = {}) {
  const normalizedOptions =
    typeof options === 'number'
      ? { duration: options }
      : options && typeof options === 'object'
        ? options
        : {};

  if (activeToasts.length >= MAX_VISIBLE_TOASTS) {
    pendingQueue.push({ message, type, options: normalizedOptions });
    return;
  }

  displayToast(message, type, normalizedOptions);
}

/**
 * Remove all visible and queued toasts (used by tests/route cleanup).
 */
export function clearToasts() {
  pendingQueue.length = 0;
  while (activeToasts.length > 0) {
    const entry = activeToasts[activeToasts.length - 1];
    removeToast(entry);
  }
}
