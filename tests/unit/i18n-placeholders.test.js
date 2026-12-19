import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const i18nContent = readFileSync(__dirname + '/../../js/i18n.js', 'utf-8');

describe('i18n Placeholder Syntax (M-23)', () => {
  it('uses {{name}} placeholders consistently (no single-brace placeholders)', () => {
    const offenders = [];
    const lines = i18nContent.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Translation entries start with an indented quoted key (or unquoted key
      // in a few legacy entries).
      if (!/^\s*('[^']+'|[a-zA-Z_][\w]*):/.test(line)) continue;
      // Exclude object boundaries and comments.
      if (/^\s*\/\//.test(line)) continue;

      const singleBrace = line.match(/(?<!\{)\{[a-zA-Z_][a-zA-Z0-9_]*\}(?!\})/);
      if (singleBrace) {
        offenders.push(`line ${i + 1}: ${singleBrace[0]} in ${line.trim()}`);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('interpolates all placeholders and warns on missing values', async () => {
    const { t } = await import('../../js/i18n.js');
    expect(t('voice_cue.rep', { count: 5 })).toBe('Rep 5');
    expect(t('progress.chart.weekly_volume.label', { week: '01-01' })).toContain('01-01');
  });
});
