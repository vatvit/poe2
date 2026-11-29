// Facets: answers classified along facets, one legend-filter table each (docs/tools/tree-facets.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildAnswer, collapseRows, defaultSelection, filterView, genericLint, pickList, selectionFromUrl, selectionToUrl, setKey }
  from '../../tools/tree/facets.mjs';
import { ANSWERS, answerUrl } from '../../tools/tree/source.mjs';

const tree = JSON.parse(readFileSync(new URL('../fixtures/tree-mini.json', import.meta.url)));
const answer = JSON.parse(readFileSync(new URL('../fixtures/answer-mini.json', import.meta.url)));
const r = buildAnswer(tree, answer);
const ids = (nodes) => nodes.map((n) => n.id).sort();
const node = (id) => r.nodes.find((n) => n.id === id);

test('setKey: a value set as a stable key, order-free; the empty set is "-"', () => {
  assert.equal(setKey(['temporary', 'companion']), 'companion+temporary');
  assert.equal(setKey([]), '-');
});

test('buildAnswer: nodes with their entry per facet, reasons, needs; sorted by type', () => {
  assert.equal(r.label, answer.title);
  assert.equal(r.colourBy, 'who');
  assert.deepEqual(r.facets.map((f) => f.key), ['who', 'verdict']);
  assert.deepEqual(node('40').keys, { who: ['companion+reviving'], verdict: ['buff'] });
  assert.deepEqual(node('42').keys, { who: ['-'], verdict: ['unrelated'] });
  assert.equal(node('11').needs, 'all your minions are Companions');
  assert.equal(node('10').why, '15% more damage for the pet');
  assert.equal(r.nodes[0].id, '12', 'keystone first');
});

test('buildAnswer: ids missing from the tree are reported and left out', () => {
  assert.deepEqual(r.missing, ['99999']);
  assert.equal(node('99999'), undefined);
});

test('buildAnswer: coverage hits get "?" in every facet, with a white Not classified entry added to each', () => {
  assert.deepEqual(node('21').keys, { who: ['?'], verdict: ['?'] });
  for (const f of r.facets) {
    const e = f.entries.at(-1);
    assert.equal(e.key, '?');
    assert.equal(e.colour, '#ffffff');
    assert.equal(e.show, true);
  }
  assert.equal(buildAnswer(tree, { ...answer, coverage: undefined }).facets[0].entries.at(-1).key, '-');
});

test('problems: a valid answer has none; each rule reports its case', () => {
  assert.deepEqual(r.problems, []);
  const bad = structuredClone(answer);
  bad.nodes['10'].who = ['reviving'];
  bad.nodes['12'].foo = ['x'];
  delete bad.facets[1].entries[0].colour;
  bad.colourBy = 'nope';
  bad.facets[0].map.children[2].children.pop();                      // temporary off the map
  bad.facets[0].map.children.push({ value: 'pet', label: 'Pet' });
  assert.deepEqual(buildAnswer(tree, bad).problems.sort(), [
    'colourBy "nope" is not a facet',
    'map value "pet" is not a who value',
    'node 10: who set "reviving" has no entry',
    'node 12: unknown facet "foo"',
    'verdict entry "buff" has no colour',
    'who value "temporary" is not in the map',
  ]);
});

test('genericLint: a passive with a generic "Minions …" line must reach every minion', () => {
  assert.deepEqual(genericLint(r), []);
  const narrow = structuredClone(answer);
  narrow.nodes['20'].who = ['companion', 'reviving'];                 // "Minions have 12% increased maximum Life"
  assert.deepEqual(genericLint(buildAnswer(tree, narrow)),
    ['Minion Life (id 20) has a generic Minion line but reaches only companion+reviving']);
});

test('genericLint: a passive with no stats (e.g. a mastery: cluster art) reaches no one; jewel sockets are exempt', () => {
  const statless = structuredClone(answer);
  statless.nodes['1'] = { who: ['companion'], verdict: ['buff'] };                 // Huntress Start: no stats
  statless.nodes['41'] = { who: ['companion'], verdict: ['buff'] };                // Jewel Socket: the jewel brings stats
  statless.nodes['42'] = { who: [], verdict: ['unrelated'] };
  assert.deepEqual(genericLint(buildAnswer(tree, statless)),
    ['Huntress Start (id 1) has no stats but reaches companion']);
});

test('defaultSelection: entries with show !== false, colour by the answer default', () => {
  assert.deepEqual(defaultSelection(r), {
    colourBy: 'who',
    ticks: { who: ['companion+reviving+temporary', 'companion', 'companion+reviving', '?'], verdict: ['buff', 'near', 'trap', '?'] },
  });
});

