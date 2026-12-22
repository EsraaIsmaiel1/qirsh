import fs from 'fs';
import path from 'path';

import { AR } from '../ar';

const ROOT = path.join(__dirname, '..', '..', '..');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    // i18n itself only has example calls in its comments.
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'i18n' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

// Every t('...') / t("...") with a literal first argument, across src and app.
const CALL = /\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;

function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const file of [...sourceFiles(path.join(ROOT, 'src')), ...sourceFiles(path.join(ROOT, 'app'))]) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(CALL)) {
      // Undo JS escapes so the key matches the runtime string.
      const key = m[2].replace(/\\(['"\\])/g, '$1');
      keys.set(key, path.relative(ROOT, file));
    }
  }
  return keys;
}

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('Arabic translations', () => {
  const keys = usedKeys();

  it('finds the t() calls', () => {
    expect(keys.size).toBeGreaterThan(50);
  });

  it('has an Arabic line for every t() call', () => {
    const missing = [...keys].filter(([k]) => !(k in AR)).map(([k, f]) => `${f}: ${k}`);
    expect(missing).toEqual([]);
  });

  it('keeps every {placeholder}', () => {
    const broken = Object.entries(AR)
      .filter(([en, ar]) => placeholders(en) !== placeholders(ar))
      .map(([en]) => en);
    expect(broken).toEqual([]);
  });

  it('has no unused Arabic lines', () => {
    const unused = Object.keys(AR).filter((k) => !keys.has(k));
    expect(unused).toEqual([]);
  });
});
