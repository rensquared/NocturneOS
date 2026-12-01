// Power-on self test, kernel messages, init, BIOS setup, shutdown and the blue screen.
import { C } from './term.js';
import { ME } from './content.js';
import * as snd from './sound.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The boot messages as on the owner's screenshot of his site (2026-10-12: "this page in the screenshot that
// we used to have"), word for word for its fifteen lines; the drive and mount lines after them are ours.
export const KERNEL = [
  'Linux version 2.2.14 (root@codr) (gcc version 2.7.2.3) #1 Mon Jan 4 09:15:00 BRT 1999',
  'Detected 166.413 MHz processor.',
  'Console: colour VGA+ 80x25',
  'Calibrating delay loop... 332.59 BogoMIPS',
  'Memory: 31292k/32768k available (940k kernel code, 412k reserved, 244k data)',
  'CPU: Intel Pentium MMX stepping 03',
  "Checking 'hlt' instruction... OK.",
  'POSIX conformance testing by UNIFIX',
  'PCI: PCI BIOS revision 2.10 entry at 0xfd994',
  'PCI: Using configuration type 1',
  'PCI: Probing PCI hardware',
  'Linux NET4.0 for Linux 2.2',
  'Based upon Swansea University Computer Society NET3.039',
  'NET4: Unix domain sockets 1.0 for Linux NET4.0.',
  'NET4: Linux TCP/IP 1.0 for NET4.0',
  'hda: QUANTUM-CLASS 2.1GB, ATA DISK drive',
  'hdc: 24X CD-ROM, ATAPI CDROM drive',
  'Partition check:',
  ' hda: hda1 hda2',
  'VFS: Mounted root (ext2 filesystem) readonly.',
  'Freeing unused kernel memory: 64k freed',
];

const INIT = [
  'Mounting /proc filesystem:',
  'Activating swap partitions:',
  `Setting hostname ${ME.host}:`,
  'Checking root filesystem (ext2):',
  'Remounting root filesystem RW:',
  'Loading sound module (sb):',
  'Bringing up interface lo:',
  'Bringing up interface eth0:',
  'Starting system logger:',
  'Starting cron daemon:',
];

// His badge (licensed, Content & Contact Rights Licensing Agreement): the Energy Star image
// (/energy-star.svg, from his site) in the top right corner, 140..240px wide (16% of the width),
// flush with the text margins, amber glow of a tenth of its width, and the green caption
// "EPA POLLUTION PREVENTER" stretched to the badge width under it with its own glow.
let STAR = null;
function star(onload) {
  if (!STAR) { STAR = new Image(); STAR.onload = () => onload?.(); STAR.src = 'energy-star.svg'; }   // relative: nocturne serves this page under /launch/
  return STAR.complete && STAR.naturalWidth ? STAR : null;
}
export function drawBadge(ctx, w, h, term, alpha = 1) {
  const img = star(() => { term.dirty = true; });
  if (!img) return;
  const a = Math.max(140, Math.min(240, w * 0.16));
  const f = a * (img.naturalHeight / img.naturalWidth);
  const x = w - term.mx - a, y = term.my;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(255, 200, 90, 0.85)';
  ctx.shadowBlur = Math.floor(a * 0.1);
  ctx.drawImage(img, x, y, a, f);
  const caption = 'EPA POLLUTION PREVENTER';
  ctx.font = 'bold 100px VT323, monospace';
  const px = Math.floor(100 * (a / ctx.measureText(caption).width));
  ctx.font = `bold ${px}px VT323, monospace`;
  ctx.fillStyle = '#36d44d';
  ctx.shadowColor = 'rgba(120, 255, 140, 0.85)';
  ctx.shadowBlur = Math.floor(a * 0.08);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(caption, x, y + f + 2);
  ctx.restore();
}

// His splash art: a 1008px square PNG of white dithered hands; his code cuts this box from it and fills it
// with his ink (source-in), smoothing off. The path is relative so it loads under nocturne's /launch/ too.
const SPLASH_ART = { src: 'boot/splash-white.png', box: { x: 28, y: 274, w: 945, h: 441 }, aspect: 945 / 441, ink: '#EDEAE0' };
let splashImg = null, splashFailed = false;
export function splashImage() {
  if (splashFailed) return null;
  if (!splashImg) { splashImg = new Image(); splashImg.onerror = () => { splashFailed = true; }; splashImg.src = SPLASH_ART.src; }
  return splashImg.complete && splashImg.naturalWidth > 0 ? splashImg : null;
}
function tintedSplash(w, h) {
  const img = splashImage();
  if (!img) return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), b = SPLASH_ART.box;
  c.imageSmoothingEnabled = false;
  c.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, w, h);
  c.globalCompositeOperation = 'source-in'; c.fillStyle = SPLASH_ART.ink; c.fillRect(0, 0, w, h);
  return cv;
}

