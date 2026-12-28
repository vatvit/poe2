// The filter page's core: the stat-line knowledge base, nested values, filter (docs/tools/tree-facets.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildView, collapseRows, emptySelection, filterView, lineTemplate, rowState, selectionFromUrl, selectionToUrl, tickRow }
  from '../../tools/tree/facets.mjs';
import { KB_URL } from '../../tools/tree/source.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const tree = read('../fixtures/tree-mini.json'), kb = read('../fixtures/kb-mini.json');
const r = buildView(tree, kb);
const ids = (nodes) => nodes.map((n) => n.id).sort();
const sel = (who = [], effect = [], colourBy = 'effect') => ({ colourBy, ticks: { who, effect } });
const shown = (s, v = r) => ids(filterView(v, s).shown);
/** The fixture KB with some lines re-tagged: {template: {facet: values}}. */
const retag = (changes) => {
  const k = structuredClone(kb);
  for (const [t, c] of Object.entries(changes)) Object.assign(k.lines[t], c);
  return buildView(tree, k);
};

test('lineTemplate: a cleaned stat line with every number as #', () => {
  assert.equal(lineTemplate(' Minions deal 10% more Damage '), 'Minions deal #% more Damage');
  assert.equal(lineTemplate('+1.5% to Critical Hit Chance'), '+#% to Critical Hit Chance');
});

test('buildView: every passive with stats (not unreleased ascendancies), one classification per stat line', () => {
  assert.deepEqual(ids(r.nodes), ['10', '11', '12', '20', '30', '31', '40', '42']);          // 21: unreleased Huntress1
  assert.deepEqual(r.nodes.find((n) => n.id === '12').lines,
    [{ who: ['minions'], effect: ['damage'] }, { who: ['companion'], effect: ['life'] }]);
  const who = r.facets.find((f) => f.key === 'who');
  assert.deepEqual(who.entries.map((e) => [e.key, e.leaves]), [['you', ['you']], ['minions', ['companion', 'reviving', 'temporary']],
    ['companion', ['companion']], ['reviving', ['reviving']], ['temporary', ['temporary']], ['totems', ['totems']], ['allies', ['allies']], ['?', ['?']]]);
  assert.deepEqual(r.problems, []);
  assert.equal(r.colourBy, 'effect');
});

test('a line missing from the KB is Not classified (?): a row in every facet, listed for review', () => {
  assert.deepEqual(r.unknownLines, ['#% increased Fire Damage']);
  assert.deepEqual(r.nodes.find((n) => n.id === '42').lines, [{ who: ['?'], effect: ['?'] }]);
  assert.ok(r.facets.every((f) => f.entries.at(-1).key === '?'));
  assert.deepEqual(shown(sel(['?'])), ['42']);
});

test('nothing ticked: nothing highlighted; a facet with nothing ticked does not filter', () => {
  assert.deepEqual(shown(emptySelection(r)), []);
  assert.deepEqual(shown(sel([], ['life'])), ['11', '12', '20']);
  assert.deepEqual(shown(sel(['you'])), ['31', '40']);
});

test('nested who: a generic "Minions" (or Allies) line applies to every minion kind; a Companion line only to Companions', () => {
  assert.deepEqual(shown(sel(['companion'])), ['10', '11', '12', '20', '30']);
  assert.deepEqual(shown(sel(['temporary'])), ['12', '20', '30']);
  assert.deepEqual(shown(sel(['temporary'], ['life'])), ['20']);
  assert.deepEqual(shown(sel(['companion', 'reviving', 'temporary'], ['life'])), ['11', '12', '20']);
});

test('nested effect: ticking mace shows mace lines and generic melee lines, not axe lines', () => {
  const v = retag({ 'Companions deal #% increased Damage': { effect: ['mace'] }, 'Minions deal #% more Damage': { effect: ['melee'] },
    'Minions gain #% of Physical Damage as Extra Damage': { effect: ['axe'] } });
  assert.deepEqual(shown(sel([], ['mace']), v), ['10', '12']);
  assert.deepEqual(shown(sel([], ['axe']), v), ['12']);
  assert.deepEqual(shown(sel([], ['axe', 'mace']), v), ['10', '12']);
});

test('the filter matches per line: a defence line for me and a damage line for minions is not "minions + life"', () => {
  const v = retag({ 'Companions have #% increased maximum Life': { who: ['you'] } });
  assert.ok(!shown(sel(['companion'], ['life']), v).includes('12'));
  assert.ok(!shown(sel(['you'], ['damage']), v).includes('12'));
  assert.ok(shown(sel(['you'], ['life']), v).includes('12'));
});

test('a downside line matches only the downside row', () => {
  const v = retag({ 'Minions have #% increased maximum Life': { effect: ['downside'] } });
  assert.ok(!shown(sel([], ['life']), v).includes('20'));
  assert.deepEqual(shown(sel([], ['downside']), v), ['20']);
});

test('tickRow / rowState: a parent row ticks all its children; some ticked = half', () => {
  let s = tickRow(r, emptySelection(r), 'who', 'minions', true);
  assert.deepEqual(s.ticks.who, ['companion', 'reviving', 'temporary']);
  assert.equal(rowState(r, s, 'who', 'minions'), 'on');
  s = tickRow(r, s, 'who', 'reviving', false);
  assert.equal(rowState(r, s, 'who', 'minions'), 'some');
  s = tickRow(r, tickRow(r, s, 'who', 'you', true), 'who', 'reviving', true);
  assert.deepEqual(s.ticks.who, ['you', 'companion', 'reviving', 'temporary']);          // table order
  assert.equal(rowState(r, tickRow(r, s, 'who', 'minions', false), 'who', 'minions'), 'off');
});

