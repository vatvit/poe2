// Page wiring: URL params, controls, side panel. Logic lives in query.mjs; drawing in render.mjs.
// Two sources of a result, one display: ?answer=<slug> (Claude's analysis) or ?q= (preset/keyword search).
import { PRESETS, buildAnswer, cleanStat, collapseRows, defaultSelection, filterAnswer, nodeType, pickList, runQuery } from './query.mjs';
import { answerUrl, checkRef, loadTree, loadVersion } from './source.mjs';
import { TreeView } from './render.mjs';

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

function showDetails(id) { $('#details').innerHTML = id ? nodeHtml(id) : ''; }

// What is on screen: the unfiltered result plus the selection (kinds = "my build has", groups = shown).
let base = null;
let sel = { kinds: [], groups: [] };

function rowHtml(n) {
  const kindsOf = (ids) => base.kinds.filter((k) => ids.includes(k.id));
  const badges = n.for?.length ? kindsOf(n.for).map((k) => `<span class="kb" title="${esc(k.label)}">${esc(k.short)}</span>`).join('') : '';
  const unmet = n.status === 'unmet'
    ? `<span class="unmet-why">⚠ only works if your build has only: ${esc(kindsOf(n.onlyWith).map((k) => k.label).join(', '))}</span>` : '';
  return `<li data-node="${esc(n.ids[0])}" data-ids="${esc(n.ids.join(','))}"${n.status === 'unmet' ? ' class="unmet"' : ''}`
    + ` title="${esc([...n.stats, n.why].filter(Boolean).join('\n'))}">`
    + `<span class="t-${n.type}">${esc(n.name)}</span>${n.ids.length > 1 ? `<span class="times"> ×${n.ids.length}</span>` : ''}`
    + badges + (n.needs ? `<span class="needs">needs ${esc(n.needs)}</span>` : '')
    + (n.why ? `<span class="why-inline"> — ${esc(n.why)}</span>` : '') + unmet + '</li>';
}

/** Re-render the panel and the tree from `base` + `sel`. */
function render() {
  const r = filterAnswer(base, sel);
  const map = new Map();
  why = new Map();
  for (const t of r.tiers) for (const n of t.nodes) {
    why.set(n.id, { group: t.label, why: [n.why, n.needs && `needs ${n.needs}`].filter(Boolean).join('; ') });
    if (t.shown && !map.has(n.id)) map.set(n.id, { colour: t.colour, ring: n.status === 'unmet' });
  }
  view.setHighlight(map);
  const missing = r.missing?.length
    ? `<p class="warn">${r.missing.length} id${r.missing.length > 1 ? 's' : ''} not in this tree version: ${esc(r.missing.join(', '))}</p>` : '';
  const summary = r.summary?.length ? `<ul class="summary">${r.summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
  const build = r.kinds?.length ? `<div class="build"><b>My build has:</b> ${r.kinds.map((k) =>
    `<label><input type="checkbox" data-kind="${esc(k.id)}"${sel.kinds.includes(k.id) ? ' checked' : ''}> ${esc(k.label)} <span class="kb">${esc(k.short)}</span></label>`).join('')}</div>` : '';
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
    kinds: fromUrl ? pickList(params.get('for'), r.kinds.map((k) => k.id), d.kinds) : d.kinds,
    groups: fromUrl ? pickList(params.get('groups'), r.tiers.map((t) => t.key), d.groups) : d.groups,
  };
  render();
}

function clear() {
  base = null;
  view.setHighlight(new Map());
  why = new Map();
  $('#results').innerHTML = '';
}

/** Replace the result-related URL params with `values` (empty values are dropped). */
function syncUrl(values) {
  const url = new URL(location.href);
  for (const k of ['q', 'answer', 'for', 'groups']) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(values)) if (v !== undefined && v !== null && v !== false) url.searchParams.set(k, v);
  history.replaceState(null, '', url);
}

function ask(q) {
  const query = q.trim();
  if (!query) { clear(); syncUrl({}); return; }
  show(runQuery(tree, query));
  syncUrl({ q: query });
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
  select.innerHTML = '<option value="">— quick search —</option>'
    + Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.label)}</option>`).join('');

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

  select.addEventListener('change', () => { $('#keyword').value = ''; ask(select.value); });
  $('#ask').addEventListener('submit', (e) => { e.preventDefault(); select.value = ''; ask($('#keyword').value); });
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
    if (!base || !e.target.matches('[data-kind], [data-group]')) return;
    const checked = (attr) => [...document.querySelectorAll(`[${attr}]:checked`)].map((c) => c.getAttribute(attr));
    sel = { kinds: checked('data-kind'), groups: checked('data-group') };
    render();
    const slug = params.get('answer');
    if (slug) syncUrl({ answer: slug, ref: undefined, for: sel.kinds.join(','), groups: sel.groups.join(',') });
  });
  $('#reset').addEventListener('click', () => view.fit());

  if (answer) {
    show(buildAnswer(tree, answer), true);
  } else {
    const q = params.get('q');
    if (q) {
      if (Object.hasOwn(PRESETS, q)) select.value = q; else $('#keyword').value = q;
      ask(q);
    }
  }
  document.body.dataset.ready = 'true';
}

main();