// Text metrics as his site computes them (CSS px): the type size comes from the height,
// 16..25px at height/34; text sits on a top baseline.
const basePx = (h) => Math.max(16, Math.min(25, Math.floor(h / 34)));
// BIOS colours: cream text, white "hot" words, the blue square, the red chipset tag.
export const BIOS = { fg: '#e8dfc3', hot: '#ffffff', square: '#3232cc', tag: '#d43636', star: '#f5b800', caption: '#36d44d' };
// POST: line height 1.22, margins 5.5vw / 6vh.
export const BIOS_METRICS = (w, h) => {
  const fs = basePx(h);
  const lh = fs * 1.22;   // his: not rounded
  return { fs, lh, mx: Math.floor(w * 0.055), my: Math.floor(h * 0.06) };
};
// Console: a box inset 4.5% of the width on every side, text padded 0.4em inside it, line
// height 1.2; the hint footer sits at the box's bottom edge in 0.78em type.
export const TTY_METRICS = (w, h) => {
  const fs = basePx(h), r = Math.floor(w * 0.045), pad = Math.floor(fs * 0.4);
  const lh = Math.floor(fs * 1.2), footFs = Math.floor(fs * 0.78);
  return { fs, lh, mx: r + pad, my: r + pad, footX: r, footY: h - r - footFs - 4, footFs };
};

// The badge as a dot-matrix picture (for the handheld boot and the console banner): a shaded
// sun over a circuit line, filled so the dither reads as tone like an old bitmap.
export function ditherBadge(w, h, color, dot = 3) {
  const src = document.createElement('canvas'); src.width = w; src.height = h;
  const c = src.getContext('2d');
  const cx = w * 0.5, cy = h * 0.72, R = h * 0.56;
  // sun: radial shade, bright rim
  const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.5, R * 0.1, cx, cy, R);
  g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(0.7, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, Math.PI, 0); c.closePath(); c.fill();
  // rays
  c.strokeStyle = 'rgba(0,0,0,.9)'; c.lineCap = 'round'; c.lineWidth = h * 0.06;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.08 + i * 0.14);
    c.beginPath(); c.moveTo(cx + Math.cos(a) * R * 1.18, cy + Math.sin(a) * R * 1.18); c.lineTo(cx + Math.cos(a) * R * 1.45, cy + Math.sin(a) * R * 1.45); c.stroke();
  }
  // circuit line through the sun, cut out in light
  c.globalCompositeOperation = 'destination-out';
  c.lineWidth = h * 0.09; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(cx - R * 1.3, cy - R * 0.25); c.lineTo(cx - R * 0.45, cy - R * 0.25); c.lineTo(cx - R * 0.2, cy - R * 0.55); c.lineTo(cx + R * 0.15, cy - R * 0.55); c.lineTo(cx + R * 0.4, cy - R * 0.25); c.lineTo(cx + R * 1.3, cy - R * 0.25); c.stroke();
  c.globalCompositeOperation = 'source-over';
  // ground line
  c.fillStyle = 'rgba(0,0,0,1)'; c.fillRect(w * 0.06, cy + h * 0.04, w * 0.88, h * 0.07);
  const img = c.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d');
  o.fillStyle = color;
  const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  for (let y = 0; y < h; y += dot) for (let x = 0; x < w; x += dot) {
    let a = 0, n = 0;
    for (let yy = y; yy < Math.min(h, y + dot); yy++) for (let xx = x; xx < Math.min(w, x + dot); xx++) { a += img[(yy * w + xx) * 4 + 3]; n++; }
    const v = a / n / 255;
    if (v > (bayer[(y / dot) % 4][(x / dot) % 4] + 0.5) / 16) o.fillRect(x, y, dot - 1, dot - 1);
  }
  return out;
}

export class Boot {
  constructor(term, hooks) {
    this.term = term;
    this.hooks = hooks;
    this.skip = false;
    this.fast = false;
    this.setup = false;
    this.token = 0;
  }

  cancel() { this.token++; }

