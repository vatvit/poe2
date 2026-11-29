import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRESETS, cleanStat, nodeType, resolveQuery, runQuery } from '../../tools/tree/query.mjs';

const tree = JSON.parse(readFileSync(new URL('../fixtures/tree-mini.json', import.meta.url)));
const ids = (tier) => tier.nodes.map((n) => n.id).sort();

test('companions preset puts each node in its first matching tier', () => {
  const r = runQuery(tree, 'companions');
  assert.deepEqual(r.tiers.map((t) => t.label), PRESETS.companions.tiers.map((t) => t.label));
  // 12 has both a Minion and a Companion stat → Companion tier only (first tier wins)
  assert.deepEqual(ids(r.tiers[0]), ['10', '11', '12']);
  assert.deepEqual(ids(r.tiers[1]), ['20', '21']);
  assert.deepEqual(ids(r.tiers[2]), ['30']);
  assert.equal(r.total, 6);
});

test('plain-text mention of Companion (no keyword tag) is matched', () => {
  const r = runQuery(tree, 'companions');
  assert.ok(r.tiers[0].nodes.some((n) => n.id === '11'));
});

test('a tag that only starts with the keyword (TemporaryMinion) does not match the Minion tag', () => {
  const r = runQuery(tree, 'companions');
  assert.ok(!r.tiers.flatMap((t) => t.nodes).some((n) => n.id === '31'));
});

test('unrelated nodes and the synthetic root are never matched', () => {
  const all = runQuery(tree, 'companions').tiers.flatMap((t) => t.nodes).map((n) => n.id);
  for (const id of ['root', '1', '40', '41', '42']) assert.ok(!all.includes(id), id);
});

test('free keyword matches tag or cleaned text, case-insensitively', () => {
  const r = runQuery(tree, 'fire');
  assert.equal(r.tiers.length, 1);
  assert.deepEqual(ids(r.tiers[0]), ['42']);
  assert.deepEqual(ids(runQuery(tree, 'presence').tiers[0]), ['30']);
});

test('cleanStat strips keyword markup', () => {
  assert.equal(cleanStat('[Companion|Companions] deal 15% increased Damage'), 'Companions deal 15% increased Damage');
  assert.equal(cleanStat('+5 to [Strength]'), '+5 to Strength');
});

test('matched nodes carry cleaned stats and a type', () => {
  const n = runQuery(tree, 'companions').tiers[0].nodes.find((x) => x.id === '12');
  assert.equal(n.type, 'keystone');
  assert.deepEqual(n.stats, ['Minions deal 10% more Damage', 'Companions have 10% increased maximum Life']);
});

test('nodeType classifies every kind', () => {
  const t = (id) => nodeType(tree.nodes[id]);
  assert.equal(t('1'), 'classStart');
  assert.equal(t('10'), 'notable');
  assert.equal(t('12'), 'keystone');
  assert.equal(t('21'), 'ascendancy');
  assert.equal(t('41'), 'jewel');
  assert.equal(t('40'), 'small');
});

test('tier nodes are ordered keystone, notable, then the rest', () => {
  const r = runQuery(tree, 'companions');
  assert.deepEqual(r.tiers[0].nodes.map((n) => n.id), ['12', '10', '11']);
});

test('resolveQuery rejects an empty query', () => {
  assert.throws(() => resolveQuery('   '));
});

// ---- answers: Claude's analysed classification, shown by ?answer=<slug>
import { buildAnswer, collapseRows, defaultSelection, filterAnswer, kindCounts, kindLint, mapProblems, pickList, previewOf, reachRows } from '../../tools/tree/query.mjs';
import { ANSWERS, answerUrl } from '../../tools/tree/source.mjs';
import { existsSync } from 'node:fs';

const answer = JSON.parse(readFileSync(new URL('../fixtures/answer-mini.json', import.meta.url)));

test('buildAnswer turns groups into tiers with reasons, kinds and conditions, sorted by node type', () => {
  const a = buildAnswer(tree, answer);
  assert.equal(a.label, answer.title);
  assert.deepEqual(a.summary, answer.summary);
  assert.deepEqual(a.tiers.map((t) => t.key), ['buff', 'near', 'trap', 'unrelated', 'unclassified']);
  const buff = a.tiers[0].nodes;
  assert.deepEqual(buff.map((n) => [n.id, n.why]),
    [['12', ''], ['10', '15% more damage for the pet'], ['11', 'works only if all your minions are Companions'], ['40', 'revive helper (fake)']]);
  assert.deepEqual(buff[1].for, ['companion'], 'group default kinds');
  assert.deepEqual(buff[0].for, ['companion', 'reviving', 'temporary'], 'node overrides group');
  assert.deepEqual(buff[2].onlyWith, ['companion']);
  assert.equal(a.tiers[1].nodes.find((n) => n.id === '30').needs, 'in your Presence');
});

