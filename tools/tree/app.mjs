// Page wiring: URL params, controls, side panel. Logic lives in query.mjs; drawing in render.mjs.
// Shows Claude's analysed answers (?answer=<slug>). No keyword search on the page: docs/tools/passive-tree-viewer.md.
import { buildAnswer, cleanStat, collapseRows, defaultSelection, filterAnswer, kindCounts, nodeType, onlySet, pickList, previewOf, reachRows } from './query.mjs';
import { ANSWERS, answerUrl, checkRef, loadTree, loadVersion } from './source.mjs';
import { TreeView } from './render.mjs';
import { loadSprites } from './sprites.mjs';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let tree, view;
let why = new Map(); // node id -> {group, why} for the result on screen

function showError(msg) {
  const el = $('#error');
  el.textContent = msg;
  el.hidden = false;
}

function nodeHtml(id) {
  const n = tree.nodes[id];
  const stats = (n.stats || []).map((s) => `<li>${esc(cleanStat(s))}</li>`).join('');
  const w = why.get(id);
  return `<h3>${esc(n.name)}</h3><div class="type">${esc(nodeType(n))}${n.ascendancyId ? ` · ${esc(n.ascendancyId)}` : ''}</div>`
    + (stats ? `<ul>${stats}</ul>` : '<p class="muted">no stats</p>')
    + (w ? `<div class="why"><b>${esc(w.group)}</b>${w.why ? `: ${esc(w.why)}` : ''}</div>` : '');
}

// The pinned passive (side panel). Its name can be copied: ⧉ button, or C / Ctrl+C (docs/tools/passive-tree-viewer.md).
let pinned = null;

function showDetails(id) {
  pinned = id || null;
  $('#details').innerHTML = id
    ? `<button type="button" class="copy" data-copy title="Copy the name (C)">⧉ Copy name</button>${nodeHtml(id)}` : '';
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 1500);
}

async function copyPinnedName() {
  if (!pinned) return;
  const name = tree.nodes[pinned].name;
  try {
    await navigator.clipboard.writeText(name);
    toast(`Copied: ${name}`);
  } catch (e) {
    toast(`Cannot copy: ${e.message}`);
  }
}

$('#details').addEventListener('click', (e) => { if (e.target.closest('[data-copy]')) copyPinnedName(); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;   // typing stays typing
  const plainC = e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey;
  const copyKey = e.key.toLowerCase() === 'c' && (e.ctrlKey || e.metaKey) && !String(getSelection());
  if (pinned && (plainC || copyKey)) { e.preventDefault(); copyPinnedName(); }
});

// What is on screen: the unfiltered result plus the selection (kinds = "my build has", groups = shown).
let base = null;
let sel = { kinds: [], groups: [] };

function rowHtml(n) {
  const kindsOf = (ids) => base.kinds.filter((k) => ids.includes(k.id));
  // a specific passive's badges are framed in the kind colour, like its rings on the tree
  const badges = n.for?.length ? kindsOf(n.for).map((k) => (n.rings?.includes(k.id)
    ? `<span class="kb spec" style="border-color:${esc(k.colour)}" title="${esc(k.label)} (specific)">${esc(k.short)}</span>`
    : `<span class="kb" title="${esc(k.label)}">${esc(k.short)}</span>`)).join('') : '';
  const unmet = n.status === 'unmet'
    ? `<span class="unmet-why">⚠ only works if your build has only: ${esc(kindsOf(n.onlyWith).map((k) => k.label).join(', '))}</span>` : '';
  return `<li data-node="${esc(n.ids[0])}" data-ids="${esc(n.ids.join(','))}"${n.status === 'unmet' ? ' class="unmet"' : ''}`
    + ` title="${esc([...n.stats, n.why].filter(Boolean).join('\n'))}">`
    + `<span class="t-${n.type}">${esc(n.name)}</span>${n.ids.length > 1 ? `<span class="times"> ×${n.ids.length}</span>` : ''}`
    + badges + (n.needs ? `<span class="needs">needs ${esc(n.needs)}</span>` : '')
    + (n.why ? `<span class="why-inline"> — ${esc(n.why)}</span>` : '') + unmet + '</li>';
}

/** Tree highlight for a filtered result: shown groups only; a broken condition = hollow ring;
 *  a specific passive gets one ring per kind it reaches, in the kind colour. */
function highlightOf(r) {
  const map = new Map();
  const colour = new Map((base.kinds || []).map((k) => [k.id, k.colour]));
  for (const t of r.tiers) for (const n of t.nodes) {
    if (t.shown && !map.has(n.id)) {
      map.set(n.id, { colour: t.colour, ring: n.status === 'unmet', rings: (n.rings || []).map((k) => colour.get(k)) });
    }
  }
  return map;
}

const kindInput = (k) => `<input type="checkbox" data-kind="${esc(k.id)}"${sel.kinds.includes(k.id) ? ' checked' : ''}>`;
const allInput = () => `<input type="checkbox" data-all${sel.all ? ' checked' : ''}>`;

