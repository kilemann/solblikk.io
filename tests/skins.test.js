// Skins: valg, standard og lesbarhet (WCAG-kontrast for tekst) i hvert skin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKINS, DEFAULT_SKIN, isSkin, skinOrDefault, applySkin } from '../js/skins.js';

const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

/** Fargene i skinet: :root for mørk, ellers :root[data-skin="…"]. */
function tokens(id) {
  const re = id === 'dark' ? /:root \{([\s\S]*?)\n\}/ : new RegExp(`:root\\[data-skin="${id}"\\] \\{([\\s\\S]*?)\\}`);
  const m = css.match(re);
  assert.ok(m, `fant ikke skinet ${id} i css`);
  return Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((x) => [x[1], x[2]]));
}
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('fire skins, Mørk er standard', () => {
  assert.deepEqual(SKINS.map((s) => s.id), ['dark', 'light', 'himmel', 'solnedgang']);
  assert.equal(DEFAULT_SKIN, 'dark');
  assert.equal(skinOrDefault('finnesikke'), 'dark');
  assert.equal(skinOrDefault(null), 'dark');
  assert.equal(skinOrDefault('light'), 'light');
  assert.ok(isSkin('himmel') && !isSkin('rainbow'));
});

test('alle skins definerer alle fargene', () => {
  const need = ['night', 'panel', 'panel-2', 'line', 'text', 'muted', 'sun', 'on-sun', 'summer', 'winter', 'terrain', 'danger'];
  for (const s of SKINS) {
    const t = tokens(s.id);
    for (const k of need) assert.match(t[k] ?? '', /^#[0-9a-fA-F]{6}$/, `${s.id}: mangler --${k}`);
  }
});

test('kontrast: tekst er lesbar (minst 4,5:1) i alle skins', () => {
  const pairs = [['text', 'panel'], ['text', 'night'], ['muted', 'panel'], ['muted', 'night'], ['sun', 'panel'],
    ['on-sun', 'sun'], ['summer', 'panel'], ['terrain', 'panel'], ['text', 'panel-2'], ['muted', 'panel-2']];
  for (const s of SKINS) {
    const t = tokens(s.id);
    for (const [fg, bg] of pairs) {
      const c = contrast(t[fg], t[bg]);
      assert.ok(c >= 4.5, `${s.id}: ${fg} på ${bg} har kontrast ${c.toFixed(2)}`);
    }
  }
});

test('skin-fargen i index.html (før første tegning) er lik fargene i skins.js', () => {
  for (const s of SKINS) assert.ok(html.includes(`${s.id}: "${s.theme}"`), `${s.id} ${s.theme}`);
});

test('applySkin: setter data-skin og theme-color', () => {
  const attrs = {}, meta = {};
  const doc = {
    documentElement: { setAttribute: (k, v) => { attrs[k] = v; } },
    querySelector: () => ({ setAttribute: (k, v) => { meta[k] = v; } }),
  };
  assert.equal(applySkin('himmel', doc).id, 'himmel');
  assert.equal(attrs['data-skin'], 'himmel');
  assert.equal(meta.content, '#CBE6FA');
  assert.equal(applySkin('ukjent', doc).id, 'dark');
  assert.equal(attrs['data-skin'], 'dark');
});