test('buildAnswer reports ids missing from the tree and leaves them out', () => {
  const a = buildAnswer(tree, answer);
  assert.deepEqual(a.missing, ['99999']);
  assert.deepEqual(a.tiers[1].nodes.map((n) => n.id).sort(), ['20', '30']);
});

test('buildAnswer adds keyword hits no group contains as Not classified', () => {
  const last = buildAnswer(tree, answer).tiers.at(-1);
  assert.match(last.label, /Not classified/);
  assert.deepEqual(last.nodes.map((n) => n.id), ['21']);
});

test('buildAnswer without coverage has only the analysed groups', () => {
  assert.equal(buildAnswer(tree, { ...answer, coverage: undefined }).tiers.length, 4);
});

test('buildAnswer reports an id placed in two groups', () => {
  const dup = { ...answer, groups: [...answer.groups, { label: 'again', colour: '#fff', nodes: { 10: '' } }] };
  assert.deepEqual(buildAnswer(tree, dup).duplicates, ['10']);
});

test('default selection: default kinds, groups that are not hidden', () => {
  assert.deepEqual(defaultSelection(buildAnswer(tree, answer)),
    { all: true, kinds: ['companion', 'reviving'], groups: ['buff', 'near', 'trap', 'unclassified'] });
});

test('filterAnswer keeps nodes that affect a selected kind; kind-less nodes always pass', () => {
  const a = buildAnswer(tree, answer);
  const f = filterAnswer(a, defaultSelection(a));
  assert.deepEqual(f.tiers.map((t) => t.nodes.length), [4, 2, 0, 1, 1]);
  assert.deepEqual(f.tiers.map((t) => t.shown), [true, true, true, false, true]);
  assert.equal(f.total, 7, 'hidden groups are not counted');
  const t = filterAnswer(a, { kinds: ['temporary'], groups: ['buff', 'trap'] });
  assert.deepEqual(ids(t.tiers[0]), ['12']);
  assert.deepEqual(ids(t.tiers[2]), ['31']);
});

test('filterAnswer marks a node unmet when the build has a kind outside its onlyWith', () => {
  const a = buildAnswer(tree, answer);
  const status = (kinds) => filterAnswer(a, { kinds }).tiers[0].nodes.find((n) => n.id === '11').status;
  assert.equal(status(['companion', 'reviving']), 'unmet');
  assert.equal(status(['companion']), 'on');
});

test('filterAnswer without kinds in the result does not filter by kind (presets)', () => {
  const r = runQuery(tree, 'companions');
  assert.deepEqual(filterAnswer(r, { kinds: [] }).tiers.map((t) => t.nodes.length), [3, 2, 1]);
});

test('pickList keeps allowed ids in allowed order; null param gives the fallback', () => {
  assert.deepEqual(pickList('temporary,companion,evil', ['companion', 'reviving', 'temporary'], ['x']), ['companion', 'temporary']);
  assert.deepEqual(pickList('', ['a'], ['x']), []);
  assert.deepEqual(pickList(null, ['a'], ['x']), ['x']);
});

test('collapseRows merges identical nodes and keeps all their ids', () => {
  const n = (id, name, why = '') => ({ id, name, type: 'small', stats: ['s'], why, for: null, needs: '', status: 'on' });
  const rows = collapseRows([n('1', 'Minion Damage'), n('2', 'Minion Life'), n('3', 'Minion Damage'), n('4', 'Minion Damage', 'other')]);
  assert.deepEqual(rows.map((r) => [r.name, r.ids]), [['Minion Damage', ['1', '3']], ['Minion Life', ['2']], ['Minion Damage', ['4']]]);
});

test('mapProblems: the relations map and the kinds must agree', () => {
  assert.deepEqual(mapProblems(answer), []);
  const noTemp = structuredClone(answer);
  noTemp.map.children.find((c) => c.label === 'Minions').children.pop();
  assert.deepEqual(mapProblems(noTemp), ['kind "temporary" is not in the map']);
  const extra = structuredClone(answer);
  extra.map.children.push({ kind: 'pet' });
  assert.deepEqual(mapProblems(extra), ['map kind "pet" is not in kinds']);
  assert.deepEqual(mapProblems({ ...answer, map: undefined }), [], 'no map, nothing to check');
});

