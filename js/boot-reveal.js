/**
 * Boot Reveal Script
 * Handles app readiness and removes the loading class from body
 * This is a classic script (not module) loaded before main.js
 */

// Remove loading class when app signals readiness
window.addEventListener('appReady', function () {
  document.body.classList.remove('loading');
});

// Fallback: remove loading class on page load if app is ready
window.addEventListener('load', function () {
  if (window.appReady) {
    document.body.classList.remove('loading');
  }
});

// Timeout fallback: remove loading class after 15 seconds to prevent indefinitely hidden app
setTimeout(function () {
  if (document.body.classList.contains('loading')) {
    document.body.classList.remove('loading');
  }
}, 15000);
