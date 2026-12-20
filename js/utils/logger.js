// Debug logging utility - LOW-006 FIX
// Controls console output in production vs development

// M-18: Enhanced host detection for IPv6 and other local hosts
function isDevelopmentHost() {
  const hostname = window.location.hostname;
  
  // Check for localhost variants
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return true;
  }
  
  // M-18: Check for IPv6 localhost [::1]
  if (hostname === '[::1]' || hostname === '::1') {
    return true;
  }
  
  // Check for .local domains (mDNS)
  if (hostname.endsWith('.local')) {
    return true;
  }
  
  // Check for private IP ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  const privateIPPatterns = [
    /^192\.168\./,
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  ];
  
  return privateIPPatterns.some(pattern => pattern.test(hostname));
}

const isDevelopment = isDevelopmentHost();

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