test('colour: the first value in table order among the matching lines; a generic line has its parent colour', () => {
  const w = filterView(r, sel(['companion'], [], 'who')).colours;
  assert.equal(w.get('10'), '#3d7bff');                                               // Companions
  assert.equal(w.get('20'), '#4da3ff');                                               // generic minions
  assert.equal(w.get('12'), '#4da3ff');                                               // minions comes before companion
  const e = filterView(r, sel([], ['damage', 'life'])).colours;
  assert.equal(e.get('12'), '#ff9a8a');                                               // damage before life
  assert.equal(filterView(r, sel([], ['life'])).colours.get('12'), '#ff3b5c');
});

test('counts: passives with a line in that row that passes the other facets; sections by colour', () => {
  const v = filterView(r, sel(['companion'], ['damage', 'life']));
  assert.deepEqual(v.counts.effect, { melee: 0, axe: 0, mace: 0, damage: 3, life: 3, other: 0, downside: 0, '?': 0 });
  assert.deepEqual(v.counts.who, { you: 1, minions: 5, companion: 5, reviving: 3, temporary: 3, totems: 1, allies: 1, '?': 0 });
  assert.deepEqual(v.sections.map((s) => [s.entry.key, ids(s.nodes)]), [['damage', ['10', '12', '30']], ['life', ['11', '20']]]);
});

test('preview: the hovered row counts as ticked and its passives are marked', () => {
  const v = filterView(r, sel(['companion']), { facet: 'effect', entry: 'life' });
  assert.deepEqual(ids(v.shown), ['11', '12', '20']);
  assert.deepEqual([...v.marked].sort(), ['11', '12', '20']);
  assert.deepEqual(ids(filterView(r, emptySelection(r), { facet: 'who', entry: 'minions' }).shown), ['10', '11', '12', '20', '30']);
});

test('URL: a parent id stands for its children; unknown ignored; only ticked facets are written; round-trips', () => {
  const s = selectionFromUrl(r, new URLSearchParams('f.who=minions,you,zzz&f.effect=mace&colour=nope'));
  assert.deepEqual(s, { colourBy: 'effect', ticks: { who: ['you', 'companion', 'reviving', 'temporary'], effect: ['mace'] } });
  assert.deepEqual(selectionToUrl(r, s), { colour: 'effect', 'f.who': 'minions,you', 'f.effect': 'mace' });
  assert.deepEqual(selectionToUrl(r, sel(['reviving'])), { colour: 'effect', 'f.who': 'reviving' });
  const back = selectionFromUrl(r, new URLSearchParams(selectionToUrl(r, sel(['you'], ['life', 'mace'], 'who'))));
  assert.deepEqual(back, sel(['you'], ['mace', 'life'], 'who'));
  assert.deepEqual(selectionFromUrl(r, new URLSearchParams('')), emptySelection(r));
});

test('problems: an undeclared value, a parent that is not a value', () => {
  const bad = structuredClone(kb);
  bad.lines['+# to Strength'].effect = ['strength'];
  bad.facets[1].values[1].parent = 'nope';
  assert.deepEqual(buildView(tree, bad).problems.sort(),
    ['effect value "axe": parent "nope" is not a value', 'kb line "+# to Strength": effect value "strength" is not declared']);
});

test('problems: a generic "Minions …" line must reach every minion (who "minions"), not one kind', () => {
  const bad = structuredClone(kb);
  bad.lines['Minions have #% increased maximum Life'].who = ['companion'];
  bad.lines['Minions Revive #% faster'] = { who: ['companion', 'reviving'], effect: ['other'] };   // revive: not generic
  assert.deepEqual(buildView(tree, bad).problems,
    ['kb line "Minions have #% increased maximum Life": a generic Minions line must have who "minions" (docs/game/stat-targets.md)']);
});

test('the shipped knowledge base: every value declared, parents exist, one level deep', () => {
  const real = read(`../../tools/tree/${KB_URL.slice(2)}`);
  assert.deepEqual(buildView(tree, real).problems, []);
  for (const f of real.facets) {
    for (const v of f.values) if (v.parent) assert.ok(!f.values.find((p) => p.id === v.parent).parent, `${v.id}: two levels deep`);
  }
});

test('collapseRows merges identical nodes and keeps all their ids', () => {
  const n = (id, name, l = 'x') => ({ id, name, type: 'small', stats: ['s'], lines: [{ who: [l] }] });
  const rows = collapseRows([n('1', 'Minion Damage'), n('2', 'Minion Life'), n('3', 'Minion Damage'), n('4', 'Minion Damage', 'y')]);
  assert.deepEqual(rows.map((x) => [x.name, x.ids]), [['Minion Damage', ['1', '3']], ['Minion Life', ['2']], ['Minion Damage', ['4']]]);
});

test('buildView: a node whose stats are only in its options is classified; blank lines are not stat lines', () => {
  const t = structuredClone(tree);
  t.nodes['41'] = { ...t.nodes['41'], stats: [], variantEffects: [{ effect: 900 }] };
  t.skillOverrides = { 900: { name: 'Pick', stats: ['+5 to [Strength]\n\n[Minion|Minions] deal 10% more Damage'] } };
  const v = buildView(t, kb);
  assert.deepEqual(v.nodes.find((n) => n.id === '41').keys.who, ['you', 'minions']);
  assert.ok(!v.unknownLines.includes(''));
});