test('buildAnswer carries the map and its problems', () => {
  const a = buildAnswer(tree, answer);
  assert.equal(a.map.label, 'Allies');
  assert.deepEqual(a.problems, []);
});

test('kindCounts: general passives (all), and the specific ones per kind, in the shown groups', () => {
  const a = buildAnswer(tree, answer);
  assert.deepEqual(kindCounts(a, defaultSelection(a).groups), { all: 3, companion: 3, reviving: 1, temporary: 1 });
  assert.deepEqual(kindCounts(a, ['trap']), { all: 0, companion: 0, reviving: 0, temporary: 1 });
});

test('mapProblems: every kind set used by a node needs a reach row', () => {
  const noRow = structuredClone(answer);
  noRow.reach = noRow.reach.filter((r) => r.kinds.join() !== 'temporary');
  assert.deepEqual(mapProblems(noRow), ['no "reach" row for: temporary']);
});

test('reachRows: passives with exactly each kind set, in the shown groups', () => {
  const a = buildAnswer(tree, answer);
  assert.deepEqual(reachRows(a, defaultSelection(a).groups).map((r) => [r.key, r.n]),
    [['companion+reviving+temporary', 3], ['companion', 2], ['companion+reviving', 1], ['temporary', 1]]);
  assert.deepEqual(reachRows(a, ['buff']).map((r) => r.n), [1, 2, 1, 0]);
});

test('kindLint: a passive with a generic "Minions …" line must reach every minion kind', () => {
  assert.deepEqual(kindLint(buildAnswer(tree, answer)), []);
  const narrow = structuredClone(answer);
  narrow.groups[1].nodes['20'] = { why: '', for: ['companion', 'reviving'] };   // "Minions have 12% increased maximum Life"
  assert.deepEqual(kindLint(buildAnswer(tree, narrow)),
    ['Minion Life (id 20) has a generic Minion line but reaches only companion+reviving']);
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

test('previewOf: hovering a kind or "All minions" previews it and marks the passives it adds; a group marks its passives', () => {
  const a = buildAnswer(tree, answer);
  const sel = defaultSelection(a);                                   // all + companion + reviving; trap shown
  const ids = (r) => r.tiers.filter((t) => t.shown).flatMap((t) => t.nodes.map((n) => n.id)).sort();
  const t = previewOf(a, sel, { kind: 'temporary' });               // unticked kind
  assert.deepEqual(t.marked, ['31']);
  assert.ok(ids(t.view).includes('31'), 'the trap for temporary minions appears');
  const c = previewOf(a, sel, { kind: 'companion' });               // already ticked: the view stays, the mark differs
  assert.deepEqual(ids(c.view), ids(filterAnswer(a, sel)));
  assert.deepEqual(c.marked.sort(), ['10', '11', '40']);
  const all = previewOf(a, { ...sel, all: false }, { all: true });
  assert.deepEqual(all.marked.sort(), ['12', '20', '30']);
  assert.ok(ids(all.view).includes('12'));
  const g = previewOf(a, { ...sel, groups: ['buff'] }, { group: 'near' });   // unticked group
  assert.deepEqual(g.marked.sort(), ['20', '30']);
  assert.ok(g.view.tiers.find((x) => x.key === 'near').shown);
});

test('filterAnswer: "all" shows the general passives, kinds add the specific ones with their rings', () => {
  const a = buildAnswer(tree, answer);
  const groups = ['buff', 'near', 'trap', 'unclassified'];
  const shown = (s) => filterAnswer(a, { ...s, groups }).tiers.filter((t) => t.shown).flatMap((t) => t.nodes.map((n) => n.id)).sort();
  assert.deepEqual(shown({ all: true, kinds: [] }), ['12', '20', '21', '30']);          // 21 has no kinds: always
  assert.deepEqual(shown({ all: false, kinds: ['reviving'] }), ['21', '40']);
  assert.deepEqual(shown({ all: false, kinds: ['companion'] }), ['10', '11', '21', '40']);
  const node = (id) => filterAnswer(a, { all: true, kinds: ['companion', 'reviving'], groups }).tiers.flatMap((t) => t.nodes).find((n) => n.id === id);
  assert.deepEqual(node('40').rings, ['companion', 'reviving']);
  assert.deepEqual(node('10').rings, ['companion']);
  assert.deepEqual(node('12').rings, [], 'general: no ring');
  assert.deepEqual(node('21').rings, []);
});

test('mapProblems: a kind needs a ring colour', () => {
  const noColour = structuredClone(answer);
  delete noColour.kinds[1].colour;
  assert.deepEqual(mapProblems(noColour), ['kind "reviving" has no colour']);
});