  // Waits ms of real time, as his phases run on performance.now(): counting 30 ms timer steps stretched the
  // splash to 7-12 s on a busy page. Time spent in the setup screen does not count; fast mode runs 4x.
  async wait(ms, tok) {
    const step = 30, rate = this.fast ? 4 : 1;
    let last = performance.now(), done = 0;
    while (done < ms) {
      if (tok !== this.token) throw new Error('cancelled');
      while (this.setup) { await sleep(50); if (tok !== this.token) throw new Error('cancelled'); last = performance.now(); }
      if (this.skip) return;
      await sleep(Math.min(step, Math.max(1, (ms - done) / rate)));
      const now = performance.now();
      done += (now - last) * rate;
      last = now;
    }
  }

  // Keys during the POST: DEL or F2 open setup; any other key (not a modifier) boots once the
  // status line says ready. Nothing fast-forwards.
  key(e) {
    if ((e.key === 'Delete' || e.key === 'F2') && this.phase === 'post' && !this.setup) { this.openSetup(); return true; }
    if (this.setup) { this.setupKey(e); return true; }
    if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock', 'Tab'].includes(e.key)) this.anyKey();
    return true;
  }

  async run() {
    const tok = ++this.token;
    const t = this.term;
    this.skip = false; this.fast = false;
    snd.resetBoot();
    t.clear();
    t.input = null;
    t.footer = null;
    t.fullscreen = null;
    try {
      await this.post(tok);
      await this.lilo(tok);
      await this.kernel(tok);
      await this.init(tok);
    } catch (e) {
      if (e.message === 'cancelled') return false;
      throw e;
    }
    t.overlay = null;
    t.clear();
    return true;
  }

  // The POST runs on his clock: a second of black, then each line at its millisecond, the
  // memory count over 2.5 s, and at 15 s a status line: "Loading system resources ... N%"
  // while the assets warm up (at least 1.5 s, at most 20 s), then a blinking "Press any key".
  // Any key or click boots; after 20 s of nothing the machine boots by itself.
  async post(tok) {
    const t = this.term;
    this.phase = 'post';
    t.setMetrics(BIOS_METRICS);
    t.showCursor = false;
    t.fgDefault = BIOS.fg;
    this.ready = false; this.go = false; this.postStart = performance.now();
    t.overlay = { animated: true, draw: (ctx, w, h, term) => this.drawPostChrome(ctx, w, h, term) };
    const timeline = [
      [0, [{ t: '█', c: BIOS.square }, { t: ' Award Modular BIOS v4.51PG, An Energy Star Ally' }]],
      [300, '  Copyright (C) 1984-99, Award Software, Inc.'],
      [600, ''],
      [3000, 'AOpen AP5T R2.30 Apr.13.1997    AOpen Inc.'],
      [3500, 'Intel 430TX PCI BIOS for AP5T V.2.30'],
      [4000, 'Check System Health OK, VCore = 2.80V'],
      [4400, ''],
      [4800, 'Main Processor  : INTEL PENTIUM MMX 166MHz'],
      [5200, 'memory'],
      [7900, ''],
      [8200, 'Award Plug and Play BIOS Extension v1.0A'],
      [8600, '  Initialize Plug and Play Cards...'],
      [9000, '  Card-01: Creative SB16 PnP'],
      [9600, '  Card-02: 3Com EtherLink XL PCI'],
      [10700, '  PNP Init Completed'],
      [10900, ''],
      [11500, '  Detecting HDD Primary Master   ... WDC AC22100H'],
      [12500, '  Detecting HDD Secondary Master ... LG CD-ROM CRD-8160B'],
      [12700, ''],
      [13000, [{ t: 'DHARMA Initiative: Station ' }, { t: '3', c: BIOS.hot }, { t: ' (' }, { t: 'Swan', c: BIOS.hot }, { t: ')' }]],
      [14000, 'Asset tag: 4-8-15-16-23-42        Push every 108 min'],
    ];
    const POST_BLACK = 1000, POST_END = 15000, MEM_MS = 2500, MEM_TOTAL = 32768;
    const at = () => performance.now() - this.postStart - POST_BLACK;
    await this.wait(POST_BLACK, tok);
    let i = 0, memLine = -1, memStart = 0;
    while (i < timeline.length || at() < POST_END) {
      const now = at();
      while (i < timeline.length && timeline[i][0] <= now) {
        const l = timeline[i][1];
        if (l === 'memory') { t.print(''); memLine = t.lines.length - 1; memStart = timeline[i][0]; } else t.print(l);
        i++;
      }
      if (memLine >= 0) {
        const p = Math.max(0, Math.min(1, (now - memStart) / MEM_MS)), step = Math.max(64, Math.floor(MEM_TOTAL / 28));
        const k = p >= 1 ? MEM_TOTAL : Math.floor(Math.floor(p * MEM_TOTAL) / step) * step;
        t.lines[memLine] = [{ t: `Memory Testing  : ${(p >= 1 ? `${MEM_TOTAL}K OK` : `${k}K`).padStart(11, ' ')}` }];
        t.dirty = true;
        if (p >= 1) memLine = -1;
      }
      await this.wait(30, tok);
    }
    // status line: loading, then press any key; boot on a key/click or after 20 s idle
    const loadStart = performance.now(), MIN_MS = 1500, MAX_MS = 20000, IDLE_MS = 20000;
    this.loadStart = loadStart;
    let readyAt = 0;
    while (!this.go) {
      const el = performance.now() - loadStart;
      if (!this.ready && (this.assetsReady() && el >= MIN_MS || el >= MAX_MS)) { this.ready = true; readyAt = performance.now(); t.dirty = true; }
      if (this.ready && performance.now() - readyAt >= IDLE_MS) this.go = true;
      await this.wait(30, tok);
    }
    snd.boot();
  }

