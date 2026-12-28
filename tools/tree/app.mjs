// Page wiring: URL params, filter tables, side panel. Logic lives in facets.mjs / query.mjs; drawing in render.mjs.
// One filter page over the whole tree (docs/tools/tree-facets.md). No keyword search on the page: docs/tools/passive-tree-viewer.md.
import { cleanStat, nodeOptions, nodeType } from './query.mjs';
import { buildView, collapseRows, emptySelection, filterView, rowState, selectionFromUrl, selectionToUrl, tickRow } from './facets.mjs';
import { KB_URL, checkRef, loadTree, loadVersion } from './source.mjs';
import { TreeView } from './render.mjs';
import { loadSprites } from './sprites.mjs';
import { loadBackgrounds } from './backgrounds.mjs';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let tree, view;
let why = new Map(); // node id -> {group} for the passives on screen: what their lines are

function showError(msg) {
  const el = $('#error');
  el.textContent = msg;
  el.hidden = false;
}

function nodeHtml(id) {
  const n = tree.nodes[id];
  const items = (list) => list.map((s) => `<li>${esc(cleanStat(s))}</li>`).join('');
  const stats = items(n.stats || []);
  const options = nodeOptions(n, tree).map((o) => `<p class="muted">Choice: ${esc(o.name)}</p><ul>${items(o.stats)}</ul>`).join('');
  const w = why.get(id);
  return `<h3>${esc(n.name)}</h3><div class="type">${esc(nodeType(n))}${n.ascendancyId ? ` · ${esc(n.ascendancyId)}` : ''}</div>`
    + (stats ? `<ul>${stats}</ul>` : options ? '' : '<p class="muted">no stats</p>') + options
    + (w ? `<div class="why">${esc(w.group)}</div>` : '');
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

// What is on screen: the whole-tree view plus the selection ({colourBy, ticks}), docs/tools/tree-facets.md.
let base = null;
let sel = null;

const entryOf = (facet, key) => facet.entries.find((e) => e.key === key);
const swatch = (e) => `<span class="swatch" style="background:${esc(e.colour)}"></span>`;

function rowHtml(n) {
  // one swatch per value the passive has (label on hover)
  const marks = base.facets.flatMap((f) => n.keys[f.key].map((k) => {
    const e = entryOf(f, k);
    return `<span class="sw" data-sw="${esc(f.key)}" style="background:${esc(e.colour)}" title="${esc(f.label)}: ${esc(e.label)}"></span>`;
  })).join('');
  return `<li data-node="${esc(n.ids[0])}" data-ids="${esc(n.ids.join(','))}" title="${esc(n.stats.join('\n'))}">`
    + `<span class="t-${n.type}">${esc(n.name)}</span>${n.ids.length > 1 ? `<span class="times"> ×${n.ids.length}</span>` : ''}`
    + marks + '</li>';
}

/** One legend-filter table per facet; child rows indented. Swatch = the colour on the tree (when this facet colours it). */
function facetHtml(f, counts) {
  const colouring = sel.colourBy === f.key;
  const rows = f.entries.map((e) => {
    const state = rowState(base, sel, f.key, e.key);
    const cls = [state === 'off' ? 'off' : 'on', e.parent ? 'child' : '', counts[f.key][e.key] ? '' : 'empty'].filter(Boolean).join(' ');
    return `<tr data-entry="${esc(e.key)}" data-facet="${esc(f.key)}" class="${cls}" title="${esc(e.note || '')}">`
      + `<td><input type="checkbox" data-tick="${esc(f.key)}" value="${esc(e.key)}"${state === 'on' ? ' checked' : ''}`
      + `${state === 'some' ? ' data-some' : ''} aria-label="show ${esc(e.label)}"></td>`
      + `<td>${colouring ? swatch(e) : ''}</td><td>${esc(e.label)}</td><td class="n">${counts[f.key][e.key]}</td></tr>`;
  }).join('');
  return `<section class="facet${colouring ? ' colouring' : ''}" data-facet="${esc(f.key)}">`
    + `<h4><b>${esc(f.label)}</b><label class="cb" title="Colour the tree by this"><input type="radio" name="colourBy" data-colour="${esc(f.key)}"${colouring ? ' checked' : ''}> colour by</label></h4>`
    + `<table class="legend">${rows}</table></section>`;
}

/** Re-render the panel and the tree from `base` + `sel`. */
function render() {
  const v = filterView(base, sel);
  why = new Map(v.shown.map((n) => [n.id, {
    group: base.facets.map((f) => n.keys[f.key].map((k) => entryOf(f, k).label).join(', ')).join(' · '),
  }]));
  view.setMarked([]);
  view.setHighlight(v.colours);
  const problems = base.problems.map((p) => `<p class="kbwarn">check: ${esc(p)}</p>`).join('');
  const unknown = base.unknownLines.length
    ? `<p class="kbwarn">${base.unknownLines.length} stat line${base.unknownLines.length > 1 ? 's' : ''} not classified yet (the "Not classified" rows).</p>` : '';
  $('#results').innerHTML = `<h2>Filters <span class="count">${v.total} passives</span></h2>`
    + '<p class="hint">Tick rows to highlight passives: a passive shows when one of its stat lines matches every table. An empty table does not filter. Hover a row to preview it.</p>'
    + problems + unknown
    + base.facets.map((f) => facetHtml(f, v.counts)).join('')
    + v.sections.map((s) => `
      <section class="tier" data-section="${esc(s.entry.key)}">
        <h4>${swatch(s.entry)}${esc(s.entry.label)} <span class="count" data-count>${s.nodes.length}</span></h4>
        ${s.entry.note ? `<p class="note">${esc(s.entry.note)}</p>` : ''}
        <ol>${collapseRows(s.nodes).map(rowHtml).join('')}</ol>
      </section>`).join('');
  for (const cb of document.querySelectorAll('#results [data-some]')) cb.indeterminate = true;
}

/** Keep the selection in the URL: ?colour=<facet>&f.<facet>=<leaf ids>. */
function syncUrl() {
  const url = new URL(location.href);
  for (const k of [...url.searchParams.keys()]) if (k === 'colour' || k.startsWith('f.')) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(selectionToUrl(base, sel))) url.searchParams.set(k, v);
  history.replaceState(null, '', url);
}

