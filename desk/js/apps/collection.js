// Collection: a cream sidebar with the shelf's story and a dark shelf of boxes on the right.
// Click a box to open it: a back button, the title, a big slowly turning box and its details.
import * as G from '../geom.js';
import { C, FONT, fl, ie } from '../geom.js';
import { COLLECTION, COLLECTION_TEXT } from '../content.js';
import * as snd from '../sound.js';

const covers = new Map();
function cover(it, i) {
  if (covers.has(i)) return covers.get(i);
  const w = 300, h = 420, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = it.color; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.85; c.fillStyle = it.accent;
  if (i % 3 === 0) { c.save(); c.translate(w / 2, h * 0.4); c.rotate(-0.25); for (let y = -120; y < 120; y += 28) c.fillRect(-260, y, 520, 12); c.restore(); }
  else if (i % 3 === 1) { c.save(); c.beginPath(); c.arc(w / 2, h * 0.42, 120, 0, 7); c.clip(); for (let y = h * 0.42 - 120; y < h * 0.42 + 120; y += 26) c.fillRect(0, y, w, 16); c.restore(); }
  else { c.globalAlpha = 0.45; c.save(); c.transform(1, 0, 0, 0.5, 0, h * 0.25); for (let y = 0; y < 400; y += 28) c.fillRect(0, y, w, 2); for (let x = 0; x < w; x += 28) c.fillRect(x, 0, 2, 400); c.restore(); }
  c.globalAlpha = 1;
  const lg = c.createLinearGradient(0, 0, w, h); lg.addColorStop(0, 'rgba(255,255,255,.22)'); lg.addColorStop(0.4, 'rgba(255,255,255,0)'); c.fillStyle = lg; c.fillRect(0, 0, w, h);
  const dg = c.createLinearGradient(0, h, 0, h * 0.5); dg.addColorStop(0, 'rgba(0,0,0,.4)'); dg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = dg; c.fillRect(0, 0, w, h);
  c.fillStyle = it.accent; c.fillRect(w - 72, 20, 56, 26); c.fillStyle = it.color; c.font = `16px ${FONT.pixel}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(it.year), w - 44, 34);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = `800 40px ${FONT.serif}`; c.fillStyle = it.accent; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowOffsetY = 3;
  const lines = []; let line = '';
  for (const wd of it.title.split(' ')) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w - 48 && line) { lines.push(line); line = wd; } else line = t; }
  lines.push(line);
  lines.forEach((l, k) => c.fillText(l, 24, h - 70 - (lines.length - 1 - k) * 44));
  c.shadowOffsetY = 0;
  c.font = `600 15px ${FONT.plex}`; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(it.maker.toUpperCase(), 24, h - 32);
  covers.set(i, cv);
  return cv;
}

export function createCollection({ desk }) {
  const items = COLLECTION;
  let selected = null, turn = 0, lastT = performance.now(), shelfScroll = 0, drag = null;
  return {
    title: 'Collection', bare: true, animated: true, wantsKeys: true,
    paint(p, o) {
      const c = p.ctx, env = p.env, n = env.dpr;
      const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      if (o.phone) return paintPhone(p, o, dt);
      if (selected !== null) return paintDetail(p, o, dt);
      const { sidebar, shelf } = G.collectionSplit(o, n);
      // sidebar
      c.save(); c.shadowColor = 'rgba(0,0,0,0.18)'; c.shadowOffsetY = Math.max(1, fl(n)); G.fillRR(c, sidebar.x, sidebar.y, sidebar.w, sidebar.h, sidebar.r, C.paper); c.restore();
      G.strokeRR(c, sidebar.x + 0.5, sidebar.y + 0.5, sidebar.w - 1, sidebar.h - 1, sidebar.r, 'rgba(255,255,255,0.65)', Math.max(1, fl(n)));
      const r = fl(sidebar.w * 0.11), i = fl(sidebar.h * 0.08), s = G.z(env, 0.8), l = fl(sidebar.h * 0.1), a = ie(15 * n, sidebar.h * 0.028), f = fl(l * 1.05);
      c.font = `${l}px ${FONT.serif}`; c.textAlign = 'left'; c.textBaseline = 'top';
      const h = G.z(env, 1.2, 1.6);
      const head = G.wrap(c, COLLECTION_TEXT.title, sidebar.w - r * 2).slice(0, 2);
      head.forEach((t, k) => G.W(c, t, sidebar.x + r, sidebar.y + i + f * k, C.ink, h));
      c.font = `italic 400 ${a}px ${FONT.serif}`;
      const cy = sidebar.y + i + f * 2 + fl(a * 0.4), d = fl(a * 1.3), u = G.wrap(c, COLLECTION_TEXT.subtitle, sidebar.w - r * 2);
      u.forEach((t, k) => G.W(c, t, sidebar.x + r, cy + d * k, C.inkSoft, s));
      const bodyTop = cy + d * (u.length - 1) + a + fl(a * 2), w = sidebar.w - r * 2, bottom = sidebar.y + sidebar.h - i;
      const v = ie(12 * n, sidebar.h * 0.024), m = Math.max(9 * n, fl(v * 0.72));
      let k = v;
      const fits = (A) => { c.font = `400 ${A}px ${FONT.serif}`; const R = fl(A * 1.45); let F = 0; COLLECTION_TEXT.body.forEach((par, O) => { F += G.wrap(c, par, w).length * R; if (O < COLLECTION_TEXT.body.length - 1) F += fl(R * 0.55); }); return F; };
      while (k > m && fits(k) > bottom - bodyTop) k--;
      const g = fl(k * 1.45), b = fl(g * 0.55);
      c.font = `400 ${k}px ${FONT.serif}`;
      let P = bodyTop;
      outer: for (let A = 0; A < COLLECTION_TEXT.body.length; A++) {
        for (const line of G.wrap(c, COLLECTION_TEXT.body[A], w)) { if (P + g > bottom) break outer; G.W(c, line, sidebar.x + r, P, C.inkSoft, s); P += g; }
        if (A < COLLECTION_TEXT.body.length - 1) P += b;
      }
      // shelf
      c.save(); G.rr(c, shelf.x, shelf.y, shelf.w, shelf.h, shelf.r); c.clip();
      const bg = c.createLinearGradient(0, shelf.y, 0, shelf.y + shelf.h); bg.addColorStop(0, '#2A2219'); bg.addColorStop(1, '#120E0A');
      c.fillStyle = bg; c.fillRect(shelf.x, shelf.y, shelf.w, shelf.h);
      const tileH = fl(shelf.h * 0.22), boxH = fl(tileH * 0.8), gap = Math.max(4 * n, fl(boxH * 0.3 * 0.7)), pad = fl(shelf.w * 0.02), avail = shelf.w - pad * 2;
      const widthOf = (it) => Math.max(1, fl(boxH * Math.min(1.7, Math.max(0.45, it.aspect || 0.72))));
      const rows = []; let row = [], used = 0;
      items.forEach((it, idx) => { const bw = widthOf(it), need = (row.length ? gap : 0) + bw; if (row.length && used + need > avail) { rows.push(row); row = []; used = 0; } row.push(idx); used += (row.length === 1 ? 0 : gap) + bw; });
      if (row.length) rows.push(row);
      const count = Math.max(3, rows.length), total = count * tileH, maxScroll = Math.max(0, total - shelf.h);
      shelfScroll = Math.max(0, Math.min(maxScroll, shelfScroll));
      const boxes = [];
      for (let A = 0; A < count; A++) {
        const ty = shelf.y + A * tileH - shelfScroll;
        if (ty + tileH < shelf.y || ty > shelf.y + shelf.h) continue;
        // plank
        const plankY = ty + fl(tileH * 0.9);
        c.fillStyle = '#5A4128'; c.fillRect(shelf.x, plankY, shelf.w, fl(tileH * 0.07));
        c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(shelf.x, plankY, shelf.w, 2);
        c.fillStyle = '#2A1C0D'; c.fillRect(shelf.x, plankY + fl(tileH * 0.07), shelf.w, fl(tileH * 0.03));
        const rowIdx = rows[A];
        if (!rowIdx) continue;
        const by = ty + fl(tileH * 0.92) - boxH;
        let X = gap * (rowIdx.length - 1); for (const I of rowIdx) X += widthOf(items[I]);
        let gx = shelf.x + pad + fl((avail - X) / 2);
        for (const I of rowIdx) { const H = widthOf(items[I]); boxes.push({ x: gx, y: by, w: H, h: boxH, idx: I }); gx += H + gap; }
      }
      const hfr = G.z(env, 1);
      c.save();
      if ('filter' in c) c.filter = `drop-shadow(${hfr}px 0 rgba(255,40,40,0.38)) drop-shadow(${-hfr}px 0 rgba(40,140,255,0.38)) drop-shadow(0 ${fl(n * 3)}px ${fl(n * 5)}px rgba(0,0,0,0.5))`;
      for (const u2 of boxes) { const hot = p.hot('box:' + u2.idx); const lift = hot ? fl(u2.h * 0.04) : 0; c.drawImage(cover(items[u2.idx], u2.idx), u2.x, u2.y - lift, u2.w, u2.h); }
      c.restore();
      for (const u2 of boxes) p.region({ id: 'box:' + u2.idx, x: u2.x, y: u2.y, w: u2.w, h: u2.h, cursor: 'pointer', onClick: () => { selected = u2.idx; turn = 0; snd.seek(2); } });
      c.restore();
      p.region({ id: 'shelf', x: shelf.x, y: shelf.y, w: shelf.w, h: shelf.h, onWheel: (dy) => { shelfScroll += dy; } });
      p.region({ id: 'col:close', ...closeRect(sidebar, n), cursor: 'pointer', onClick: () => desk.close() });
      const cb = closeRect(sidebar, n);
      G.closeX(c, env, cb, p.hot('col:close'));
    },
    key(e, down) {
      if (!down) return false;
      if (selected !== null) { if (e.key === 'Escape' || e.key === 'Backspace') { selected = null; return true; } if (e.key === 'ArrowLeft') { selected = Math.max(0, selected - 1); return true; } if (e.key === 'ArrowRight') { selected = Math.min(items.length - 1, selected + 1); return true; } return false; }
      return false;
    },
    wheel(dy) { shelfScroll += dy; },
  };

  function closeRect(sidebar, n) { const l = ie(56 * n, sidebar.h * 0.11), a = fl(l * 0.58), f = fl(sidebar.w * 0.03); return { x: sidebar.x + sidebar.w - f - a, y: sidebar.y + fl((l - a) / 2), w: a, h: a }; }

  function paintDetail(p, o, dt) {
    const c = p.ctx, env = p.env, n = env.dpr, it = items[selected];
    if (!drag) turn += dt * 22;
    c.fillStyle = C.paper; c.fillRect(o.x, o.y, o.w, o.h);
    const i = fl(o.w * 0.035), s = fl(o.h * 0.04), a = ie(70 * n, o.h * 0.115), f = o.y + fl(a / 2), h = o.y + a, cs = ie(36 * n, o.h * 0.062);
    const back = { x: o.x + i, y: f - fl(cs / 2), w: cs, h: cs };
    const rr = Math.max(4 * n, Math.min(10 * n, fl(back.h * 0.32)));
    G.fillRR(c, back.x, back.y, back.w, back.h, rr, p.hot('col:back') ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.03)');
    G.strokeRR(c, back.x, back.y, back.w, back.h, rr, 'rgba(0,0,0,0.25)', Math.max(1, fl(n)));
    const l = fl(back.h * 0.48);
    G.Ne(c, 'left', back.x + fl((back.w - l) / 2), back.y + fl((back.h - l) / 2), l, C.ink, G.z(env, 0.5));
    p.region({ id: 'col:back', ...back, cursor: 'pointer', onClick: () => { selected = null; } });
    const tp = ie(20 * n, o.h * 0.038);
    G.text(c, it.title, back.x + back.w + fl(i * 0.7), f - fl(tp / 2), `700 ${tp}px ${FONT.serif}`, C.ink, G.z(env, 1, 1.4));
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(o.x, h, o.w, Math.max(1, fl(n)));
    const cb = G.closeBtn(o, n, 0.01);
    G.closeX(c, env, cb, p.hot('col:close'));
    p.region({ id: 'col:close', ...cb, cursor: 'pointer', onClick: () => desk.close() });
    // viewer on the left, data on the right
    const m = h + s, bottom = o.y + o.h - s, k = bottom - m, g = fl(o.w * 0.025), b = fl((o.w - i * 2 - g) / 2);
    const vx = o.x + i, vy = m, vw = b, vh = k, vr = fl(14 * n);
    G.fillRR(c, vx, vy, vw, vh, vr, '#EDE9DA'); G.strokeRR(c, vx + 0.5, vy + 0.5, vw - 1, vh - 1, vr, 'rgba(0,0,0,0.12)', Math.max(1, fl(n)));
    c.save(); G.rr(c, vx, vy, vw, vh, vr); c.clip();
    const bw = Math.min(vw * 0.5, vh * 0.55 * (it.aspect || 0.72)), bh = bw / (it.aspect || 0.72);
    drawBox3d(c, cover(it, selected), it, vx + vw / 2, vy + vh / 2 + bh / 2, bw, bh, turn);
    c.restore();
    p.region({ id: 'col:viewer', x: vx, y: vy, w: vw, h: vh, cursor: 'grab', onDown: (pt) => { drag = { x: pt.x, start: turn }; }, onDrag: (pt) => { if (drag) turn = drag.start + (pt.x - drag.x) * 0.6 / n; }, onUp: () => { drag = null; } });
    const dx = vx + vw + g, dw = b, labelPx = ie(10 * n, o.h * 0.018), bodyPx = ie(13 * n, o.h * 0.022), fr = G.z(env, 0.6);
    let y = m;
    const section = (x, w, label, lines) => {
      G.text(c, label.toUpperCase(), x, y, `700 ${labelPx}px ${FONT.ui}`, C.inkMuted, fr);
      let yy = y + labelPx + fl(labelPx * 0.4);
      c.font = `400 ${bodyPx}px ${FONT.serif}`;
      for (const t of lines) for (const line of G.wrap(c, t, w)) { G.W(c, line, x, yy, C.inkSoft, fr); yy += fl(bodyPx * 1.4); }
      return yy + fl(bodyPx * 0.9);
    };
    const half = fl((dw - fl(dw * 0.04)) / 2);
    const y1 = section(dx, half, 'Maker', [it.maker]), y2 = section(dx + half + fl(dw * 0.04), half, 'Year', [String(it.year)]);
    y = Math.max(y1, y2);
    y = section(dx, dw, 'About the box', [it.note]);
    if (it.genre) y = section(dx, dw, 'Genre', [it.genre]);
    c.textAlign = 'left'; c.textBaseline = 'top';
  }

  function paintPhone(p, o, dt) {
    const c = p.ctx, env = p.env, n = env.dpr, t = o.m, fr = Math.max(1, Math.round(n * 0.9) - 1);
    c.fillStyle = '#1C1812'; c.fillRect(o.x, o.y, o.w, o.h);
    if (selected !== null) {
      if (!drag) turn += dt * 22;
      const it = items[selected];
      c.fillStyle = C.paper; c.fillRect(o.x, o.y, o.w, o.h);
      const bw = Math.min(o.w * 0.5, o.h * 0.3 * (it.aspect || 0.72)), bh = bw / (it.aspect || 0.72);
      drawBox3d(c, cover(it, selected), it, o.x + o.w / 2, o.y + t.pad * 2 + bh, bw, bh, turn);
      let y = o.y + t.pad * 2.5 + bh;
      G.text(c, it.title, o.x + t.pad, y, `700 ${t.serifLg}px ${FONT.serif}`, C.ink, fr); y += t.serifLg * 1.3;
      G.text(c, `${it.maker} · ${it.year}`, o.x + t.pad, y, `${t.fsSm}px ${FONT.plex}`, C.inkMuted, fr); y += t.fsSm * 2;
      c.font = `400 ${t.fs}px ${FONT.serif}`;
      for (const line of G.wrap(c, it.note, o.w - t.pad * 2)) { G.W(c, line, o.x + t.pad, y, C.inkSoft, fr); y += t.line; }
      const s = Math.round(t.row * 0.56), bx = o.x + t.pad, by = o.y + t.pad;
      G.closeX(c, env, { x: bx, y: by, w: s, h: s }, p.hot('col:back'));
      p.region({ id: 'col:back', x: bx, y: by, w: s, h: s, cursor: 'pointer', onClick: () => { selected = null; } });
      p.region({ id: 'col:viewer', x: o.x, y: o.y + t.pad * 1.5, w: o.w, h: bh + t.pad, cursor: 'grab', onDown: (pt) => { drag = { x: pt.x, start: turn }; }, onDrag: (pt) => { if (drag) turn = drag.start + (pt.x - drag.x) * 0.6 / n; }, onUp: () => { drag = null; } });
      return;
    }
    const tileH = fl(o.h * 0.2), boxH = fl(tileH * 0.8), gap = Math.max(4 * n, fl(boxH * 0.2)), pad = t.pad * 0.6, avail = o.w - pad * 2;
    const widthOf = (it) => fl(boxH * Math.min(1.7, Math.max(0.45, it.aspect || 0.72)));
    const rows = []; let row = [], used = 0;
    items.forEach((it, idx) => { const bw = widthOf(it), need = (row.length ? gap : 0) + bw; if (row.length && used + need > avail) { rows.push(row); row = []; used = 0; } row.push(idx); used += (row.length === 1 ? 0 : gap) + bw; });
    if (row.length) rows.push(row);
    const count = Math.max(3, rows.length), maxScroll = Math.max(0, count * tileH - o.h);
    shelfScroll = Math.max(0, Math.min(maxScroll, shelfScroll));
    for (let A = 0; A < count; A++) {
      const ty = o.y + A * tileH - shelfScroll, plankY = ty + fl(tileH * 0.9);
      c.fillStyle = '#5A4128'; c.fillRect(o.x, plankY, o.w, fl(tileH * 0.07)); c.fillStyle = '#2A1C0D'; c.fillRect(o.x, plankY + fl(tileH * 0.07), o.w, fl(tileH * 0.03));
      const ri = rows[A]; if (!ri) continue;
      let X = gap * (ri.length - 1); for (const I of ri) X += widthOf(items[I]);
      let gx = o.x + pad + fl((avail - X) / 2);
      for (const I of ri) { const H = widthOf(items[I]); c.drawImage(cover(items[I], I), gx, plankY - boxH, H, boxH); p.region({ id: 'box:' + I, x: gx, y: plankY - boxH, w: H, h: boxH, cursor: 'pointer', onClick: () => { selected = I; turn = 0; } }); gx += H + gap; }
    }
    p.region({ id: 'shelf', x: o.x, y: o.y, w: o.w, h: o.h, onWheel: (dy) => { shelfScroll += dy; } });
  }
}

// A box standing on (cx, baseline y), rotated `ang` degrees about its vertical axis.
function drawBox3d(c, cv, it, cx, baseY, w, h, ang) {
  const a = (ang % 360) * Math.PI / 180, d = w * 0.27, cs = Math.cos(a), sn = Math.sin(a);
  const frontW = w * cs, sideW = d * sn, fx = -w / 2 * cs;
  c.save(); c.translate(cx, baseY - h);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, h + 6, Math.abs(frontW) / 2 + Math.abs(sideW) / 2 + 8, 9, 0, 0, 7); c.fill();
  const side = (sx, sw) => { if (Math.abs(sw) < 0.5) return; c.fillStyle = it.color; c.fillRect(Math.min(sx, sx + sw), 0, Math.abs(sw), h); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(Math.min(sx, sx + sw), 0, Math.abs(sw), h); };
  if (sn > 0) side(fx + frontW, sideW); else side(fx, sideW);
  if (Math.abs(frontW) > 1) { c.save(); c.translate(fx, 0); c.scale(frontW / cv.width, h / cv.height); c.drawImage(cv, 0, 0); c.restore(); c.fillStyle = `rgba(0,0,0,${0.5 * Math.abs(sn)})`; c.fillRect(Math.min(fx, fx + frontW), 0, Math.abs(frontW), h); }
  c.restore();
}
