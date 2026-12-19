// Debug logging utility - LOW-006 FIX
// Controls console output in production vs development

const isDevelopment = ['localhost', '127.0.0.1'].includes(window.location.hostname);

// Allow manual override via localStorage
const debugOverride = localStorage.getItem('debug');
const debugEnabled = debugOverride !== null ? debugOverride === 'true' : isDevelopment;

export const logger = {
  log: (...args) => {
    if (debugEnabled) console.log(...args);
  },

  warn: (...args) => {
    if (debugEnabled) console.warn(...args);
  },

  error: (...args) => {
    // Always log errors, even in production
    console.error(...args);
  },

  info: (...args) => {
    if (debugEnabled) console.info(...args);
  },

  debug: (...args) => {
    if (debugEnabled) console.debug(...args);
  },
};

// Helper to toggle debug mode
export function setDebugMode(enabled) {
  localStorage.setItem('debug', enabled ? 'true' : 'false');
  window.location.reload();
}

// Expose to window for debugging
if (typeof window !== 'undefined') {
  window.logger = logger;
  window.setDebugMode = setDebugMode;
}