async function loadKb() {
  const res = await fetch(KB_URL);
  if (!res.ok) throw new Error(`cannot load the knowledge base ${KB_URL}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  let ref, kb;
  try {
    kb = await loadKb();
    // the knowledge base was classified against its own export version
    ref = checkRef(params.get('ref') || kb.ref || 'main');
  } catch (e) { showError(e.message); return; }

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
  loadBackgrounds(tree, ref).then((b) => { view.setBackground(b); document.body.dataset.bg = b ? 'on' : 'off'; });
  setInterval(() => view.nextCentre(), 8000); // no class chosen: the base-class pictures take turns (POE2-014)

  $('#results').addEventListener('click', (e) => {
    const li = e.target.closest('[data-node]');
    if (!li) return;
    const ids = li.dataset.ids.split(',');           // identical copies: each click jumps to the next
    const i = (Number(li.dataset.i ?? -1) + 1) % ids.length;
    li.dataset.i = i;
    view.centreOn(ids[i]);
    showDetails(ids[i]);
  });
  let settled = null;   // "facet:entry" of a row just ticked/unticked under the mouse: no preview there
  $('#results').addEventListener('change', (e) => {
    if (e.target.matches('[data-colour]')) sel = { ...sel, colourBy: e.target.dataset.colour };
    else if (e.target.matches('[data-tick]')) sel = tickRow(base, sel, e.target.dataset.tick, e.target.value, e.target.checked);
    else return;
    // the row under the mouse stops previewing until the mouse leaves it, so the change shows at once
    const row = e.target.closest('[data-entry]');
    settled = row ? `${row.dataset.facet}:${row.dataset.entry}` : null;
    render();
    syncUrl();
  });
  // the whole legend row is the checkbox's label
  $('#results').addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-entry]');
    if (!row || e.target.closest('input')) return;
    row.querySelector('input[data-tick]').click();
  });
  $('#reset').addEventListener('click', () => view.fit());
  $('#clear').addEventListener('click', () => { sel = emptySelection(base); render(); syncUrl(); });
  // Hovering a legend row previews it: its passives show (as if ticked) and get a dashed white ring.
  $('#results').addEventListener('mouseover', (e) => {
    const row = e.target.closest('[data-entry]');
    if (!row || row.dataset.preview || settled === `${row.dataset.facet}:${row.dataset.entry}`) return;
    row.dataset.preview = '1';
    const p = filterView(base, sel, { facet: row.dataset.facet, entry: row.dataset.entry });
    view.setHighlight(p.colours);
    view.setMarked(p.marked);
  });
  $('#results').addEventListener('mouseout', (e) => {
    const row = e.target.closest('[data-entry]');
    if (!row || row.contains(e.relatedTarget)) return;
    settled = null;
    delete row.dataset.preview;
    view.setMarked([]);
    view.setHighlight(filterView(base, sel).colours);
  });

  base = buildView(tree, kb);
  sel = selectionFromUrl(base, params);
  render();
  document.body.dataset.ready = 'true';
}

main();
