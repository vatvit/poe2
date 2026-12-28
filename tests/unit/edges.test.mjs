// POE2-004: which connections are arcs, and how (docs/game/passive-tree-data.md#connections-arcs-and-lines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeArc, treeEdges } from '../../tools/tree/edges.mjs';

const GROUPS = { 7: { x: 0, y: 500 } };
const A = { x: -500, y: 0, group: 7, orbit: 2 };
const B = { x: 500, y: 0, group: 7, orbit: 2 };
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('edgeArc: an edge with orbitX/orbitY is an arc around that point, through both nodes', () => {
  const arc = edgeArc({ orbit: 8, orbitX: 0, orbitY: 500 }, { ...A, group: 1 }, { ...B, group: 2 }, GROUPS);
  assert.equal(arc.cx, 0); assert.equal(arc.cy, 500);
  assert.ok(near(arc.r, Math.hypot(500, 500)));
  assert.ok(near(arc.start, Math.atan2(-500, -500)));
  assert.ok(near(arc.end, Math.atan2(-500, 500)));
});

test('edgeArc: goes the short way round (anticlockwise flag set when the end is behind the start)', () => {
  const g = {};
  const ab = edgeArc({ orbitX: 0, orbitY: 500 }, A, B, g);
  const ba = edgeArc({ orbitX: 0, orbitY: 500 }, B, A, g);
  assert.equal(ab.anticlockwise, false, 'A (upper left) to B (upper right) over the top: clockwise on screen');
  assert.equal(ba.anticlockwise, true);
  // across the ±π seam: from just above the left to just below it is the short way through π
  const left = edgeArc({ orbitX: 0, orbitY: 0 }, { x: -100, y: -1 }, { x: -100, y: 1 }, g);
  assert.equal(left.anticlockwise, true, 'angle goes from -π+ε back through π to π-ε');
});

test('edgeArc: same group, same orbit (not 0), no arc data: an arc around the group centre', () => {
  const arc = edgeArc({}, A, B, GROUPS);
  assert.deepEqual([arc.cx, arc.cy], [0, 500]);
  assert.ok(near(arc.r, Math.hypot(500, 500)));
});

test('edgeArc: straight line (null) otherwise', () => {
  assert.equal(edgeArc({ orbit: 0 }, { ...A, orbit: 0 }, { ...B, orbit: 0 }, GROUPS), null, 'orbit 0 is the group centre');
  assert.equal(edgeArc({}, A, { ...B, group: 8 }, GROUPS), null, 'different groups');
  assert.equal(edgeArc({}, A, { ...B, orbit: 3 }, GROUPS), null, 'different orbits');
  assert.equal(edgeArc({}, A, B, {}), null, 'unknown group');
});

test('treeEdges: since 1.0.0 the links are each node\'s `out`, their arc data in its `connections`', () => {
  const nodes = {
    root: { out: ['1'] },
    1: { out: ['2', '3'], connections: [{ to: '3', orbit: 8, orbitX: 5, orbitY: 6 }] },
    2: { out: [] }, 3: { out: [] },
  };
  assert.deepEqual(treeEdges({ nodes }), [
    { from: '1', to: '2' }, { from: '1', to: '3', orbit: 8, orbitX: 5, orbitY: 6 }, { from: 'root', to: '1' }]);
});

test('treeEdges: an older export (?ref=) still carries the list itself', () => {
  const edges = [{ from: 1, to: 2 }];
  assert.equal(treeEdges({ nodes: { 1: { out: ['9'] } }, edges }), edges);
});
