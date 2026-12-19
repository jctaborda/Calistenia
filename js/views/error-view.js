import { renderHeader } from '../components/header.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../utils/html-helpers.js';

/**
 * Render error view
 * @returns {string} HTML string for error view
 */
export function renderErrorView(message = t('error.default_message')) {
  return (
    renderHeader() +
    `
    <div class="card error-view">
      <div class="error-icon">⚠️</div>
      <h1>${t('error.title')}</h1>
      <p class="error-message">${escapeHtml(message)}</p>
      <button class="btn" data-nav="#home">${t('error.go_home')}</button>
    </div>
  `
  );
}

// Export for error handling

// Named + default export for maximum flexibility (Pattern 3)
export default { render: renderErrorView };