  // Assets the desktop needs (wallpapers, the sounds): true once they are all in.
  assetsReady() {
    if (!this.preloaded) {
      this.preloaded = { n: 0, done: 0, at: performance.now() };
      const list = ['wallpapers/clankers.png', 'wallpapers/cream.png', 'wallpapers/dharma.png', 'sound/computer-click.wav', 'sound/computer-ambient.mp3'];
      this.preloaded.n = list.length;
      for (const src of list) {
        const ok = () => { this.preloaded.done++; };
        if (/\.(png|jpe?g|webp|gif|svg)$/i.test(src)) { const im = new Image(); im.onload = ok; im.onerror = ok; im.src = src; } else fetch(src).then(ok).catch(ok);
      }
    }
    return this.preloaded.done >= this.preloaded.n;
  }
  // Fraction shown by "Loading system resources": assets in, capped by the 1.5 s minimum.
  loadProgress() {
    if (!this.preloaded) return 0;
    const a = this.preloaded.n ? Math.min(1, this.preloaded.done / this.preloaded.n) : 1;
    const b = Math.min(1, (performance.now() - this.loadStart) / 1500);
    return Math.min(a, b);
  }
  // A key (not a modifier) or a click once the status line says ready.
  anyKey() { if (this.phase === 'post' && this.ready && !this.setup) this.go = true; }

  // The two footer lines sit two line heights above the bottom margin, on a top baseline;
  // "DEL" and the handle are white, the handle underlined; the chipset tag is red, top right.
  drawPostChrome(ctx, w, h, term) {
    drawBadge(ctx, w, h, term);
    const fs = term.fs, lh = term.lh, mx = term.mx, my = term.my;
    ctx.save();
    ctx.font = `${fs}px VT323, monospace`;
    ctx.textBaseline = 'top';
    const y1 = h - my - 2 * lh, y2 = y1 + lh;
    let x = mx;
    for (const [t, hot] of [['Press ', false], ['DEL', true], [' to enter SETUP', false]]) {
      ctx.fillStyle = hot ? BIOS.hot : BIOS.fg;
      ctx.fillText(t, x, y1);
      x += ctx.measureText(t).width;
    }
    const id = '03/05/1999-i430TX-W977-2A59IG29C-00';
    ctx.fillStyle = BIOS.fg;
    ctx.fillText(id, mx, y2);
    const hx = mx + ctx.measureText(id + '  ').width;
    const handle = `@${ME.handle}`;
    ctx.fillStyle = BIOS.hot;
    ctx.fillText(handle, hx, y2);
    const hw = ctx.measureText(handle).width;
    ctx.fillRect(hx, y2 + fs * 0.95, hw, Math.max(1, fs * 0.06));
    const tag = 'BX', tagPx = Math.max(14, fs * 0.9);
    ctx.font = `bold ${tagPx}px VT323, monospace`;
    ctx.fillStyle = BIOS.tag;
    ctx.fillText(tag, w - mx * 0.4 - ctx.measureText(tag).width, my * 0.4);
    if (window.__retro) window.__retro.postFooter = `${id} ${tag}`;   // for tools/check.cjs
    // the status line one line under the last POST line, once the POST is through
    if (performance.now() - this.postStart >= 1000 + 15000) {
      ctx.font = `${fs}px VT323, monospace`;
      ctx.fillStyle = BIOS.fg;
      const sy = my + (term.lines.length + 1) * lh;
      if (this.ready) { if (term.cursorOn) ctx.fillText('> Press any key to boot ...', mx, sy); }
      else ctx.fillText(`  Loading system resources ... ${Math.floor(this.loadProgress() * 100)}%`, mx, sy);
    }
    ctx.restore();
    const link = ME.links.find((l) => l.label === 'X') || ME.links[0];
    term.links.push({ x: hx, y: y2, w: hw, h: lh, href: link?.href || '#' });
  }

