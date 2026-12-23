import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Design tokens sit at the top of the file. The rules start at the universal selector.
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const start = css.indexOf('*, *::before');
const [tokens, rules] = [css.slice(0, start), css.slice(start)];

test('rules take every colour from a token', () => {
  const literal = /#[0-9a-f]{3,8}\b(?=[^{}]*[;}])|\b(?:rgb|hsl|oklch|color-mix)a?\(|[:\s](?:white|black|red|green|blue|gr[ae]y|yellow|orange|purple|pink)(?=[\s;}])/gi;
  assert.deepEqual(rules.match(literal) ?? [], []);
});

test('rules take every font size from a token', () => {
  assert.deepEqual(rules.match(/font(-size)?:[^;}]*\d(px|r?em)[^;}]*/g) ?? [], []);
});

test('gaps, padding, margins and offsets are whole art pixels', () => {
  const lengths = [...rules.matchAll(/(?:gap|padding[\w-]*|margin[\w-]*|outline-offset|translate|inset|top|right|bottom|left): ?([^;}]*)/g)];
  assert.ok(lengths.length > 20);
  const off = lengths.filter(([, value]) => [...value.matchAll(/(\d+)px/g)].some(([, px]) => px % 4));
  assert.deepEqual(off.map(([declaration]) => declaration), []);
});

test('every token is defined and used', () => {
  const defined = new Set([...tokens.matchAll(/(--[\w-]+):/g)].map(([, name]) => name));
  const used = new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => name));
  assert.deepEqual([...used].filter((name) => !defined.has(name)), []);
  assert.deepEqual([...defined].filter((name) => !used.has(name)), []);
});
