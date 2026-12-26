import { t, getLocale, getAvailableLocales } from '../i18n.js';

/**
 * Render header component
 * @returns {string} HTML string for header component
 */
export function renderHeader() {
  const isDarkMode = document.documentElement.classList.contains('dark');
  const locale = getLocale();
  const locales = getAvailableLocales();
  const nextLocale =
    locales[(locales.findIndex((l) => l.code === locale) + 1) % locales.length].code;

  // Get current route for aria-current
  const currentHash = window.location.hash || '#home';

  // Dynamic theme toggle label based on current state
  const themeLabel = isDarkMode 
    ? t('header.dark_mode_on') 
    : t('header.dark_mode_off');

  return `
    <header id="app-header">
      <div class="flex-container">
        <span class="logo-icon" role="img" aria-label="${t('header.logo')}">💪</span>
        <h2 class="app-title">${t('app.title')}</h2>
        <div class="header-controls">
          <button id="theme-toggle" class="theme-toggle" aria-label="${themeLabel}" aria-pressed="${isDarkMode}">
            <span class="icon">${isDarkMode ? t('theme.light') : t('theme.dark')}</span>
          </button>
          <button id="locale-toggle" class="locale-toggle" aria-label="${t('header.toggle_language')}" lang="${locale}">
            <span class="icon">🌐 ${locale.toUpperCase()} → ${nextLocale.toUpperCase()}</span>
          </button>
        </div>
      </div>
      <nav class="flex-container" aria-label="${t('header.main_navigation')}">
        <a href="#home" ${currentHash === '#home' ? 'aria-current="page"' : ''}>${t('nav.home')}</a>
        <a href="#routines" ${currentHash === '#routines' ? 'aria-current="page"' : ''}>${t('nav.routines')}</a>
        <a href="#exercises" ${currentHash === '#exercises' ? 'aria-current="page"' : ''}>${t('nav.exercises')}</a>
        <a href="#skill-modules" ${currentHash === '#skill-modules' ? 'aria-current="page"' : ''}>${t('nav.skills')}</a>
        <a href="#progress" ${currentHash === '#progress' ? 'aria-current="page"' : ''}>${t('nav.progress')}</a>
        <a href="#profile" ${currentHash === '#profile' ? 'aria-current="page"' : ''}>${t('nav.profile')}</a>
        <a href="#settings" ${currentHash === '#settings' ? 'aria-current="page"' : ''}>${t('nav.settings')}</a>
      </nav>
    </header>
  `;
}

// Export for maximum flexibility
export default { render: renderHeader };