  // LILO: one line that grows dots over 1.8 s, in the console box.
  async lilo(tok) {
    const t = this.term;
    this.phase = 'lilo';
    t.overlay = null;
    t.fgDefault = null;
    t.setMetrics(TTY_METRICS);
    t.clear();
    const dots = [[0, ''], [250, '.'], [500, '..'], [750, '...'], [1000, '....'], [1250, '......'], [1500, '........']];
    const start = performance.now();
    t.print('LILO loading linux ');
    let i = 0;
    while (performance.now() - start < 1800) {
      const el = performance.now() - start;
      while (i < dots.length && dots[i][0] <= el) { t.lines[0] = [{ t: 'LILO loading linux ' + dots[i][1] }]; t.dirty = true; i++; }
      await this.wait(30, tok);
    }
  }

  // Lines on a clock: print each when its moment comes, then hold until the phase ends.
  async timed(tok, lines, phaseMs) {
    const t = this.term, start = performance.now();
    let i = 0;
    while (performance.now() - start < phaseMs) {
      const el = performance.now() - start;
      while (i < lines.length && lines[i][0] <= el) { t.print(lines[i][1]); i++; }
      await this.wait(30, tok);
    }
  }

  // His X splash, the only startup screen (owner 2026-10-12): his two hands (boot/splash-white.png,
  // licensed, cut to his box and tinted his ink, with his soft glow pass), "LOADING..." with a glow and
  // a bar that fills over 4 s, then 0.4 s of black before the desktop.
  async splash(tok) {
    const t = this.term;
    this.phase = 'init';
    t.clear(); t.input = null; t.footer = null; t.overlay = null;
    const start = performance.now(), SPLASH = 4000, FLASH = 400;
    t.fullscreen = (ctx, w, h, term) => {
      const dpr = 1, el = performance.now() - start;
      ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, w, h);
      if (el >= SPLASH) return;
      const s = Math.floor(Math.min(w * 0.38, h * 0.58)), cx = w / 2, cy = Math.floor(h * 0.45);
      const bw = Math.floor(s * 0.66), bh = Math.floor(bw / SPLASH_ART.aspect);
      // the hands are not drawn (owner 2026-10-12: "from both loading screens i want the hands removed")
      if (window.__retro) window.__retro.splash = 'hands';   // for tools/check.cjs (the splash phase is on)
      const fs = Math.max(14 * dpr, Math.floor(s * 0.055));
      ctx.save();
      ctx.font = `${fs}px VT323, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = '#EDEAE0'; ctx.shadowColor = 'rgba(237, 234, 224, 0.75)'; ctx.shadowBlur = Math.floor(fs * 0.9);
      // LOADING... and the bar sit as one block in the middle of the screen (owner 2026-10-12)
      const barH = Math.max(6 * dpr, Math.round(fs * 0.62));
      const d = Math.min(1 + Math.floor(el / 500), 3), ty = Math.floor(h / 2 - (Math.floor(fs * 1.9) + barH) / 2);
      ctx.fillText('LOADING' + '.'.repeat(d), cx, ty);
      ctx.restore();
      // the bar
      const barW = Math.round(bw * 0.58), barX = Math.round(cx - barW / 2), barY = ty + Math.floor(fs * 1.9);
      const p = Math.min(1, el / (SPLASH * 0.88));
      ctx.save();
      ctx.shadowColor = 'rgba(237, 234, 224, 0.75)'; ctx.shadowBlur = Math.floor(fs * 0.7);
      ctx.strokeStyle = '#EDEAE0'; ctx.lineWidth = Math.max(1, dpr); ctx.strokeRect(barX + 0.5, barY + 0.5, barW, barH);
      const pad = Math.max(2 * dpr, Math.round(barH * 0.25));
      ctx.fillStyle = '#EDEAE0'; ctx.fillRect(barX + pad, barY + pad, Math.round((barW - pad * 2) * p), barH - pad * 2);
      ctx.restore();
    };
    await this.wait(SPLASH + FLASH, tok);
    t.fullscreen = null;
    this.phase = null;
  }

  // Kernel messages on his clock: 60 ms steps at first, then 80 ms, 2.6 s in all.
  async kernel(tok) {
    const t = this.term;
    this.phase = 'kernel';
    t.overlay = null;
    t.fgDefault = null;
    t.setMetrics(TTY_METRICS);
    t.clear();
    const at = [0, 60, 120, 180, 260, 340, 420, 500, 580, 660, 740, 820, 900, 980, 1060, 1140, 1220, 1300, 1380, 1460, 1540, 1620, 1700, 1780, 1860, 1940, 2020, 2100];
    await this.timed(tok, KERNEL.map((l, i) => [at[i] ?? at[at.length - 1] + 80 * (i - at.length + 1), l]), 2600);
  }

  // rc.d: the banner, then one service a line every 100 ms with its [  OK  ] already there,
  // 1.9 s in all.
  async init(tok) {
    const t = this.term;
    this.phase = 'init';
    t.clear();
    const col = 64;
    const ok = (l) => [{ t: l.padEnd(col) }, { t: '[  ', c: C.fg }, { t: 'OK', c: C.green }, { t: '  ]', c: C.fg }];
    const lines = [[0, ''], [30, [{ t: `NOCT/OS 1.0  (${ME.name}'s machine)`, c: C.white }]], [60, '']];
    INIT.forEach((l, i) => lines.push([140 + i * 100 + (i >= 3 ? 20 : 0), ok(l)]));
    await this.timed(tok, lines, 1900);
    t.showCursor = true;
    this.phase = null;
  }

  // ---- handheld boot (phones): a green LCD with the badge and a loading bar ----
  async handheld() {
    const t = this.term;
    const tok = ++this.token;
    this.phase = 'handheld';
    t.clear(); t.input = null; t.footer = null; t.overlay = null;
    const start = performance.now();
    const badge = ditherBadge(220, 110, '#1B1E16');
    t.fullscreen = (ctx, w, h) => {
      ctx.fillStyle = '#A6BC8C'; ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, h * 0.7);
      g.addColorStop(0, 'rgba(255,255,230,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const bw = Math.min(w * 0.86, 340), bh = bw / 2;
      ctx.drawImage(badge, (w - bw) / 2, h * 0.38 - bh / 2, bw, bh);
      const p = Math.min(1, (performance.now() - start) / 2200);
      const pw = Math.round(w * 0.42), ph = Math.max(5, Math.round(h * 0.0075)), px = (w - pw) / 2, py = Math.round(h * 0.722);
      ctx.strokeStyle = '#1B1E16'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, pw, ph);
      ctx.fillStyle = '#1B1E16'; ctx.fillRect(px + 2, py + 2, Math.round((pw - 3) * p), ph - 3);
    };
    await sleep(5000);   // his handheld boot holds the badge for five seconds
    if (tok !== this.token) return false;
    t.fullscreen = null;
    this.phase = null;
    return true;
  }