/** Relations map: nested boxes; a box with `kind` is a selectable leaf showing how many passives reach it. */
function mapBoxHtml(box, counts) {
  const words = box.words?.length ? `<div class="words">${box.words.map((w) => `"${esc(w)}"`).join(' · ')}</div>` : '';
  const note = box.note ? `<div class="mnote">${esc(box.note)}</div>` : '';
  if (box.kind) {
    const k = base.kinds.find((x) => x.id === box.kind);
    return `<label class="mbox leaf${sel.kinds.includes(k.id) ? ' on' : ''}" data-map-kind="${esc(k.id)}" style="--kc:${esc(k.colour)}"
      title="Add the passives specific to ${esc(k.label)} (ringed in this colour). Hover to preview.">
      <span class="mhead">${kindInput(k)} <b>+ ${esc(box.label || k.label)}</b> <span class="kb">${esc(k.short)}</span>
      <span class="n" title="passives specific to them">${counts[k.id]}</span></span>${words}${note}</label>`;
  }
  const kids = (box.children || []).map((c) => mapBoxHtml(c, counts)).join('');
  // the box holding the kinds carries "All minions": the passives every kind gets
  const head = (box.children || []).some((c) => c.kind)
    ? `<label class="mhead mall" data-map-all title="The passives every kind below gets. Hover to preview.">${allInput()} <b>${esc(box.label)}</b>
        <span class="mnote">all of them</span><span class="n" title="passives every kind gets">${counts.all}</span></label>`
    : `<div class="mhead"><b>${esc(box.label)}</b></div>`;
  return `<div class="mbox">${head}${words}${note}${kids ? `<div class="mkids">${kids}</div>` : ''}</div>`;
}

/** "Which words reach whom": one row per kind set, a tick per kind, passives with exactly that set. */
function reachHtml() {
  if (!base.reach?.length) return '';
  const rows = reachRows(base, sel.groups);
  return `<table class="reach"><tr><th>Words in passive text</th>${base.kinds.map((k) => `<th title="${esc(k.label)}">${esc(k.short)}</th>`).join('')}<th>#</th></tr>`
    + rows.map((row) => `<tr data-reach="${esc(row.key)}" title="Hover: show only these passives on the tree">`
      + `<td>${row.words.map((w) => `"${esc(w)}"`).join(' · ')}${row.note ? `<div class="mnote">${esc(row.note)}</div>` : ''}</td>`
      + base.kinds.map((k) => `<td class="tick">${row.kinds.includes(k.id) ? '✓' : ''}</td>`).join('')
      + `<td class="n">${row.n}</td></tr>`).join('') + '</table>';
}

