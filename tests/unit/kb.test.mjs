// Views built from the stat-line knowledge base (docs/tools/tree-facets.md#whole-tree-knowledge-base-stat-lines-poe2-011--poe2-012).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildAnswer, defaultSelection, filterView, lineTemplate } from '../../tools/tree/facets.mjs';
import { kbUrl } from '../../tools/tree/source.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../fixtures/${f}`, import.meta.url)));
const tree = read('tree-mini.json'), kb = read('kb-mini.json'), view = read('answer-kb.json');
const r = buildAnswer(tree, view, kb);
const ids = (nodes) => nodes.map((n) => n.id).sort();
const sel = (who, effect, colourBy = 'effect') => ({ colourBy, ticks: { who, effect } });

test('lineTemplate: a cleaned stat line with every number as #', () => {
  assert.equal(lineTemplate(' Minions deal 10% more Damage '), 'Minions deal #% more Damage');
  assert.equal(lineTemplate('+1.5% to Critical Hit Chance'), '+#% to Critical Hit Chance');
});

test('a KB view holds every passive with stats (not unreleased ascendancies), one classification per stat line', () => {
  assert.deepEqual(ids(r.nodes), ['10', '11', '12', '20', '30', '31', '40', '42']);          // 21: unreleased Huntress1, not drawn
  assert.deepEqual(r.facets.map((f) => [f.key, f.entries.map((e) => e.key)]), [
    ['who', ['you', 'minions', 'totems', 'allies', '?']],
    ['effect', ['damage', 'physical', 'life', 'other', '?']],
  ]);
  const n12 = r.nodes.find((n) => n.id === '12');
  assert.deepEqual(n12.lines, [{ who: ['minions'], effect: ['damage'] }, { who: ['minions'], effect: ['life'] }]);
  assert.deepEqual(n12.keys, { who: ['minions'], effect: ['damage', 'life'] });
  assert.deepEqual(r.problems, []);
});

test('a line missing from the KB makes its passive Not classified (?), shown by default', () => {
  const n42 = r.nodes.find((n) => n.id === '42');
  assert.deepEqual(n42.lines, [{ who: ['?'], effect: ['?'] }]);
  assert.ok(ids(filterView(r, defaultSelection(r)).shown).includes('42'));
  assert.deepEqual(r.facets[0].entries.at(-1).key, '?');                     // added to every facet
});

test('the filter matches per line: "my life" does not show a minion-life passive with a line for me', () => {
  assert.deepEqual(ids(filterView(r, sel(['minions'], ['life'])).shown), ['11', '12', '20']);
  assert.deepEqual(ids(filterView(r, sel(['you'], ['damage'])).shown), ['31']);
  assert.deepEqual(ids(filterView(r, sel(['you'], ['life'])).shown), []);
  assert.deepEqual(ids(filterView(r, sel(['totems'], ['damage', 'life'])).shown), ['30']);
  // Pack Leader with a minion-damage line and a my-life line: neither "minions + life" nor "me + damage"
  const mixed = structuredClone(kb);
  mixed.lines['Companions have #% increased maximum Life'].who = ['you'];
  const m = buildAnswer(tree, view, mixed);
  assert.ok(!ids(filterView(m, sel(['minions'], ['life'])).shown).includes('12'));
  assert.ok(!ids(filterView(m, sel(['you'], ['damage'])).shown).includes('12'));
  assert.ok(ids(filterView(m, sel(['you'], ['life'])).shown).includes('12'));
});

test('colour: the first ticked value in the facet order among the matching lines', () => {
  const v = filterView(r, sel(['minions'], ['damage', 'life']));
  assert.equal(v.colours.get('12'), '#ff9a8a');                               // damage before life
  assert.equal(filterView(r, sel(['minions'], ['life'])).colours.get('12'), '#ff3b5c');
  assert.equal(filterView(r, sel(['minions', 'you'], ['damage'], 'who')).colours.get('31'), '#ffd84d');
});

test('counts: passives with a line in that value which passes the other facets; sections by colour', () => {
  const v = filterView(r, sel(['minions'], ['damage', 'physical', 'life']));
  assert.deepEqual(v.counts.effect, { damage: 3, physical: 0, life: 3, other: 0, '?': 0 });
  assert.deepEqual(v.counts.who, { you: 1, minions: 5, totems: 1, allies: 1, '?': 0 });
  assert.deepEqual(v.sections.map((s) => [s.entry.key, ids(s.nodes)]), [['damage', ['10', '12', '30']], ['life', ['11', '20']]]);
});

test('preview marks the passives that have a matching line for the hovered value', () => {
  const v = filterView(r, sel(['minions'], ['damage']), { facet: 'effect', entry: 'life' });
  assert.deepEqual([...v.marked].sort(), ['11', '12', '20']);
});

test('problems: a KB value that is not declared, a colourBy that is not a facet', () => {
  const bad = structuredClone(kb);
  bad.lines['+# to Strength'].effect = ['strength'];
  assert.deepEqual(buildAnswer(tree, { ...view, colourBy: 'nope' }, bad).problems.sort(),
    ['colourBy "nope" is not a facet', 'kb line "+# to Strength": effect value "strength" is not declared']);
});

test('kbUrl accepts names only; the shipped view and KB exist', () => {
  assert.equal(kbUrl('lines'), './kb/lines.json');
  for (const bad of ['../x', 'a/b', '']) assert.throws(() => kbUrl(bad), bad);
  assert.ok(existsSync(new URL('../../tools/tree/kb/lines.json', import.meta.url)));
});
