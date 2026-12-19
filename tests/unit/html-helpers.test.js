import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../../js/utils/html-helpers.js';

describe('escapeHtml', () => {
  it('escapes HTML-sensitive characters including quotes', () => {
    expect(escapeHtml('<a href="x" title=\'y\'>&</a>')).toBe(
      '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;'
    );
  });

  it('preserves falsy non-null values such as 0 and false', () => {
    expect(escapeHtml(0)).toBe('0');
    expect(escapeHtml(false)).toBe('false');
  });

  it('returns an empty string for null and undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});