  // ---- BIOS setup screen ----
  openSetup() {
    this.setup = true;
    this.sel = 0;
    this.term.fullscreen = (ctx, w, h, term) => this.drawSetup(ctx, w, h, term);
  }

  setupKey(e) {
    const n = 12;
    if (e.key === 'ArrowDown') this.sel = (this.sel + 1) % n;
    else if (e.key === 'ArrowUp') this.sel = (this.sel + n - 1) % n;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') this.sel = (this.sel + 6) % n;
    else if (e.key === 'Escape' || e.key === 'F10' || e.key === 'Enter') {
      this.setup = false;
      this.term.fullscreen = null;
      this.term.dirty = true;
      return;
    }
  }

  drawSetup(ctx, w, h, term) {
    const items = [
      'Standard CMOS Features', 'Advanced BIOS Features', 'Advanced Chipset Features', 'Integrated Peripherals', 'Power Management Setup', 'PnP/PCI Configurations',
      'PC Health Status', 'Frequency/Voltage Control', 'Load Fail-Safe Defaults', 'Load Optimized Defaults', 'Set Supervisor Password', 'Save & Exit Setup',
    ];
    const help = [
      'Time, date, hard disk type...', 'Boot order, typematic rate...', 'Memory timings, AGP aperture...', 'Onboard IDE, serial and parallel ports', 'Suspend timers, wake events', 'IRQ routing, PnP OS',
      'Temperatures, fan speeds, voltages', 'CPU clock and multiplier', 'Safest settings, slowest speed', 'Fastest settings that still boot', 'Change or remove the password', 'Save changes and leave',
    ];
    const BLUE = '#0000aa', CY = '#55ffff', WH = '#ffffff', YE = '#ffff55', GR = '#aaaaaa';
    ctx.fillStyle = BLUE;
    ctx.fillRect(0, 0, w, h);
    const fs = Math.round(Math.min(term.fs * 1.05, w / 44));
    const lh = fs * 1.25;
    ctx.font = `${fs}px VT323, monospace`;
    ctx.textBaseline = 'top';
    const cw = ctx.measureText('M').width;
    const boxW = Math.min(w - term.mx * 2, cw * 78);
    const x0 = (w - boxW) / 2;
    const y0 = term.my;
    ctx.textAlign = 'center';
    ctx.fillStyle = WH;
    ctx.fillText('CMOS Setup Utility - Copyright (C) 1987-1999 Meridian Firmware', w / 2, y0);
    ctx.textAlign = 'left';
    const top = y0 + lh * 1.6;
    const rowsH = lh * 6.6;
    ctx.strokeStyle = WH; ctx.lineWidth = 2;
    ctx.strokeRect(x0, top, boxW, rowsH);
    ctx.beginPath(); ctx.moveTo(x0 + boxW / 2, top); ctx.lineTo(x0 + boxW / 2, top + rowsH); ctx.stroke();
    items.forEach((it, i) => {
      const colX = x0 + (i < 6 ? 0 : boxW / 2) + cw * 2;
      const y = top + lh * 0.4 + (i % 6) * lh;
      if (i === this.sel) { ctx.fillStyle = '#aa0000'; ctx.fillRect(colX - cw * 0.6, y - lh * 0.08, ctx.measureText(it).width + cw * 1.2, lh); }
      ctx.fillStyle = i === this.sel ? WH : YE;
      ctx.fillText((i < 10 ? '► ' : '  ') + it, colX, y);
    });
    const y2 = top + rowsH + lh * 0.4;
    ctx.strokeRect(x0, y2, boxW, lh * 2.2);
    ctx.fillStyle = CY;
    ctx.fillText('Esc : Quit          ↑ ↓ → ← : Select Item          F10 : Save & Exit', x0 + cw * 2, y2 + lh * 0.25);
    ctx.fillStyle = WH;
    ctx.fillText(help[this.sel], x0 + cw * 2, y2 + lh * 1.1);
    ctx.fillStyle = GR;
    ctx.textAlign = 'center';
    ctx.fillText('Nothing here changes anything. Press Esc to keep booting.', w / 2, y2 + lh * 3);
    ctx.textAlign = 'left';
  }

