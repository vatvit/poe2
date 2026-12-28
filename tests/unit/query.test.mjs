import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRESETS, cleanStat, nodeStats, nodeType, resolveQuery, runQuery } from '../../tools/tree/query.mjs';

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

test('nodeStats: a node with a choice has its own lines plus every option\'s, each once', () => {
  const tree = { skillOverrides: { 7: { stats: ['Own', 'Option A'] }, 8: { stats: ['Own', 'Option B'] } } };
  const n = { stats: ['Own'], variantEffects: [{ effect: 7, stats: ['Option A'] }, { effect: 8 }, { effect: 9, stats: ['Not in overrides'] }] };
  assert.deepEqual(nodeStats(n, tree), ['Own', 'Option A', 'Option B', 'Not in overrides']);
  assert.deepEqual(nodeStats({ stats: ['Own'] }, tree), ['Own']);
  assert.deepEqual(nodeStats({}, tree), []);
});