test('filterView: a node shows when its entry is ticked in every facet; one colour from the colour-by facet', () => {
  const v = filterView(r, defaultSelection(r));
  assert.deepEqual(ids(v.shown), ['10', '11', '12', '20', '21', '30', '40']);
  assert.equal(v.colours.get('40'), '#b07cff');
  assert.equal(v.colours.get('12'), '#ffa31a');
  assert.equal(v.colours.get('21'), '#ffffff');
  assert.deepEqual(v.marked, []);
  const byVerdict = filterView(r, { ...defaultSelection(r), colourBy: 'verdict' });
  assert.equal(byVerdict.colours.get('40'), '#ffa31a');
  assert.equal(byVerdict.colours.get('30'), '#2ee6c5');
});

test('filterView: counts per entry follow the other facets\' ticks', () => {
  const v = filterView(r, defaultSelection(r));
  assert.deepEqual(v.counts.who, { 'companion+reviving+temporary': 3, companion: 2, 'companion+reviving': 1, temporary: 1, '-': 0, '?': 1 });
  assert.deepEqual(v.counts.verdict, { buff: 4, near: 2, trap: 0, unrelated: 0, '?': 1 });
});

test('filterView: sections are the colour-by facet\'s ticked entries that have nodes', () => {
  const v = filterView(r, defaultSelection(r));
  assert.deepEqual(v.sections.map((s) => [s.entry.key, ids(s.nodes)]),
    [['companion+reviving+temporary', ['12', '20', '30']], ['companion', ['10', '11']], ['companion+reviving', ['40']], ['?', ['21']]]);
});

test('filterView preview: the hovered entry shows even when unticked, and its passives are marked', () => {
  const sel = defaultSelection(r);
  const t = filterView(r, sel, { facet: 'who', entry: 'temporary' });
  assert.deepEqual(t.marked, ['31']);
  assert.ok(ids(t.shown).includes('31'));
  const c = filterView(r, sel, { facet: 'who', entry: 'companion' });  // ticked: same view, marked differs
  assert.deepEqual(ids(c.shown), ids(filterView(r, sel).shown));
  assert.deepEqual([...c.marked].sort(), ['10', '11']);
});

test('URL: selection round-trips; unknown entries and facets are ignored; no params = defaults', () => {
  const sel = { colourBy: 'verdict', ticks: { who: ['companion'], verdict: ['buff', 'trap'] } };
  const params = new URLSearchParams(selectionToUrl(r, sel));
  assert.deepEqual(selectionFromUrl(r, params), sel);
  assert.deepEqual(selectionFromUrl(r, new URLSearchParams('f.who=companion,evil&colour=nope')),
    { colourBy: 'who', ticks: { who: ['companion'], verdict: defaultSelection(r).ticks.verdict } });
  assert.deepEqual(selectionFromUrl(r, new URLSearchParams('')), defaultSelection(r));
  assert.deepEqual(selectionFromUrl(r, new URLSearchParams('f.who=')).ticks.who, []);
});

test('pickList keeps allowed ids in allowed order; null param gives the fallback', () => {
  assert.deepEqual(pickList('temporary,companion,evil', ['companion', 'reviving', 'temporary'], ['x']), ['companion', 'temporary']);
  assert.deepEqual(pickList('', ['a'], ['x']), []);
  assert.deepEqual(pickList(null, ['a'], ['x']), ['x']);
});

test('collapseRows merges identical nodes and keeps all their ids', () => {
  const n = (id, name, why = '') => ({ id, name, type: 'small', stats: ['s'], why, needs: '', lines: [{ who: ['companion'] }] });
  const rows = collapseRows([n('1', 'Minion Damage'), n('2', 'Minion Life'), n('3', 'Minion Damage'), n('4', 'Minion Damage', 'other')]);
  assert.deepEqual(rows.map((x) => [x.name, x.ids]), [['Minion Damage', ['1', '3']], ['Minion Life', ['2']], ['Minion Damage', ['4']]]);
});

test('answerUrl accepts slugs only', () => {
  assert.equal(answerUrl('companions'), './answers/companions.json');
  for (const bad of ['../x', 'a/b', '', 'x.json']) assert.throws(() => answerUrl(bad), bad);
});

test('ANSWERS: every listed answer has a file', () => {
  assert.ok(Object.keys(ANSWERS).length > 0);
  for (const slug of Object.keys(ANSWERS)) {
    assert.ok(existsSync(new URL(`../../tools/tree/answers/${slug}.json`, import.meta.url)), slug);
  }
});
