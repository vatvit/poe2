// How a connection is drawn: an arc where the game curves it, else a straight line. Pure.
// Rules: docs/game/passive-tree-data.md#connections-arcs-and-lines (POE2-004).

/**
 * Every connection as `{from, to, orbit?, orbitX?, orbitY?}`. Since export 1.0.0 the links are each
 * node's `out` and their arc data its `connections`; older exports (?ref=) carry the list as `edges`.
 */
export function treeEdges(tree) {
  if (tree.edges) return tree.edges;
  return Object.entries(tree.nodes).flatMap(([from, n]) => {
    const arcs = new Map((n.connections || []).map((c) => [c.to, c]));
    return (n.out || []).map((to) => ({ from, to, ...arcs.get(to) }));
  });
}

/** The arc's centre: the edge's own (orbitX, orbitY), or the group centre for two nodes on one orbit. */
function arcCentre(edge, a, b, groups) {
  if (edge.orbitX !== undefined && edge.orbitY !== undefined) return { x: edge.orbitX, y: edge.orbitY };
  if (a.group === undefined || a.group !== b.group || !a.orbit || a.orbit !== b.orbit) return null;
  return groups?.[a.group] ?? null;
}

/**
 * The arc from node `a` to node `b` (tree units, canvas angles), the short way round:
 * `{cx, cy, r, start, end, anticlockwise}` for `ctx.arc`; null = a straight line.
 */
export function edgeArc(edge, a, b, groups) {
  const c = arcCentre(edge, a, b, groups);
  if (!c) return null;
  const start = Math.atan2(a.y - c.y, a.x - c.x);
  const end = Math.atan2(b.y - c.y, b.x - c.x);
  let turn = end - start; // normalised to (-π, π]: negative = the short way is anticlockwise
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn <= -Math.PI) turn += 2 * Math.PI;
  return { cx: c.x, cy: c.y, r: Math.hypot(a.x - c.x, a.y - c.y), start, end, anticlockwise: turn < 0 };
}