  // ---- power off ----
  // Shutdown on his clock: the broadcast and the services going down line by line, then for
  // "halt" a panic that forces a reboot (7.4 s in all) or for "reboot" a plain restart (2.9 s),
  // then a white flash (63 ms up, 224 ms down to black) and the machine boots again.
  async shutdown(mode = 'halt') {
    const t = this.term;
    const tok = ++this.token;
    this.phase = 'shutdown';
    t.input = null; t.footer = null; t.overlay = null; t.fullscreen = null; t.showCursor = false;
    t.setMetrics(TTY_METRICS);
    t.clear();
    const col = 64;
    const ok = (l) => [{ t: l.padEnd(col) }, { t: '[  ', c: C.fg }, { t: 'OK', c: C.green }, { t: '  ]', c: C.fg }];
    const d = new Date();
    const stamp = `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${String(d.getDate()).padStart(2)} ${d.getFullYear()}`;
    const common = [
      [0, ''], [40, [{ t: `Broadcast message from root (tty1) ${stamp}:`, c: C.white }]], [280, ''],
      [340, 'INIT: Switching to runlevel: 0'], [420, 'INIT: Sending processes the TERM signal'],
      [520, ok('Stopping cron daemon:')], [620, ok('Stopping syslogd/klogd:')], [720, ok('Saving random seed:')], [820, ok('Stopping sshd:')],
      [920, ok('Bringing down interface eth0:')], [1020, ok('Bringing down interface lo:')], [1120, ok('Unmounting /home filesystem:')],
      [1220, ok('Remounting root filesystem read-only:')], [1320, ok('Stopping disk activity:')], [1420, 'Sending all processes the KILL signal'],
    ];
    const halt = [
      [80, 'The system is going DOWN for system halt NOW!'], [1960, ''],
      [2220, [{ t: '*** CRITICAL ERROR ***', c: C.red }]], [2620, [{ t: 'Kernel panic: cannot reach halt state.', c: C.red }]],
      [3020, 'Reason: the low power latch is still armed.'], [3500, ''],
      [3900, 'Forcing automatic reboot in 3...'], [4900, 'Forcing automatic reboot in 2...'], [5900, 'Forcing automatic reboot in 1...'],
      [6900, [{ t: 'Restarting system.', c: C.white }]],
    ];
    const reboot = [[80, 'The system is going DOWN for reboot NOW!'], [1960, [{ t: 'Restarting system.', c: C.white }]], [2240, ''], [2300, 'Rebooting...']];
    const lines = [...common, ...(mode === 'halt' ? halt : reboot)].sort((a, b) => a[0] - b[0]);
    const total = mode === 'halt' ? 7400 : 2900;
    try {
      await this.timed(tok, lines, total);
      // the flash: white in over 63 ms, then white out and black in over 224 ms
      const start = performance.now(), UP = 63, DOWN = 224;
      t.fullscreen = (ctx, w, h) => {
        const n = performance.now() - start;
        ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, w, h);
        if (n < UP) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, n / (UP * 0.5)).toFixed(3)})`; ctx.fillRect(0, 0, w, h); return; }
        if (n < UP + DOWN) {
          const r = Math.min(1, (n - UP) / DOWN);
          ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - r, 1.8).toFixed(3)})`; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = `rgba(0,0,0,${Math.pow(r, 0.7).toFixed(3)})`; ctx.fillRect(0, 0, w, h);
          return;
        }
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      };
      await this.wait(UP + DOWN, tok);
    } catch (e) {
      if (e.message === 'cancelled') return false;
      throw e;
    }
    t.fullscreen = null;
    t.clear();
    this.phase = null;
    return true;
  }

  // ---- blue screen ----
  bsod(onDone) {
    const t = this.term;
    t.fullscreen = (ctx, w, h, term, now) => {
      ctx.fillStyle = '#0000aa'; ctx.fillRect(0, 0, w, h);
      const fs = Math.round(term.fs * 1.05);
      ctx.font = `${fs}px VT323, monospace`;
      ctx.textBaseline = 'top';
      const cw = ctx.measureText('M').width;
      const cx = w / 2;
      const y = h * 0.28;
      const title = ' NOCT/OS ';
      ctx.fillStyle = '#aaaaaa';
      const tw = ctx.measureText(title).width;
      ctx.fillRect(cx - tw / 2, y, tw, fs * 1.1);
      ctx.fillStyle = '#0000aa';
      ctx.textAlign = 'center';
      ctx.fillText(title, cx, y + fs * 0.05);
      ctx.fillStyle = '#ffffff';
      const lines = [
        '',
        'A serious problem has occurred and this machine needs a moment.',
        'The program in charge tried something it was not allowed to do.',
        '',
        '*  Press any key to go back to what you were doing.',
        '*  Press it twice and nothing extra happens. Promise.',
        '',
      ];
      const maxW = Math.min(w - term.mx * 2, cw * 66);
      ctx.textAlign = 'left';
      lines.forEach((l, i) => ctx.fillText(l, cx - maxW / 2, y + fs * 1.6 + i * fs * 1.15, maxW));
      ctx.textAlign = 'center';
      const blink = Math.floor(now / 500) % 2 ? '_' : ' ';
      ctx.fillText('Press any key to continue ' + blink, cx, y + fs * 1.6 + lines.length * fs * 1.15 + fs);
      ctx.textAlign = 'left';
    };
    const done = (e) => {
      e.preventDefault?.();
      e.stopPropagation?.();
      removeEventListener('keydown', done, true);
      removeEventListener('pointerdown', done, true);
      t.fullscreen = null;
      t.dirty = true;
      onDone?.();
    };
    setTimeout(() => {
      addEventListener('keydown', done, true);
      addEventListener('pointerdown', done, true);
    }, 300);
  }
}
