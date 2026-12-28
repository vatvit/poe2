import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kb = JSON.parse(readFileSync(new URL('../../tools/tree/kb/lines.json', import.meta.url), 'utf8'));

test('every stat line that names Rage is in the rage row, unless it is a downside', () => {
  const named = Object.entries(kb.lines).filter(([line]) => /\bRage\b/.test(line));
  assert.ok(named.length > 0);
  const missing = named.filter(([, v]) => !v.effect.includes('rage') && !v.effect.includes('downside'));
  assert.deepEqual(missing.map(([line]) => line), []);
});

test('only lines that name Rage are in the rage row (not Mirage, Average)', () => {
  const wrong = Object.entries(kb.lines).filter(([line, v]) => v.effect.includes('rage') && !/\bRage\b/.test(line));
  assert.deepEqual(wrong.map(([line]) => line), []);
});
