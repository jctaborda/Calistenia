// Shared theme resolution/application helpers.
// The inline pre-paint script in index.html mirrors this logic so the correct
// theme is applied before the module graph loads (avoiding a flash).

export function resolveTheme(preference = 'light') {
  const theme = preference || 'light';
  if (theme === 'system') {
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }
  return theme === 'dark' ? 'dark' : 'light';
}

/**
 * Apply a theme preference ('light' | 'dark' | 'system') to the document and
 * persist the original preference in localStorage.
 */
export function applyTheme(preference = 'light') {
  if (typeof document === 'undefined') return;
  const theme = preference || 'light';
  const isDark = resolveTheme(theme) === 'dark';
  const root = document.documentElement;

  root.setAttribute('data-theme', isDark ? 'dark' : 'light');
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  // Save the ORIGINAL selection ('system'/'dark'/'light'), not the resolved value.
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // ignore storage errors
  }
}
