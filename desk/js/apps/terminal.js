// Terminal: a dark tab bar and the shell, in Plex Mono, drawn into the panel.
import * as G from '../geom.js';
import { FONT, fl } from '../geom.js';
import { Term } from '../term.js';
import { Shell } from '../shell.js';
import * as snd from '../sound.js';

export function createTerminal({ desk, root, hooks }) {
  let size = { w: 800, h: 500 };
  const term = new Term(document.createElement('canvas'), { headless: true, size: () => size, fs: 20, lh: 24, mx: 8, my: 8, bg: '#0A0A0A', font: FONT.plex, fringe: 1 });
  const shell = new Shell(term, root, {
    ...hooks.shellHooks(),
    logout: () => { setTimeout(() => desk.close(), 0); return null; },
    startx: () => 'startx: the desktop is already running.',
    open: (path, node) => {
      if (node.kind === 'app') { setTimeout(() => desk.open(node.app), 0); return null; }
      if (node.kind === 'dir') { setTimeout(() => desk.open('files', path), 0); return null; }
      setTimeout(() => desk.open('notepad', path), 0);
      return null;
    },
  });
  shell.start(false);
  term.footer = null;
  return {
    title: 'Terminal', dark: true, bare: true, chrome: 'none', wantsKeys: true, animated: true, shell,
    paint(p, o) {
      const c = p.ctx, env = p.env, dpr = env.dpr;
      c.fillStyle = '#0A0A0A'; c.fillRect(o.x, o.y, o.w, o.h);
      let headerH;
      if (o.phone) {
        const t = o.m, s = fl(t.fsSm * 2.7);
        headerH = Math.round(t.row * 0.9);
        c.fillStyle = '#1A1B1F'; c.fillRect(o.x, o.y, o.w, headerH);
        G.Ne(c, 'terminal', o.x + t.pad * 0.6, o.y + (headerH - t.fs) / 2, t.fs, '#E8E8E8', 0);
        G.text(c, 'Terminal', o.x + t.pad * 0.6 + t.fs * 1.5, o.y + headerH / 2, `500 ${t.fsSm}px ${FONT.ui}`, '#E8E8E8', 0, 'left', 'middle');
        const cx = o.x + o.w - s, cy = o.y, a = s * 0.155, f = cx + s / 2, h = cy + s / 2;
        c.strokeStyle = '#E8E8E8'; c.lineWidth = Math.max(1.5, s * 0.045); c.lineCap = 'round';
        c.beginPath(); c.moveTo(f - a, h - a); c.lineTo(f + a, h + a); c.moveTo(f + a, h - a); c.lineTo(f - a, h + a); c.stroke();
        p.region({ id: 'term:close', x: cx - t.pad * 0.4, y: cy - t.pad * 0.4, w: s + t.pad * 0.8, h: s + t.pad * 0.8, cursor: 'pointer', onClick: () => desk.close() });
      } else {
        const i = G.terminalStrip(o, dpr, G.measure), s = G.z(env, 0.6);
        headerH = i.headerH;
        c.fillStyle = '#1A1B1F'; c.fillRect(o.x, o.y, o.w, i.headerH);
        const l = fl(i.tabH * 0.18);
        c.beginPath(); c.moveTo(i.tabX + l, i.tabY); c.lineTo(i.tabX + i.tabW - l, i.tabY); c.arcTo(i.tabX + i.tabW, i.tabY, i.tabX + i.tabW, i.tabY + l, l); c.lineTo(i.tabX + i.tabW, i.tabY + i.tabH); c.lineTo(i.tabX, i.tabY + i.tabH); c.lineTo(i.tabX, i.tabY + l); c.arcTo(i.tabX, i.tabY, i.tabX + l, i.tabY, l); c.closePath();
        c.fillStyle = '#0A0A0A'; c.fill();
        const a = fl(i.headerH * 0.3), f = i.tabX + a, h = i.tabY + fl((i.tabH - i.iconSize) / 2);
        G.Ne(c, 'terminal', f, h, i.iconSize, '#E8E8E8', s);
        G.text(c, 'Terminal', f + i.iconSize + a, i.tabY + i.tabH / 2, `500 ${i.labelFontPx}px ${FONT.ui}`, '#E8E8E8', s, 'left', 'middle');
        if (p.hot('term:close')) { c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(i.closeX, i.closeY, i.closeSize, i.closeSize); }
        c.font = `400 ${fl(i.closeSize * 0.55)}px ${FONT.ui}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        const d = c.measureText('×'), u = d.actualBoundingBoxAscent ?? fl(i.closeSize * 0.3), pd = d.actualBoundingBoxDescent ?? fl(i.closeSize * 0.05);
        G.W(c, '×', i.closeX + i.closeSize / 2, i.closeY + i.closeSize / 2 + (u - pd) / 2, '#E8E8E8', s);
        c.textAlign = 'left'; c.textBaseline = 'top';
        p.region({ id: 'term:close', x: i.closeX, y: i.closeY, w: i.closeSize, h: i.closeSize, cursor: 'pointer', onClick: () => desk.close() });
      }
      // body: font from the height (16..25 CSS px) minus 2, in Plex Mono, 1.2 line height
      const body = { x: o.x, y: o.y + headerH, w: o.w, h: o.h - headerH };
      const fsCss = Math.max(16, Math.min(25, fl(env.h / dpr / 34))) - 2;
      const wantW = body.w / dpr, wantH = body.h / dpr;
      if (size.w !== wantW || size.h !== wantH || term.opts.fs !== fsCss) {
        size = { w: wantW, h: wantH };
        term.opts.fs = fsCss; term.opts.lh = fl(fsCss * 1.2); term.opts.mx = fl((fsCss + 2) * 0.4); term.opts.my = fl(fsCss * 0.4);
        term.resize();
      }
      if (term.dirty || term.fullscreen || term.overlay?.animated) term.frame(performance.now());
      c.drawImage(term.buf, body.x, body.y, body.w, body.h);
      p.region({ id: 'term:body', x: body.x, y: body.y, w: body.w, h: body.h, cursor: 'text', onDown: () => hooks.focusKeys(), onWheel: (dy) => { term.scroll = Math.max(0, Math.min(term.lines.length, term.scroll + (dy < 0 ? 3 : -3))); term.dirty = true; } });
    },
    key(e, down) {
      if (!down) return false;
      if (e.key === 'Escape' && !shell.busy) return false;
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) snd.click(0.06);
      return shell.key(e);
    },
    input(text) { shell.insert(text.replace(/\n/g, '')); if (text.includes('\n')) shell.submit(); },
    destroy() { term.destroy(); },
  };
}
