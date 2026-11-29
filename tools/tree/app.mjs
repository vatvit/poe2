// Page wiring: URL params, controls, side panel. Logic lives in facets.mjs / query.mjs; drawing in render.mjs.
// Shows Claude's analysed answers (?answer=<slug>). No keyword search on the page: docs/tools/passive-tree-viewer.md.
import { cleanStat, nodeType } from './query.mjs';
import { buildAnswer, collapseRows, filterView, selectionFromUrl, selectionToUrl } from './facets.mjs';
import { ANSWERS, answerUrl, checkRef, kbUrl, loadTree, loadVersion } from './source.mjs';
import { TreeView } from './render.mjs';
import { loadSprites } from './sprites.mjs';
import { loadBackgrounds } from './backgrounds.mjs';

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

// What is on screen: the built answer plus the selection ({colourBy, ticks}), docs/tools/tree-facets.md.
let base = null;
let sel = null;

const entryOf = (facet, key) => facet.entries.find((e) => e.key === key);
const swatch = (e) => `<span class="swatch" style="background:${esc(e.colour)}"></span>`;

function rowHtml(n) {
  // one swatch per facet: the node's entry there (label on hover)
  const marks = base.facets.flatMap((f) => n.keys[f.key].map((k) => {
    const e = entryOf(f, k);
    return `<span class="sw" data-sw="${esc(f.key)}" style="background:${esc(e.colour)}" title="${esc(f.label)}: ${esc(e.label)}"></span>`;
  })).join('');
  return `<li data-node="${esc(n.ids[0])}" data-ids="${esc(n.ids.join(','))}"`
    + ` title="${esc([...n.stats, n.why].filter(Boolean).join('\n'))}">`
    + `<span class="t-${n.type}">${esc(n.name)}</span>${n.ids.length > 1 ? `<span class="times"> ×${n.ids.length}</span>` : ''}`
    + marks + (n.needs ? `<span class="needs">needs ${esc(n.needs)}</span>` : '')
    + (n.why ? `<span class="why-inline"> — ${esc(n.why)}</span>` : '') + '</li>';
}

/** Explainer boxes of a facet's values (who is inside whom). Documentation, not a filter. */
function mapBoxHtml(box) {
  const words = box.words?.length ? `<div class="words">${box.words.map((w) => `"${esc(w)}"`).join(' · ')}</div>` : '';
  const note = box.note ? `<div class="mnote">${esc(box.note)}</div>` : '';
  const kids = (box.children || []).map(mapBoxHtml).join('');
  return `<div class="mbox${box.value ? ' leaf' : ''}"><div class="mhead"><b>${esc(box.label)}</b></div>${words}${note}`
    + `${kids ? `<div class="mkids">${kids}</div>` : ''}</div>`;
}

/** One legend-filter table per facet: swatch = the colour on the tree (when this facet colours it). */
function facetHtml(f, counts) {
  const colouring = sel.colourBy === f.key;
  const rows = f.entries.map((e) => {
    const on = sel.ticks[f.key].includes(e.key);
    const words = e.words?.length ? `<div class="words">${e.words.map((w) => `"${esc(w)}"`).join(' · ')}</div>` : '';
    return `<tr data-entry="${esc(e.key)}" data-facet="${esc(f.key)}" class="${on ? 'on' : 'off'}" title="${esc(e.note || '')}">`
      + `<td><input type="checkbox" data-tick="${esc(f.key)}" value="${esc(e.key)}"${on ? ' checked' : ''} aria-label="show ${esc(e.label)}"></td>`
      + `<td>${colouring ? swatch(e) : ''}</td><td>${esc(e.label)}${words}</td><td class="n">${counts[f.key][e.key]}</td></tr>`;
  }).join('');
  const map = f.map ? `<details class="relmap"><summary>Who is inside whom</summary>${mapBoxHtml(f.map)}</details>` : '';
  return `<section class="facet${colouring ? ' colouring' : ''}" data-facet="${esc(f.key)}">`
    + `<h4><b>${esc(f.label)}</b><label class="cb" title="Colour the tree by this"><input type="radio" name="colourBy" data-colour="${esc(f.key)}"${colouring ? ' checked' : ''}> colour by</label></h4>`
    + `<table class="legend">${rows}</table>${map}</section>`;
}

