// Theme bootstrap script - runs before page render to prevent FOUC
// Moved from inline script in index.html to improve CSP security
(function () {
  const savedTheme = localStorage.getItem('theme') || 'system';
  const root = document.documentElement;

  // Handle 'system' preference using matchMedia
  let isDark;
  if (savedTheme === 'system') {
    isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  } else {
    isDark = savedTheme === 'dark';
  }

  if (isDark) {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
  }
})();
