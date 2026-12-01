// Canvas UI toolkit. Everything on the desktop is painted into one 2D canvas each time it changes
// (immediate mode): a paint function draws and, as it goes, registers hit regions for the pointer.
// Coordinates are CSS pixels; the canvas is scaled by the device pixel ratio behind the scenes.
import { icons } from './icons.js';

export const FONT = {
  ui: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  mono: '"IBM Plex Mono", Consolas, Menlo, monospace',
  serif: '"Fraunces", "Times New Roman", Georgia, serif',
  term: '"VT323", monospace',
  pixel: '"Press Start 2P", monospace',
};

const ICON_CACHE = new Map();
function drawIcon(c, spec, x, y, size, color, width) {
  c.save();
  c.translate(x, y);
  c.scale(size / 24, size / 24);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = color; c.lineWidth = width;
  c.fillStyle = color;
  for (const el of spec) {
    const p = new Path2D(el.d);
    if (el.fill) c.fill(p);
    c.stroke(p);   // his files stroke every element, filled ones too
  }
  c.restore();
}

export class Painter {
  constructor(ctx) {
    this.ctx = ctx;
    this.regions = [];
    this.hover = null;      // id of the region under the pointer, set by the desktop before painting
  }

  // ---- regions ----
  // r: { id, x, y, w, h, cursor, onClick(ev), onDown(ev), onUp(ev), onMove(ev), onWheel(dy), onDbl(ev), capture }
  region(r) { this.regions.push(r); return r; }
  hot(id) { return this.hover === id; }
  regionAt(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r;
    }
    return null;
  }

  // ---- shapes ----
  rrect(x, y, w, h, r) {
    const c = this.ctx;
    if (typeof r === 'number') r = [r, r, r, r];
    const [tl, tr, br, bl] = r;
    c.beginPath();
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y); c.arcTo(x + w, y, x + w, y + tr, tr);
    c.lineTo(x + w, y + h - br); c.arcTo(x + w, y + h, x + w - br, y + h, br);
    c.lineTo(x + bl, y + h); c.arcTo(x, y + h, x, y + h - bl, bl);
    c.lineTo(x, y + tl); c.arcTo(x, y, x + tl, y, tl);
    c.closePath();
  }
  fillRR(x, y, w, h, r, color) { this.rrect(x, y, w, h, r); this.ctx.fillStyle = color; this.ctx.fill(); }
  strokeRR(x, y, w, h, r, color, width = 1) { this.rrect(x, y, w, h, r); this.ctx.strokeStyle = color; this.ctx.lineWidth = width; this.ctx.stroke(); }
  rect(x, y, w, h, color) { this.ctx.fillStyle = color; this.ctx.fillRect(x, y, w, h); }
  line(x1, y1, x2, y2, color, width = 1) { const c = this.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
  // Soft drop shadow under a rounded rect.
  shadowRR(x, y, w, h, r, color, blur, dy = 0) {
    const c = this.ctx;
    c.save();
    c.shadowColor = color; c.shadowBlur = blur; c.shadowOffsetY = dy;
    this.fillRR(x, y, w, h, r, color);
    c.restore();
  }
  clip(x, y, w, h, r = 0) { this.ctx.save(); this.rrect(x, y, w, h, r); this.ctx.clip(); }
  unclip() { this.ctx.restore(); }

  // ---- text ----
  // style: { size, family, weight, color, align ('left'|'center'|'right'), baseline, letterSpacing, italic }
  font(s) {
    this.ctx.font = `${s.italic ? 'italic ' : ''}${s.weight || 400} ${s.size}px ${s.family || FONT.ui}`;
    this.ctx.letterSpacing = s.letterSpacing ? `${s.letterSpacing}px` : '0px';
  }
  text(str, x, y, s) {
    const c = this.ctx;
    this.font(s);
    c.fillStyle = s.color || '#000';
    c.textAlign = s.align || 'left';
    c.textBaseline = s.baseline || 'alphabetic';
    c.fillText(str, x, y);
    return c.measureText(str).width;
  }
  measure(str, s) { this.font(s); return this.ctx.measureText(str).width; }

  // Greedy word wrap. Returns an array of lines.
  wrap(str, width, s) {
    this.font(s);
    const out = [];
    for (const para of String(str).split('\n')) {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (this.ctx.measureText(test).width <= width || !line) line = test;
        else { out.push(line); line = w; }
      }
      out.push(line);
    }
    return out;
  }
  // Draws wrapped text, returns the height used.
  paragraph(str, x, y, width, s, lineHeight) {
    const lines = this.wrap(str, width, s);
    lines.forEach((l, i) => this.text(l, x, y + i * lineHeight, s));
    return lines.length * lineHeight;
  }

  // Wrapped text with inline runs: runs = [{ t, color, href }] laid out together. Returns height
  // and registers a region for each href piece.
  richParagraph(runs, x, y, width, s, lineHeight, onLink) {
    const c = this.ctx;
    this.font(s);
    const tokens = [];
    runs.forEach((r, ri) => {
      const parts = String(r.t).split(/(\s+)/);
      for (const p of parts) if (p) tokens.push({ t: p, run: r, space: /^\s+$/.test(p) });
    });
    let cx = 0, cy = 0;
    const place = [];
    for (const tk of tokens) {
      const w = c.measureText(tk.t).width;
      if (cx + w > width && cx > 0 && !tk.space) { cx = 0; cy += lineHeight; }
      if (tk.space && cx === 0) continue;
      place.push({ ...tk, x: x + cx, y: y + cy, w });
      cx += w;
    }
    for (const p of place) {
      this.text(p.t, p.x, p.y, { ...s, color: p.run.color || s.color });
      if (p.run.href) {
        this.region({ id: 'link:' + p.run.href + p.x + p.y, x: p.x, y: p.y - s.size, w: p.w, h: s.size * 1.3, cursor: 'pointer', onClick: () => onLink?.(p.run.href) });
      }
    }
    return cy + lineHeight;
  }

  // ---- icons (Lucide, 24-unit grid) ----
  // Large icons are drawn like scaled images, a touch soft. Each (name, size, colour, width)
  // is rendered once into a cached bitmap at device resolution so repaints stay cheap.
  icon(name, x, y, size, color, width = 2) {
    const c = this.ctx;
    const spec = icons[name] || icons.file;
    if (size < 28) { drawIcon(c, spec, x, y, size, color, width); return; }
    const d = Math.min(devicePixelRatio || 1, 2);
    const key = `${name}|${size}|${color}|${width}|${d}`;
    let bmp = ICON_CACHE.get(key);
    if (!bmp) {
      const pad = Math.ceil(size * 0.15);
      bmp = document.createElement('canvas');
      bmp.width = Math.ceil((size + pad * 2) * d); bmp.height = bmp.width;
      const bc = bmp.getContext('2d');
      bc.scale(d, d);
      drawIcon(bc, spec, pad, pad, size, color, width);   // crisp, as his tinted SVG bitmaps are
      bmp.pad = pad;
      ICON_CACHE.set(key, bmp);
    }
    c.drawImage(bmp, x - bmp.pad, y - bmp.pad, bmp.width / d, bmp.height / d);
  }
}

