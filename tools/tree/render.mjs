// Canvas view of the whole passive tree: draw, highlight, pan/zoom, hit-test.
import { nodeType, realNodes } from './query.mjs';
import { spriteOf, drawSize } from './sprites.mjs';
import { GLYPH, isPlaceholderNode } from './backgrounds.mjs';
import { edgeArc, treeEdges } from './edges.mjs';

// tree units; about the size of the node's art (px / meta.scale), which a circle stands in for.
// Masteries and class starts have no art: they keep small markers (the ring's sockets show class starts).
const RADIUS = { keystone: 120, notable: 80, jewel: 70, mastery: 30, classStart: 50, ascendancy: 56, small: 44 };
const MIN_PX = { keystone: 3, notable: 2.2, jewel: 2, mastery: 1.5, classStart: 3, ascendancy: 1.5, small: 1.2 };
export const BASE = { keystone: '#d8d2c2', notable: '#b7ad94', jewel: '#7fa3a8', mastery: '#6b6b6b', classStart: '#ffffff', ascendancy: '#9a8f7a', small: '#8a8578' };
/** The game's look, sampled from an in-game screenshot (docs/tools/passive-tree-viewer.md, POE2-015). */
export const LOOK = { canvas: '#11141b', edge: '#57524a', edgeDim: 'rgba(87,82,74,0.35)' };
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
    this.background = null; // art behind the tree (backgrounds.mjs); null = plain canvas colour
    const placeholder = isPlaceholderNode(tree); // parked sub-trees the game doesn't offer
    this.nodes = realNodes(tree).filter(([, n]) => !placeholder(n)).map(([id, n]) => ({ id, x: n.x, y: n.y, type: nodeType(n), raw: n }));
    this.byId = new Map(this.nodes.map((n) => [n.id, n]));
    this.edges = treeEdges(tree)
      .map((e) => [this.byId.get(String(e.from)), this.byId.get(String(e.to)), e])
      .filter(([a, b]) => a && b && !a.raw.hideConnection && !b.raw.hideConnection)
      .map(([a, b, e]) => [a, b, edgeArc(e, a.raw, b.raw, tree.groups)]); // arc, or null = straight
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
   * @param {Map<string, string>} map node id -> its one colour (docs/tools/tree-facets.md, visual grammar);
   *   empty = nothing highlighted
   */
  setHighlight(map) {
    this.highlight = new Map(map);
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

  /** Draw the game's background art behind the tree from now on (null = plain fill). */
  setBackground(bg) {
    this.background = bg;
    this.centreIndex = 0;
    this.draw();
  }

  /** Show the next base-class picture in the centre ring (they take turns, POE2-014). */
  nextCentre() {
    if (!this.background?.centre?.length) return;
    this.centreIndex = (this.centreIndex + 1) % this.background.centre.length;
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
    ctx.fillStyle = LOOK.canvas;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.background) this.#drawBackground(active ? 0.35 : 1);

    ctx.strokeStyle = active ? LOOK.edgeDim : LOOK.edge;
    ctx.lineWidth = Math.min(4, Math.max(1.5, 8 * this.scale)); // thicker as you zoom in, like the game
    ctx.beginPath();
    for (const [a, b, arc] of this.edges) {
      const [ax, ay] = this.toScreen(a), [bx, by] = this.toScreen(b);
      ctx.moveTo(ax, ay);
      if (!arc) { ctx.lineTo(bx, by); continue; }
      const [cx, cy] = this.toScreen({ x: arc.cx, y: arc.cy });
      ctx.arc(cx, cy, arc.r * this.scale, arc.start, arc.end, arc.anticlockwise);
    }
    ctx.stroke();

    // not highlighted: greyed art, as the game shows a passive not taken; dimmed too while a highlight is on
    ctx.globalAlpha = active ? 0.25 : 1;
    for (const n of this.nodes) {
      if (this.highlight.has(n.id) || !this.#visible(n)) continue;
      if (this.#art(n, { off: true }, active ? 0.6 : 1)) continue;
      if (n.type === 'mastery' && this.background?.glyphs?.length) continue; // its glyph shows instead
      this.#dot(n, BASE[n.type], this.radius(n));
    }
    ctx.globalAlpha = 1;
    for (const n of this.nodes) {
      const colour = this.highlight.get(n.id);
      if (!colour || !this.#visible(n)) continue;
      const state = { on: true };
      const art = this.#artSize(n, state) / 2;
      const r = art ? art + 2 : Math.max(this.radius(n), 4); // around the frame, not under it
      ctx.shadowColor = colour; ctx.shadowBlur = 8;
      if (art) {
        // the one ring (and its glow) first, so the glow doesn't tint the icon drawn on top
        const [x, y] = this.toScreen(n);
        ctx.strokeStyle = colour; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        this.#art(n, state);
        continue;
      }
      this.#dot(n, colour, r);
      ctx.shadowBlur = 0;
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([3, 2]);
    for (const id of this.marked) {
      const n = this.byId.get(id);
      if (!n || !this.#visible(n)) continue;
      const [x, y] = this.toScreen(n);
      const r = this.#outer(n) + 3;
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

  /** Mastery glyphs (faded), then the centre picture, the ring and the ascendancy discs. */
  #drawBackground(alpha) {
    const { ctx } = this;
    const { layers, glyphs = [] } = this.background;
    ctx.globalAlpha = alpha * GLYPH.alpha;
    this.#drawPlaced(glyphs);
    ctx.globalAlpha = alpha;
    const centre = this.background.centre?.[this.centreIndex];
    this.#drawPlaced(centre ? [centre, ...layers] : layers);
    ctx.globalAlpha = 1;
  }

  /** Placed art (`{image, rect, scale, x, y}`, centred at x, y), skipping what is off screen. */
  #drawPlaced(parts) {
    const { ctx } = this;
    const w = this.canvas.width / this.dpr, h = this.canvas.height / this.dpr;
    for (const l of parts) {
      const { w: tw, h: th } = drawSize(l);
      const lw = tw * this.scale, lh = th * this.scale;
      const [x, y] = this.toScreen(l);
      if (x + lw / 2 < 0 || y + lh / 2 < 0 || x - lw / 2 > w || y - lh / 2 > h) continue;
      ctx.drawImage(l.image, l.rect.x, l.rect.y, l.rect.w, l.rect.h, x - lw / 2, y - lh / 2, lw, lh);
    }
  }

  /** Radius of a node as drawn: its art (with frame) or its circle. */
  #outer(n) { return Math.max(this.#artSize(n, {}) / 2, this.radius(n), 4); }

  /** On screen (with a margin for the node's own size)? Off-screen nodes aren't drawn. */
  #visible(n) {
    const [x, y] = this.toScreen(n);
    const m = Math.max(this.radius(n), 240 * this.scale);
    const w = this.canvas.width / this.dpr, h = this.canvas.height / this.dpr;
    return x > -m && y > -m && x < w + m && y < h + m;
  }

  /** The node's art and its on-screen size (px), or null when it gets a circle instead. */
  #sprite(n, state) {
    const s = spriteOf(this.sprites, n.raw, state);
    const size = s ? drawSize(s.frame ?? s.icon).w * this.scale : 0;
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
    for (const part of s.parts) {
      const { image, rect } = part;
      const { w: tw, h: th } = drawSize(part);
      const w = tw * this.scale, h = th * this.scale;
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