/** Re-render the panel and the tree from `base` + `sel`. */
function render() {
  const r = filterAnswer(base, sel);
  why = new Map();
  for (const t of r.tiers) for (const n of t.nodes) {
    why.set(n.id, { group: t.label, why: [n.why, n.needs && `needs ${n.needs}`].filter(Boolean).join('; ') });
  }
  view.setHighlight(highlightOf(r));
  const missing = r.missing?.length
    ? `<p class="warn">${r.missing.length} id${r.missing.length > 1 ? 's' : ''} not in this tree version: ${esc(r.missing.join(', '))}</p>` : '';
  const summary = r.summary?.length ? `<ul class="summary">${r.summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
  const build = !r.kinds?.length ? ''
    : r.map ? `<div class="relmap"><div class="maptitle"><b>Who gets what</b> — tick what your build has</div>${mapBoxHtml(r.map, kindCounts(base, sel.groups))}${reachHtml()}</div>`
    : `<div class="build"><b>My build has:</b> <label>${allInput()} all</label> ${r.kinds.map((k) =>
      `<label>${kindInput(k)} ${esc(k.label)} <span class="kb">${esc(k.short)}</span></label>`).join('')}</div>`;
  $('#results').innerHTML = `<h2>${esc(r.label)} <span class="count">${r.total}</span></h2>`
    + (r.question ? `<p class="muted">Q: ${esc(r.question)}</p>` : '') + build + summary + missing
    + r.tiers.map((t) => `
      <section class="tier${t.shown ? '' : ' off'}" data-tier="${esc(t.key)}">
        <h4><input type="checkbox" data-group="${esc(t.key)}"${t.shown ? ' checked' : ''} aria-label="show ${esc(t.label)}">
          <span class="swatch" style="background:${esc(t.colour)}"></span>${esc(t.label)}
          <span class="count" data-count>${t.nodes.length}</span></h4>
        ${t.shown && t.note ? `<p class="note">${esc(t.note)}</p>` : ''}
        ${t.shown ? `<ol>${collapseRows(t.nodes).map(rowHtml).join('')}</ol>` : ''}
      </section>`).join('');
}

/** Show a new result with its default (or URL) selection. */
function show(r, fromUrl = false) {
  base = r;
  const d = defaultSelection(r);
  sel = {
    all: fromUrl ? params.get('all') !== '0' : d.all,
    kinds: fromUrl ? pickList(params.get('for'), r.kinds.map((k) => k.id), d.kinds) : d.kinds,
    groups: fromUrl ? pickList(params.get('groups'), r.tiers.map((t) => t.key), d.groups) : d.groups,
  };
  render();
}

/** Replace the result-related URL params with `values` (empty values are dropped). */
function syncUrl(values) {
  const url = new URL(location.href);
  for (const k of ['answer', 'all', 'for', 'groups']) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(values)) if (v !== undefined && v !== null && v !== false) url.searchParams.set(k, v);
  history.replaceState(null, '', url);
}


async function loadAnswer(slug) {
  const url = answerUrl(slug);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`cannot load answer ${url}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  let ref, answer;
  try {
    const slug = params.get('answer');
    if (slug) answer = await loadAnswer(slug);
    // an answer's node ids were checked against its own export version
    ref = checkRef(params.get('ref') || answer?.ref || 'main');
  } catch (e) { showError(e.message); return; }

  const select = $('#preset');
  select.innerHTML = '<option value="">— choose a question —</option>'
    + Object.entries(ANSWERS).map(([k, l]) => `<option value="answer:${k}">${esc(l)}</option>`).join('');
  if (params.get('answer')) select.value = `answer:${params.get('answer')}`;

  const versionP = loadVersion(ref);
  try { tree = await loadTree(ref); } catch (e) { showError(e.message); return; }
  const v = await versionP;
  $('#version').textContent = v ? `${v.label} · ${v.sha}` : `version unknown (${ref})`;

  const tip = $('#tooltip');
  view = new TreeView($('#tree'), tree, {
    onHover: (id, x, y) => {
      if (!id) { tip.hidden = true; return; }
      tip.innerHTML = nodeHtml(id);
      tip.style.left = `${Math.min(x + 14, innerWidth - 360)}px`; tip.style.top = `${y + 14}px`;
      tip.hidden = false;
    },
    onSelect: showDetails,
  });
  // the game's icons arrive later and are optional: until then (or on failure) nodes are circles
  loadSprites(ref).then((s) => { view.setSprites(s); document.body.dataset.icons = s ? 'on' : 'off'; });

  select.addEventListener('change', () => {
    if (select.value.startsWith('answer:')) location.search = `?answer=${encodeURIComponent(select.value.slice(7))}`;
  });
  $('#results').addEventListener('click', (e) => {
    const li = e.target.closest('[data-node]');
    if (!li) return;
    const ids = li.dataset.ids.split(',');           // identical copies: each click jumps to the next
    const i = (Number(li.dataset.i ?? -1) + 1) % ids.length;
    li.dataset.i = i;
    view.centreOn(ids[i]);
    showDetails(ids[i]);
  });
  $('#results').addEventListener('change', (e) => {
    if (!base || !e.target.matches('[data-all], [data-kind], [data-group]')) return;
    const checked = (attr) => [...document.querySelectorAll(`[${attr}]:checked`)].map((c) => c.getAttribute(attr));
    sel = { all: $('[data-all]') ? $('[data-all]').checked : true, kinds: checked('data-kind'), groups: checked('data-group') };
    render();
    const slug = params.get('answer');
    if (slug) syncUrl({ answer: slug, all: sel.all ? undefined : '0', for: sel.kinds.join(','), groups: sel.groups.join(',') });
  });
  $('#reset').addEventListener('click', () => view.fit());
  // Hover previews on the tree; leaving restores the selection.
  //  - a kind box on the map / a group heading: the selection plus it, its passives marked with a white ring
  //  - a "which words reach whom" row: only the passives with exactly that kind set
  const PREVIEW = '[data-map-kind], [data-map-all], [data-reach], [data-tier] > h4';
  $('#results').addEventListener('mouseover', (e) => {
    const box = e.target.closest(PREVIEW);
    if (!base || !box || box.dataset.preview) return;
    box.dataset.preview = '1';
    if (box.dataset.reach) {
      const all = base.kinds.map((k) => k.id);
      view.setHighlight(highlightOf(onlySet(filterAnswer(base, { kinds: all, groups: sel.groups }), box.dataset.reach)));
      return;
    }
    const p = previewOf(base, sel, box.dataset.mapKind ? { kind: box.dataset.mapKind }
      : 'mapAll' in box.dataset ? { all: true } : { group: box.parentElement.dataset.tier });
    view.setHighlight(highlightOf(p.view));
    view.setMarked(p.marked);
  });
  $('#results').addEventListener('mouseout', (e) => {
    const box = e.target.closest(PREVIEW);
    if (!base || !box || box.contains(e.relatedTarget)) return;
    delete box.dataset.preview;
    view.setMarked([]);
    view.setHighlight(highlightOf(filterAnswer(base, sel)));
  });

  if (answer) show(buildAnswer(tree, answer), true);
  document.body.dataset.ready = 'true';
}

main();