// Turns a Lucide-style SVG fragment into Path2D-ready strings, once per icon.
export function parseIcon(svg) {
  const out = [];
  const re = /<(path|circle|rect|line|polyline|polygon)\b([^>]*)\/>/g;
  let m;
  const attr = (s, n) => { const r = new RegExp(`\\b${n}="([^"]*)"`).exec(s); return r ? r[1] : null; };
  while ((m = re.exec(svg))) {
    const [, tag, a] = m;
    const fill = /fill="currentColor"/.test(a);
    if (tag === 'path') out.push({ d: attr(a, 'd'), fill });
    else if (tag === 'circle') { const cx = +attr(a, 'cx'), cy = +attr(a, 'cy'), r = +attr(a, 'r'); out.push({ d: `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`, fill }); }
    else if (tag === 'rect') {
      const x = +attr(a, 'x'), y = +attr(a, 'y'), w = +attr(a, 'width'), h = +attr(a, 'height'), r = +(attr(a, 'rx') || 0);
      out.push({ d: r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`, fill });
    } else if (tag === 'line') out.push({ d: `M${attr(a, 'x1')} ${attr(a, 'y1')}L${attr(a, 'x2')} ${attr(a, 'y2')}`, fill: false });
    else if (tag === 'polyline' || tag === 'polygon') {
      // points="x1 y1 x2 y2 ..." (commas allowed): pair the numbers up
      const n = attr(a, 'points').trim().split(/[\s,]+/).map(Number);
      let d = '';
      for (let i = 0; i + 1 < n.length; i += 2) d += `${i ? 'L' : 'M'}${n[i]} ${n[i + 1]}`;
      out.push({ d: d + (tag === 'polygon' ? 'z' : ''), fill });
    }
  }
  return out;
}

// A plain-text editor model for the Notepad: lines, caret, simple selection, undo-less.
export class TextModel {
  constructor(text = '') { this.set(text); }
  set(text) { this.lines = text.replace(/\r/g, '').split('\n'); this.row = this.lines.length - 1; this.col = this.lines[this.row].length; this.row = 0; this.col = 0; this.anchor = null; }
  get text() { return this.lines.join('\n'); }
  insert(s) {
    this.deleteSelection();
    const parts = s.replace(/\r/g, '').split('\n');
    const line = this.lines[this.row];
    const before = line.slice(0, this.col), after = line.slice(this.col);
    if (parts.length === 1) { this.lines[this.row] = before + parts[0] + after; this.col += parts[0].length; }
    else {
      this.lines.splice(this.row, 1, before + parts[0], ...parts.slice(1, -1), parts[parts.length - 1] + after);
      this.row += parts.length - 1; this.col = parts[parts.length - 1].length;
    }
  }
  backspace() {
    if (this.deleteSelection()) return;
    if (this.col > 0) { const l = this.lines[this.row]; this.lines[this.row] = l.slice(0, this.col - 1) + l.slice(this.col); this.col--; }
    else if (this.row > 0) { const prev = this.lines[this.row - 1]; this.col = prev.length; this.lines.splice(this.row - 1, 2, prev + this.lines[this.row]); this.row--; }
  }
  del() {
    if (this.deleteSelection()) return;
    const l = this.lines[this.row];
    if (this.col < l.length) this.lines[this.row] = l.slice(0, this.col) + l.slice(this.col + 1);
    else if (this.row < this.lines.length - 1) this.lines.splice(this.row, 2, l + this.lines[this.row + 1]);
  }
  move(dr, dc, select = false) {
    if (select && !this.anchor) this.anchor = { row: this.row, col: this.col };
    if (!select) this.anchor = null;
    if (dc) {
      if (dc < 0 && this.col === 0 && this.row > 0) { this.row--; this.col = this.lines[this.row].length; }
      else if (dc > 0 && this.col === this.lines[this.row].length && this.row < this.lines.length - 1) { this.row++; this.col = 0; }
      else this.col = Math.max(0, Math.min(this.lines[this.row].length, this.col + dc));
    }
    if (dr) { this.row = Math.max(0, Math.min(this.lines.length - 1, this.row + dr)); this.col = Math.min(this.col, this.lines[this.row].length); }
  }
  home(select) { if (select && !this.anchor) this.anchor = { row: this.row, col: this.col }; if (!select) this.anchor = null; this.col = 0; }
  end(select) { if (select && !this.anchor) this.anchor = { row: this.row, col: this.col }; if (!select) this.anchor = null; this.col = this.lines[this.row].length; }
  selectAll() { this.anchor = { row: 0, col: 0 }; this.row = this.lines.length - 1; this.col = this.lines[this.row].length; }
  selection() {
    if (!this.anchor) return null;
    const a = this.anchor, b = { row: this.row, col: this.col };
    const first = a.row < b.row || (a.row === b.row && a.col <= b.col) ? a : b;
    const last = first === a ? b : a;
    if (first.row === last.row && first.col === last.col) return null;
    return { from: first, to: last };
  }
  selectedText() {
    const s = this.selection(); if (!s) return '';
    if (s.from.row === s.to.row) return this.lines[s.from.row].slice(s.from.col, s.to.col);
    return [this.lines[s.from.row].slice(s.from.col), ...this.lines.slice(s.from.row + 1, s.to.row), this.lines[s.to.row].slice(0, s.to.col)].join('\n');
  }
  deleteSelection() {
    const s = this.selection();
    this.anchor = null;
    if (!s) return false;
    const head = this.lines[s.from.row].slice(0, s.from.col), tail = this.lines[s.to.row].slice(s.to.col);
    this.lines.splice(s.from.row, s.to.row - s.from.row + 1, head + tail);
    this.row = s.from.row; this.col = s.from.col;
    return true;
  }
}
