// Canvas terminal: phosphor text with glow, a gentle tube bulge, a blinking block cursor.
// A line is an array of segments: { t: text, c: colour, u: underline, href, b: background }.

export const C = {
  fg: '#C7C7C7',
  dim: '#7A7A7A',
  white: '#FFFFFF',
  green: '#5BD25B',
  cyan: '#55FFFF',
  yellow: '#FFFF55',
  magenta: '#FF55FF',
  red: '#FF5555',
  blue: '#5555FF',
  orange: '#FFB040',
};

export class Term {
  // opts.el: size to this element instead of the window (terminal windows on the desktop).
  constructor(canvas, opts = {}) {
    this.opts = opts;
    this.canvas = canvas;
    this.view = canvas.getContext('2d');
    this.buf = document.createElement('canvas');
    this.ctx = this.buf.getContext('2d');
    this.lines = [];
    this.input = null;        // { prompt: segs, text, cursor } when the shell is reading
    this.footer = null;       // segments drawn at the very bottom
    this.overlay = null;      // fn(ctx, w, h, metrics) drawn on top of text (logos, effects)
    this.fullscreen = null;   // fn(ctx, w, h, metrics, t) that replaces the text view entirely
    this.cursorOn = true;
    this.showCursor = true;
    this.bulge = true;
    this.dirty = true;
    this.links = [];
    this.scroll = 0;          // rows scrolled back from the bottom
    this.alive = true;
    this.headless = !!opts.headless;   // draw only into this.buf; something else shows it
    this.metrics = null;               // { fs, lh, mx, my } overrides set by the current screen
    this.images = [];                  // drawings anchored to a line: { line, draw(ctx, x, y, term) }
    if (opts.el) {
      this.bulge = false;
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(opts.el);
    } else addEventListener('resize', () => this.resize());
    this.resize();
    this.fgDefault = null;             // colour for segments without one (the BIOS sets its cream)
    this.blink = setInterval(() => { this.cursorOn = !this.cursorOn; this.dirty = true; }, 560);
    const loop = (t) => { if (!this.alive) return; this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // Metrics for the current screen (BIOS, console, ...), as functions of the window size.
  setMetrics(fn) { this.metricsFn = fn; this.metrics = fn ? fn(this.w || innerWidth, this.h || innerHeight) : null; this.resize(); }

  destroy() {
    this.alive = false;
    clearInterval(this.blink);
    this.ro?.disconnect();
  }

  resize() {
    if (this.metricsFn) { const sz = this.opts.size?.(); this.metrics = this.metricsFn(sz ? sz.w : innerWidth, sz ? sz.h : innerHeight); }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const el = this.opts.el;
    const sz = this.opts.size?.();
    const w = sz ? Math.max(50, sz.w) : el ? Math.max(50, el.clientWidth) : innerWidth;
    const h = sz ? Math.max(50, sz.h) : el ? Math.max(50, el.clientHeight) : innerHeight;
    this.w = w; this.h = h; this.dpr = dpr;
    for (const c of [this.canvas, this.buf]) { c.width = Math.max(1, Math.floor(w * dpr)); c.height = Math.max(1, Math.floor(h * dpr)); }
    const m = this.metrics;
    if (m) {
      this.fs = m.fs; this.lh = m.lh; this.mx = m.mx; this.my = m.my;
    } else if (el || sz) {
      this.fs = this.opts.fs || 20;
      this.lh = this.opts.lh || Math.round(this.fs * 1.06);
      this.mx = this.opts.mx ?? 14;
      this.my = this.opts.my ?? 12;
    } else {
      // console look: font from the width, generous side and top margins
      this.fs = Math.round(Math.max(14, Math.min(20, w / 72)));
      this.lh = Math.round(this.fs * 1.3);
      this.mx = Math.round(w * 0.05);
      this.my = Math.round(h * 0.1 - this.lh / 2);
    }
    this.ctx.font = `${this.fs}px ${this.opts.font || 'VT323, monospace'}`;
    this.cw = this.ctx.measureText('M').width || this.fs * 0.5;
    this.cols = Math.max(20, Math.floor((w - this.mx * 2) / this.cw));
    this.rows = Math.max(6, Math.floor((h - this.my * 2 - this.lh * 1.5) / this.lh));
    this.dirty = true;
  }

  // ---- buffer API ----
  print(segs) {
    if (typeof segs === 'string') segs = [{ t: segs }];
    for (const line of this.wrap(segs)) this.lines.push(line);
    if (this.lines.length > 2000) this.lines.splice(0, this.lines.length - 2000);
    this.scroll = 0;
    this.dirty = true;
  }
  printLines(arr) { for (const l of arr) this.print(l); }
  clear() { this.lines = []; this.images = []; this.scroll = 0; this.dirty = true; }
  replaceLast(segs) { this.lines.pop(); this.print(segs); }

  wrap(segs) {
    // Hard-wrap a segment list to the column width; keep colours.
    const out = [];
    let cur = [], len = 0;
    for (const s of segs) {
      let t = String(s.t ?? '');
      while (t.length) {
        const room = this.cols - len;
        if (t.length <= room) { cur.push({ ...s, t }); len += t.length; t = ''; }
        else {
          let cut = t.lastIndexOf(' ', room);
          if (cut <= 0 || len > 0 && cut < room * 0.5) cut = room;
          if (cut <= 0) { out.push(cur); cur = []; len = 0; continue; }
          cur.push({ ...s, t: t.slice(0, cut) });
          out.push(cur); cur = []; len = 0;
          t = t.slice(cut).replace(/^ /, '');
        }
      }
    }
    out.push(cur);
    return out;
  }

  // ---- rendering ----
  frame(t) {
    if (this.fullscreen) { this.renderFull(t); return; }
    if (!this.dirty && !this.overlay?.animated) return;
    this.dirty = false;
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.opts.bg || '#0a0a0a';
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.font = `${this.fs}px ${this.opts.font || 'VT323, monospace'}`;
    ctx.textBaseline = 'top';
    this.links = [];

    const all = this.lines.slice();
    if (this.input) {
      const inp = this.input;
      const promptSegs = inp.prompt;
      const promptLen = promptSegs.reduce((n, s) => n + s.t.length, 0);
      const wrapped = this.wrap([...promptSegs, { t: inp.text || ' ', c: C.fg }]);
      all.push(...wrapped);
      this._cursorAbs = promptLen + inp.cursor;
      this._cursorLine = all.length - wrapped.length;
    } else this._cursorLine = -1;

    const end = Math.max(0, all.length - this.scroll);
    const start = Math.max(0, end - this.rows);
    for (let i = start; i < end; i++) this.drawLine(all[i], this.mx, this.my + (i - start) * this.lh);
    for (const im of this.images) {
      if (im.line < start || im.line >= end) continue;
      ctx.save(); im.draw(ctx, this.mx, this.my + (im.line - start) * this.lh, this); ctx.restore();
    }

    // cursor
    if (this.showCursor && this.cursorOn && this._cursorLine >= 0 && this.scroll === 0) {
      const row = Math.floor(this._cursorAbs / this.cols);
      const col = this._cursorAbs % this.cols;
      const li = this._cursorLine + row;
      if (li >= start && li < end) {
        // his block: bright white, 0.6 of a cell wide, two pixels short of the line height
        ctx.fillStyle = C.white;
        ctx.fillRect(this.mx + col * this.cw, this.my + (li - start) * this.lh, Math.max(1, Math.floor(this.cw * 0.6)), this.lh - 2);
      }
    }

    if (this.footer) {
      // his hint line: 0.78em at the console box's bottom edge, at 55%
      const m = this.metrics || {};
      const fs = m.footFs ?? Math.round(this.fs * 0.78), y = m.footY ?? this.h - this.my - fs - 4;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.font = `${fs}px VT323, monospace`;
      let x = m.footX ?? this.mx;
      for (const s of this.footer) { ctx.fillStyle = s.c || C.fg; ctx.fillText(s.t, x, y); x += ctx.measureText(s.t).width; }
      ctx.restore();
    }

    if (this.overlay) this.overlay.draw(ctx, this.w, this.h, this, t);
    this.present();
  }

  drawLine(segs, x, y) {
    const { ctx } = this;
    for (const s of segs) {
      if (!s.t) continue;
      const w = s.t.length * this.cw;
      if (s.b) { ctx.fillStyle = s.b; ctx.fillRect(x, y, w, this.lh); }
      const col = s.c || this.fgDefault || C.fg;
      const ty = y;   // top baseline, as his renderer draws every console line
      if (this.opts.fringe) { ctx.fillStyle = 'rgba(220,50,70,0.55)'; ctx.fillText(s.t, x + this.opts.fringe, ty); ctx.fillStyle = 'rgba(40,140,220,0.55)'; ctx.fillText(s.t, x - this.opts.fringe, ty); }
      ctx.fillStyle = col;
      ctx.fillText(s.t, x, ty);
      if (s.u || s.href) ctx.fillRect(x, y + this.lh * 0.9, w, Math.max(1, this.fs / 14));
      if (s.href) this.links.push({ x, y, w, h: this.lh, href: s.href });
      x += w;
    }
  }

  renderFull(t) {
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fullscreen(ctx, this.w, this.h, this, t);
    this.present();
  }

  // Copy the text buffer to the screen in thin strips, narrowing toward the top and
  // bottom edges, so the picture looks like it sits on curved glass.
  present() {
    if (this.headless) return;
    const v = this.view, b = this.buf;
    const W = b.width, H = b.height;
    v.setTransform(1, 0, 0, 1, 0, 0);
    v.fillStyle = '#000';
    v.fillRect(0, 0, W, H);
    if (!this.bulge) { v.drawImage(b, 0, 0); return; }
    const strip = Math.max(2, Math.round(3 * this.dpr));
    for (let y = 0; y < H; y += strip) {
      const ny = (y + strip / 2) / H * 2 - 1;
      const k = 1 - 0.022 * ny * ny;
      const dw = W * k;
      v.drawImage(b, 0, y, W, strip, (W - dw) / 2, y, dw, strip);
    }
  }

  linkAt(px, py) {
    return this.links.find((l) => px >= l.x && px <= l.x + l.w && py >= l.y && py <= l.y + l.h);
  }
}
