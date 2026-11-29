// CLI over the same core as the page. Runs inside Docker (scripts/tree-query.sh).
// Usage: node tools/tree/cli.mjs <preset|keyword> [ref] [--counts]
//        node tools/tree/cli.mjs --answer <slug> [--by facet] [--counts]
//          check an analysed answer against its export, listing every node by one facet (default: its colourBy)
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runQuery } from './query.mjs';
import { buildAnswer, collapseRows, genericLint } from './facets.mjs';
import { answerUrl, kbUrl, loadTree, loadVersion } from './source.mjs';

const args = process.argv.slice(2);
const countsOnly = args.includes('--counts');
const byAt = args.indexOf('--by');
const by = byAt >= 0 ? args[byAt + 1] ?? '' : null;
const rest = args.filter((a, i) => a !== '--counts' && !(byAt >= 0 && (i === byAt || i === byAt + 1)));
const flat = (s) => s.replace(/\n/g, ' / ');

const line = (n, extra) => `- ${n.name}${n.ids.length > 1 ? ` ×${n.ids.length}` : ''} (${n.type}, id ${n.ids.join(',')}): `
  + `${n.stats.map(flat).join('; ')}${extra.length ? ` [${extra.join('; ')}]` : ''}${n.why ? `  ⇒ ${n.why}` : ''}`;

function printQuery(r, header) {
  console.log(`# ${r.label} — ${r.total} nodes — ${header}`);
  for (const t of r.tiers) {
    console.log(`\n## ${t.label} [${t.confidence}]: ${t.nodes.length}`);
    if (!countsOnly) for (const n of collapseRows(t.nodes.map((x) => ({ ...x, sets: {} })))) console.log(line(n, []));
  }
}

function printAnswer(r, facetKey, header) {
  const facet = r.facets.find((f) => f.key === facetKey);
  if (!facet) throw new Error(`no facet "${facetKey}" (have: ${r.facets.map((f) => f.key).join(', ')})`);
  console.log(`# ${r.label} — ${r.nodes.length} nodes — ${header} — by ${facet.key}`);
  if (r.missing.length) console.log(`! ids not in this tree: ${r.missing.join(', ')}`);
  for (const p of r.problems) console.log(`! check: ${p}`);
  for (const e of facet.entries) {
    const nodes = r.nodes.filter((n) => n.keys[facet.key].includes(e.key));
    console.log(`\n## ${e.label} (${e.key})${e.show ? '' : ' [hidden by default]'}: ${nodes.length}`);
    if (countsOnly) continue;
    for (const n of collapseRows(nodes)) {
      const others = r.facets.filter((f) => f !== facet).map((f) => `${f.key} ${n.keys[f.key].join(',')}`);
      console.log(line(n, [...others, n.needs && `needs ${n.needs}`].filter(Boolean)));
    }
  }
}

try {
  if (rest[0] === '--answer') {
    const file = join(import.meta.dirname, answerUrl(rest[1] ?? ''));
    const answer = JSON.parse(await readFile(file, 'utf8'));
    const kb = answer.kb ? JSON.parse(await readFile(join(import.meta.dirname, kbUrl(answer.kb)), 'utf8')) : null;
    const ref = answer.ref || 'main';
    const [tree, v] = await Promise.all([loadTree(ref), loadVersion(ref)]);
    const r = buildAnswer(tree, answer, kb);
    r.problems.push(...genericLint(r));
    printAnswer(r, by ?? r.colourBy, `answer ${rest[1]} @ export ${v ? `${v.label} (${v.sha})` : ref}`);
    if (r.missing.length || r.problems.length) process.exit(1);
  } else {
    const [q, ref = 'main'] = rest;
    if (!q) { console.error('usage: cli.mjs <preset|keyword> [ref] [--counts] | --answer <slug> [--by facet] [--counts]'); process.exit(2); }
    const [tree, v] = await Promise.all([loadTree(ref), loadVersion(ref)]);
    printQuery(runQuery(tree, q), `export ${v ? `${v.label} (${v.sha})` : `version unknown (${ref})`}`);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
