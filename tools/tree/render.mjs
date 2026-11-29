// Canvas view of the whole passive tree: draw, highlight, pan/zoom, hit-test.
import { nodeType, realNodes } from './query.mjs';
import { spriteOf } from './sprites.mjs';

const RADIUS = { keystone: 60, notable: 40, jewel: 35, mastery: 30, classStart: 50, ascendancy: 28, small: 22 };
const MIN_PX = { keystone: 3, notable: 2.2, jewel: 2, mastery: 1.5, classStart: 3, ascendancy: 1.5, small: 1.2 };
const BASE = { keystone: '#d8d2c2', notable: '#b7ad94', jewel: '#7fa3a8', mastery: '#6b6b6b', classStart: '#ffffff', ascendancy: '#9a8f7a', small: '#8a8578' };
const BG = '#0d0f12';
/** Below this on-screen size (px) a node's art is unreadable, so it's drawn as a circle. */
const ICON_MIN_PX = 10;

export class TreeView {
  constructor(canvas, tree, { onHover = () => {}, onSelect = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onHover = onHover;
    this.onSelect = onSelect;
    this.highlight = new Map(); // id -> colour
    this.marked = new Set();    // ids with a dashed white ring (hover preview)
    this.sprites = null; // the game's node art (sprites.mjs); null = circles only
    this.nodes = realNodes(tree).map(([id, n]) => ({ id, x: n.x, y: n.y, type: nodeType(n), raw: n }));
    this.byId = new Map(this.nodes.map((n) => [n.id, n]));
    this.edges = (tree.edges || [])
      .map((e) => [this.byId.get(String(e.from)), this.byId.get(String(e.to))])
      .filter(([a, b]) => a && b && !a.raw.hideConnection && !b.raw.hideConnection);
    this.bounds = { minX: tree.min_x, minY: tree.min_y, maxX: tree.max_x, maxY: tree.max_y };
    this.#bindInput();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.fit();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    this.dpr = dpr;
    this.draw();
  }

  fit() {
    const { minX, minY, maxX, maxY } = this.bounds;
    const w = this.canvas.width / this.dpr, h = this.canvas.height / this.dpr;
    this.scale = 0.95 * Math.min(w / (maxX - minX), h / (maxY - minY));
    this.ox = w / 2 - ((minX + maxX) / 2) * this.scale;
    this.oy = h / 2 - ((minY + maxY) / 2) * this.scale;
    this.draw();
  }

  /**
   * @param {Map<string, string|{colour:string, ring?:boolean, rings?:string[]}>} map node id -> colour, or
   *   {colour, ring: true} for a hollow ring (a condition the build breaks); `rings`: extra
   *   concentric rings around the node, one colour each (its kinds); empty = nothing highlighted
   */
  setHighlight(map) {
    this.highlight = new Map([...map].map(([id, v]) => [id, typeof v === 'string' ? { colour: v } : v]));
    this.draw();
  }

  /** Ids to mark with a dashed white ring on top of their highlight (empty = none). */
  setMarked(ids) {
    this.marked = new Set(ids);
    this.draw();
  }

  /** Use the official icons and frames from now on (null = back to circles). */
  setSprites(sprites) {
    this.sprites = sprites;
    this.draw();
  }

  centreOn(id, minScale = 0.25) {
    const n = this.byId.get(id);
    if (!n) return;
    const w = this.canvas.width / this.dpr, h = this.canvas.height / this.dpr;
    this.scale = Math.max(this.scale, minScale);
    this.ox = w / 2 - n.x * this.scale;
    this.oy = h / 2 - n.y * this.scale;
    this.selected = id;
    this.draw();
  }

  toScreen(n) { return [n.x * this.scale + this.ox, n.y * this.scale + this.oy]; }
  radius(n) { return Math.max(RADIUS[n.type] * this.scale, MIN_PX[n.type]); }

  draw() {
    if (!this.nodes) return;
    const { ctx } = this;
    const active = this.highlight.size > 0;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.strokeStyle = active ? 'rgba(120,120,120,0.18)' : 'rgba(150,150,150,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [a, b] of this.edges) {
      const [ax, ay] = this.toScreen(a), [bx, by] = this.toScreen(b);
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    }
    ctx.stroke();

    // dimmed (when something is highlighted): greyed art, or faded circles
    ctx.globalAlpha = active ? 0.25 : 1;
    for (const n of this.nodes) {
      if (this.highlight.has(n.id) || !this.#visible(n)) continue;
      if (this.#art(n, { off: active }, active ? 0.6 : 1)) continue;
      this.#dot(n, BASE[n.type], this.radius(n));
    }
    ctx.globalAlpha = 1;
    for (const n of this.nodes) {
      const h = this.highlight.get(n.id);
      if (!h || !this.#visible(n)) continue;
      // a ring = the build breaks the node's condition: greyed art (if any) inside the ring
      const state = h.ring ? { off: true } : { on: true };
      const art = this.#artSize(n, state) / 2;
      const r = art ? art + 2 : Math.max(this.radius(n), 4); // around the frame, not under it
      if (h.ring || art) {
        // ring (and its glow) first, so the glow doesn't tint the icon drawn on top
        const [x, y] = this.toScreen(n);
        ctx.strokeStyle = h.colour; ctx.lineWidth = art ? 3 : 2;
        if (!h.ring) { ctx.shadowColor = h.colour; ctx.shadowBlur = 8; }
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        this.#art(n, state);
        continue;
      }
      ctx.shadowColor = h.colour; ctx.shadowBlur = 8;
      this.#dot(n, h.colour, r);
      ctx.shadowBlur = 0;
    }
    // kind rings: concentric, outside the node (and its group ring)
    ctx.lineWidth = 2;
    for (const n of this.nodes) {
      const rings = this.highlight.get(n.id)?.rings;
      if (!rings?.length || !this.#visible(n)) continue;
      const [x, y] = this.toScreen(n);
      rings.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.beginPath(); ctx.arc(x, y, this.#outer(n) + 3 + 3 * i, 0, Math.PI * 2); ctx.stroke();
      });
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([3, 2]);
    for (const id of this.marked) {
      const n = this.byId.get(id);
      if (!n || !this.#visible(n)) continue;
      const [x, y] = this.toScreen(n);
      const r = this.#outer(n) + 3 + 3 * (this.highlight.get(id)?.rings?.length || 0);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([]);
    const sel = this.selected && this.byId.get(this.selected);
    if (sel) {
      const [x, y] = this.toScreen(sel);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      const r = Math.max(this.#artSize(sel, {}) / 2, this.radius(sel), 4);
      ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
    }
  }

  /** Radius of a node as drawn: its art (with frame) or its circle. */
  #outer(n) { return Math.max(this.#artSize(n, {}) / 2, this.radius(n), 4); }

  /** On screen (with a margin for the node's own size)? Off-screen nodes aren't drawn. */
  #visible(n) {
    const [x, y] = this.toScreen(n);
    const m = Math.max(this.radius(n), 120 * this.scale);
    const w = this.canvas.width / this.dpr, h = this.canvas.height / this.dpr;
    return x > -m && y > -m && x < w + m && y < h + m;
  }

  /** The node's art and its on-screen size (px), or null when it gets a circle instead. */
  #sprite(n, state) {
    const s = spriteOf(this.sprites, n.raw, state);
    const size = s ? (s.frame ?? s.icon).rect.w * this.scale : 0;
    return size >= ICON_MIN_PX ? { parts: [s.icon, s.frame].filter(Boolean), size } : null;
  }

  #artSize(n, state) { return this.#sprite(n, state)?.size ?? 0; }

  /** Draw the node's icon and frame; returns the drawn radius (px), or 0 if it has no art. */
  #art(n, state, alpha = 1) {
    const s = this.#sprite(n, state);
    if (!s) return 0;
    const { ctx } = this;
    const [x, y] = this.toScreen(n);
    const keep = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    for (const { image, rect } of s.parts) {
      const w = rect.w * this.scale, h = rect.h * this.scale;
      ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h, x - w / 2, y - h / 2, w, h);
    }
    ctx.globalAlpha = keep;
    return s.size / 2;
  }

  #dot(n, colour, r) {
    const { ctx } = this;
    const [x, y] = this.toScreen(n);
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (n.type === 'ascendancy') { ctx.strokeStyle = '#e0c070'; ctx.lineWidth = 1; ctx.stroke(); }
  }

  /** Nearest node under a screen point, or null. Highlighted nodes win ties. */
  hit(sx, sy) {
    let best = null, bestD = Infinity;
    for (const n of this.nodes) {
      const [x, y] = this.toScreen(n);
      const d = Math.hypot(x - sx, y - sy);
      const r = Math.max(this.radius(n), this.highlight.has(n.id) ? 6 : 4);
      if (d <= r && (d < bestD || (this.highlight.has(n.id) && !this.highlight.has(best?.id)))) { best = n; bestD = d; }
    }
    return best;
  }

  #bindInput() {
    const c = this.canvas;
    let drag = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [sx, sy] = pos(e);
      const k = Math.exp(-e.deltaY * 0.0015);
      this.ox = sx - (sx - this.ox) * k;
      this.oy = sy - (sy - this.oy) * k;
      this.scale *= k;
      this.draw();
    }, { passive: false });
    c.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; });
    window.addEventListener('mouseup', (e) => {
      if (drag && !drag.moved) {
        const n = this.hit(...pos(e));
        if (n) { this.selected = n.id; this.draw(); this.onSelect(n.id); }
      }
      drag = null;
    });
    c.addEventListener('mousemove', (e) => {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        if (drag.moved) { this.ox += dx; this.oy += dy; drag.x = e.clientX; drag.y = e.clientY; this.draw(); }
        return;
      }
      const [sx, sy] = pos(e);
      const n = this.hit(sx, sy);
      this.onHover(n ? n.id : null, e.clientX, e.clientY);
    });
    c.addEventListener('mouseleave', () => this.onHover(null));
  }
}
