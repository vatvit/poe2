// CLI over the same core as the page. Runs inside Docker (scripts/tree-query.sh).
// Usage: node tools/tree/cli.mjs <preset|keyword> [ref] [--counts]
//        node tools/tree/cli.mjs --answer <slug> [--for kind,kind] [--counts]
//          check an analysed answer against its export; --for = "my build has" (default: every kind, every group)
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildAnswer, collapseRows, filterAnswer, kindLint, pickList, runQuery } from './query.mjs';
import { answerUrl, loadTree, loadVersion } from './source.mjs';

const args = process.argv.slice(2);
const countsOnly = args.includes('--counts');
const forAt = args.indexOf('--for');
const forList = forAt >= 0 ? args[forAt + 1] ?? '' : null;
const rest = args.filter((a, i) => a !== '--counts' && !(forAt >= 0 && (i === forAt || i === forAt + 1)));
const flat = (s) => s.replace(/\n/g, ' / ');

function print(r, header) {
  console.log(`# ${r.label} — ${r.total} nodes — ${header}`);
  if (r.missing?.length) console.log(`! ids not in this tree: ${r.missing.join(', ')}`);
  if (r.duplicates?.length) console.log(`! ids in more than one group: ${r.duplicates.join(', ')}`);
  for (const p of r.problems || []) console.log(`! check: ${p}`);
  for (const t of r.tiers) {
    console.log(`\n## ${t.label} [${t.confidence}]: ${t.nodes.length}`);
    if (countsOnly) continue;
    for (const n of collapseRows(t.nodes)) {
      const extra = [n.for?.length && `for ${n.for.join('+')}`, n.needs && `needs ${n.needs}`, n.status === 'unmet' && 'UNMET'].filter(Boolean);
      console.log(`- ${n.name}${n.ids.length > 1 ? ` ×${n.ids.length}` : ''} (${n.type}, id ${n.ids.join(',')}): `
        + `${n.stats.map(flat).join('; ')}${extra.length ? ` [${extra.join('; ')}]` : ''}${n.why ? `  ⇒ ${n.why}` : ''}`);
    }
  }
}

try {
  if (rest[0] === '--answer') {
    const file = join(import.meta.dirname, answerUrl(rest[1] ?? ''));
    const answer = JSON.parse(await readFile(file, 'utf8'));
    const ref = answer.ref || 'main';
    const [tree, v] = await Promise.all([loadTree(ref), loadVersion(ref)]);
    const full = buildAnswer(tree, answer);
    full.problems.push(...kindLint(full));
    const kinds = full.kinds.map((k) => k.id);
    const r = filterAnswer(full, { kinds: pickList(forList, kinds, kinds) });
    print(r, `answer ${rest[1]} @ export ${v ? `${v.label} (${v.sha})` : ref}${forList !== null ? ` — build has: ${forList}` : ''}`);
    if (r.missing.length || r.duplicates.length || r.problems.length) process.exit(1);
  } else {
    const [q, ref = 'main'] = rest;
    if (!q) { console.error('usage: cli.mjs <preset|keyword> [ref] [--counts] | --answer <slug> [--counts]'); process.exit(2); }
    const [tree, v] = await Promise.all([loadTree(ref), loadVersion(ref)]);
    print(runQuery(tree, q), `export ${v ? `${v.label} (${v.sha})` : `version unknown (${ref})`}`);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
