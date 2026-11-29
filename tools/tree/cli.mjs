// CLI over the same core as the page. Runs inside Docker (scripts/tree-query.sh).
// Usage: node tools/tree/cli.mjs <preset|keyword> [ref] [--counts]     keyword sweep (Claude's first step)
//        node tools/tree/cli.mjs --check                                  knowledge base: problems + unclassified lines
//        node tools/tree/cli.mjs --filter '<f.who=…&f.effect=…>' [--counts]   what the page shows for that filter
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runQuery } from './query.mjs';
import { buildView, collapseRows, filterView, selectionFromUrl } from './facets.mjs';
import { KB_URL, loadTree, loadVersion } from './source.mjs';

const args = process.argv.slice(2);
const countsOnly = args.includes('--counts');
const rest = args.filter((a) => a !== '--counts');
const flat = (s) => s.replace(/\n/g, ' / ');
const line = (n, extra = []) => `- ${n.name}${n.ids.length > 1 ? ` ×${n.ids.length}` : ''} (${n.type}, id ${n.ids.join(',')}): `
  + `${n.stats.map(flat).join('; ')}${extra.length ? ` [${extra.join('; ')}]` : ''}`;
const versionOf = (v, ref) => (v ? `${v.label} (${v.sha})` : `version unknown (${ref})`);

async function loadView() {
  const kb = JSON.parse(await readFile(join(import.meta.dirname, KB_URL), 'utf8'));
  const [tree, v] = await Promise.all([loadTree(kb.ref), loadVersion(kb.ref)]);
  return { r: buildView(tree, kb), header: `knowledge base @ export ${versionOf(v, kb.ref)}` };
}

try {
  if (rest[0] === '--check') {
    const { r, header } = await loadView();
    console.log(`# ${r.nodes.length} passives — ${header}`);
    for (const p of r.problems) console.log(`! check: ${p}`);
    console.log(`\n## Not classified: ${r.unknownLines.length} stat lines`);
    for (const t of r.unknownLines) console.log(`- ${t}`);
    if (r.problems.length || r.unknownLines.length) process.exit(1);
  } else if (rest[0] === '--filter') {
    const { r, header } = await loadView();
    const sel = selectionFromUrl(r, new URLSearchParams(rest[1] ?? ''));
    const v = filterView(r, sel);
    const ticks = r.facets.map((f) => `${f.key}: ${sel.ticks[f.key].join(',') || 'any'}`).join(' · ');
    console.log(`# ${v.total} passives — ${ticks} — ${header} — by ${sel.colourBy}`);
    for (const s of v.sections) {
      console.log(`\n## ${s.entry.label} (${s.entry.key}): ${s.nodes.length}`);
      if (countsOnly) continue;
      for (const n of collapseRows(s.nodes)) console.log(line(n, r.facets.map((f) => `${f.key} ${n.keys[f.key].join(',')}`)));
    }
  } else {
    const [q, ref = 'main'] = rest;
    if (!q) { console.error('usage: cli.mjs <preset|keyword> [ref] [--counts] | --check | --filter <params> [--counts]'); process.exit(2); }
    const [tree, v] = await Promise.all([loadTree(ref), loadVersion(ref)]);
    const r = runQuery(tree, q);
    console.log(`# ${r.label} — ${r.total} nodes — export ${versionOf(v, ref)}`);
    for (const t of r.tiers) {
      console.log(`\n## ${t.label} [${t.confidence}]: ${t.nodes.length}`);
      if (!countsOnly) for (const n of t.nodes) console.log(line({ ...n, ids: [n.id] }));
    }
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
