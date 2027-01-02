// js/utils/html-helpers.js - HTML escaping utilities

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\'': '&#39;',
};

/**
 * Escape HTML to prevent XSS attacks.
 *
 * Escapes `&`, `<`, `>`, `"` and `'` so the result is safe in both text and
 * quoted-attribute contexts. Falsy values such as `0` and `false` are
 * preserved instead of being turned into an empty string.
 *
 * @param {*} text - Value to escape
 * @returns {string} Escaped HTML string
 */
export function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);
}