/** Re-render the panel and the tree from `base` + `sel`. */
function render() {
  const v = filterView(base, sel);
  why = new Map(v.shown.map((n) => [n.id, {
    group: base.facets.map((f) => n.keys[f.key].map((k) => entryOf(f, k).label).join(', ')).join(' · '),
    why: [n.why, n.needs && `needs ${n.needs}`].filter(Boolean).join('; '),
  }]));
  view.setMarked([]);
  view.setHighlight(v.colours);
  const missing = base.missing.length
    ? `<p class="warn">${base.missing.length} id${base.missing.length > 1 ? 's' : ''} not in this tree version: ${esc(base.missing.join(', '))}</p>` : '';
  const problems = base.problems.map((p) => `<p class="warn">check: ${esc(p)}</p>`).join('');
  const summary = base.summary.length ? `<ul class="summary">${base.summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
  $('#results').innerHTML = `<h2>${esc(base.label)} <span class="count">${v.total}</span></h2>`
    + (base.question ? `<p class="muted">Q: ${esc(base.question)}</p>` : '') + summary + missing + problems
    + base.facets.map((f) => facetHtml(f, v.counts)).join('')
    + v.sections.map((s) => `
      <section class="tier" data-section="${esc(s.entry.key)}">
        <h4>${swatch(s.entry)}${esc(s.entry.label)} <span class="count" data-count>${s.nodes.length}</span></h4>
        ${s.entry.note ? `<p class="note">${esc(s.entry.note)}</p>` : ''}
        <ol>${collapseRows(s.nodes).map(rowHtml).join('')}</ol>
      </section>`).join('');
}

/** Show a built answer with its URL (or default) selection. */
function show(r) {
  base = r;
  sel = selectionFromUrl(r, params);
  render();
}

/** Keep the selection in the URL: ?answer=<slug>&colour=<facet>&f.<facet>=<entries>. */
function syncUrl() {
  const url = new URL(location.href);
  for (const k of [...url.searchParams.keys()]) if (k === 'colour' || k.startsWith('f.')) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(selectionToUrl(base, sel))) url.searchParams.set(k, v);
  history.replaceState(null, '', url);
}

/** An answer or knowledge base file next to the page. */
async function loadJson(url, what) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`cannot load ${what} ${url}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  let ref, answer, kb = null;
  try {
    const slug = params.get('answer');
    if (slug) answer = await loadJson(answerUrl(slug), 'answer');
    if (answer?.kb) kb = await loadJson(kbUrl(answer.kb), 'knowledge base');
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
  loadBackgrounds(tree, ref).then((b) => { view.setBackground(b); document.body.dataset.bg = b ? 'on' : 'off'; });
  setInterval(() => view.nextCentre(), 8000); // no class chosen: the base-class pictures take turns (POE2-014)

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
  let settled = null;   // "facet:entry" of a row just ticked/unticked under the mouse: no preview there
  $('#results').addEventListener('change', (e) => {
    if (!base) return;
    if (e.target.matches('[data-colour]')) sel = { ...sel, colourBy: e.target.dataset.colour };
    else if (e.target.matches('[data-tick]')) {
      const f = e.target.dataset.tick;
      const ticked = [...document.querySelectorAll(`[data-tick="${CSS.escape(f)}"]:checked`)].map((c) => c.value);
      sel = { ...sel, ticks: { ...sel.ticks, [f]: ticked } };
    } else return;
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
  // Hovering a legend row previews it: its passives show (even if unticked) and get a dashed white ring.
  $('#results').addEventListener('mouseover', (e) => {
    const row = e.target.closest('[data-entry]');
    if (!base || !row || row.dataset.preview || settled === `${row.dataset.facet}:${row.dataset.entry}`) return;
    row.dataset.preview = '1';
    const p = filterView(base, sel, { facet: row.dataset.facet, entry: row.dataset.entry });
    view.setHighlight(p.colours);
    view.setMarked(p.marked);
  });
  $('#results').addEventListener('mouseout', (e) => {
    const row = e.target.closest('[data-entry]');
    if (!base || !row || row.contains(e.relatedTarget)) return;
    settled = null;
    delete row.dataset.preview;
    view.setMarked([]);
    view.setHighlight(filterView(base, sel).colours);
  });

  if (answer) show(buildAnswer(tree, answer, kb));
  document.body.dataset.ready = 'true';
}

main();
