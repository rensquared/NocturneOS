// About: a big serif headline, paragraphs with links, and a photo (or placeholder art) on the
// right standing on the panel's bottom edge. Phones stack the art under the text.
import * as G from '../geom.js';
import { C, FONT, fl, ie } from '../geom.js';
import { ME, ABOUT } from '../content.js';

let photo = null, photoState = 'none';
function loadPhoto(onDone) {
  if (!ME.photo || photoState !== 'none') return;
  photoState = 'loading';
  const img = new Image();
  img.onload = () => { photo = img; photoState = 'ready'; onDone(); };
  img.onerror = () => { photoState = 'failed'; };
  img.src = ME.photo;
}

export function createAbout({ desk }) {
  loadPhoto(() => desk.invalidate());
  const first = ME.links[0];
  return {
    title: 'About',
    paint(p, o) {
      const c = p.ctx, env = p.env, n = env.dpr;
      if (o.phone) return paintPhone(p, o);
      const i = fl(o.w * 0.045), s = fl(o.h * 0.12), l = fl(o.h * 0.08), a = fl(o.h * 0.1);
      c.font = `${a}px ${FONT.serif}`; c.textAlign = 'left'; c.textBaseline = 'top';
      const f = fl(a * 1.05), h = G.z(env, 1.2, 1.6);
      let cy = o.y + s;
      for (const line of G.wrap(c, ME.headline, o.w * 0.5)) { G.W(c, line, o.x + i, cy, C.ink, h); cy += f; }
      // photo / art on the right
      const d = fl(o.w * 0.55), u = o.x + o.w - d, pp = o.y + s, w = o.y + o.h - pp;
      c.save();
      const y = G.z(env, 1.2, 1.6);
      if ('filter' in c) c.filter = `drop-shadow(${y}px 0 rgba(220,50,70,0.55)) drop-shadow(${-y}px 0 rgba(40,140,220,0.55))`;
      if (photo) {
        const F = photo.naturalWidth, O = photo.naturalHeight, B = Math.min(d / F, w / O), D = F * B, N = O * B;
        c.drawImage(photo, u + (d - D) / 2, pp + w - N, D, N);
      } else drawArt(c, u + d * 0.12, o.y + o.h, d * 0.76);
      c.restore();
      // body
      const x = cy + fl(o.h * 0.05), v = o.y + o.h - l - fl(o.h * 0.05), m = u - fl(o.w * 0.025) + 4 * n, _ = o.x + i, k = m - _;
      const g = ie(12 * n, o.h * 0.024), b = fl(g * 1.45), A = G.z(env, 0.6);
      c.font = `400 ${g}px ${FONT.serif}`;
      let R = x;
      for (const para of ABOUT) { R = rich(p, para, _, R, k, b, v, A, first?.href); R += fl(b * 0.6); }
    },
  };
  function paintPhone(p, o) {
    const c = p.ctx, env = p.env, t = o.m, n = env.dpr;
    const fr = Math.max(1, Math.round(n * 0.9) - 1);
    const l = o.x + t.pad, a = o.w - t.pad * 2;
    let f = o.y + t.pad;
    const hs = Math.round(t.serifXl * 1.08);
    c.font = `${hs}px ${FONT.serif}`; c.textAlign = 'left'; c.textBaseline = 'top';
    for (const line of G.wrap(c, ME.headline, a - t.row * 0.6)) { G.W(c, line, l, f, C.ink, Math.max(1, Math.round(n * 1.15) - 1)); f += fl(hs * 1.05); }
    f += t.pad * 0.6;
    const g = t.fs, b = Math.round(g * 1.45);
    c.font = `400 ${g}px ${FONT.serif}`;
    for (const para of ABOUT) { f = rich(p, para, l, f, a, b, 1e9, fr, first?.href); f += fl(b * 0.5); }
    f += t.pad * 0.5;
    const artH = Math.min(o.y + o.h - f - t.pad, a * 1.05);
    if (artH > 60 * n) {
      c.save();
      if ('filter' in c) c.filter = `drop-shadow(${fr}px 0 rgba(220,50,70,0.55)) drop-shadow(${-fr}px 0 rgba(40,140,220,0.55))`;
      if (photo) { const B = Math.min(a / photo.naturalWidth, artH / photo.naturalHeight), D = photo.naturalWidth * B, N = photo.naturalHeight * B; c.drawImage(photo, l + (a - D) / 2, f + artH - N, D, N); }
      else drawArt(c, l + a * 0.1, f + artH, a * 0.8);
      c.restore();
    }
  }
}

// Paragraph with [[links]]: wraps word by word, draws links in blue and registers them.
function rich(p, para, x, y, width, lineH, bottom, fr, href) {
  const c = p.ctx;
  const runs = [];
  para.split(/(\[\[.+?\]\])/).forEach((part) => { if (!part) return; const m = /^\[\[(.+)\]\]$/.exec(part); if (m) runs.push({ t: m[1], link: true }); else runs.push({ t: part }); });
  const toks = [];
  for (const r of runs) for (const b of r.t.split(/(\s+)/)) if (b.length) toks.push({ text: b, ws: /^\s+$/.test(b), link: r.link });
  let w = x, yy = y;
  for (let v = 0; v < toks.length;) {
    const m = toks[v];
    if (m.ws) { if (w > x) w += c.measureText(m.text).width; v++; continue; }
    let _ = v, k = 0;
    for (; _ < toks.length && !toks[_].ws; _++) k += c.measureText(toks[_].text).width;
    if (w + k > x + width && w > x) { yy += lineH; if (yy + lineH > bottom) return yy; w = x; }
    for (let g = v; g < _; g++) {
      const b = toks[g], S = c.measureText(b.text).width;
      G.W(c, b.text, w, yy, b.link ? C.link : C.inkSoft, fr);
      if (b.link && href) p.region({ id: 'link:' + href + w, x: w, y: yy, w: S, h: lineH, cursor: 'pointer', onClick: () => window.open(href, '_blank', 'noopener') });
      w += S;
    }
    v = _;
  }
  return yy + lineH;
}

// Placeholder: a beige desktop computer with a glowing screen, its bottom at `bottom`.
function drawArt(c, x, bottom, w) {
  const u = w / 400, y0 = bottom - 420 * u;
  const R = (px, py, pw, ph, r, color) => G.fillRR(c, x + px * u, y0 + py * u, pw * u, ph * u, r * u, color);
  c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(x + 200 * u, bottom - 12 * u, 180 * u, 10 * u, 0, 0, 7); c.fill();
  R(40, 318, 320, 86, 8, '#DCD3BC'); G.strokeRR(c, x + 40 * u, y0 + 318 * u, 320 * u, 86 * u, 8 * u, '#A89D82', 2 * u);
  R(62, 340, 120, 10, 3, '#B7AC90'); R(62, 360, 80, 8, 3, '#B7AC90'); R(248, 352, 60, 12, 2, '#2B2B2B');
  c.fillStyle = '#7BD88F'; c.beginPath(); c.arc(x + 330 * u, y0 + 370 * u, 7 * u, 0, 7); c.fill();
  R(70, 40, 260, 262, 18, '#E2D9C3'); G.strokeRR(c, x + 70 * u, y0 + 40 * u, 260 * u, 262 * u, 18 * u, '#A89D82', 2 * u);
  R(96, 64, 208, 166, 14, '#2D2A24'); R(106, 74, 188, 146, 12, '#145E5B');
  c.strokeStyle = '#BFF5E8'; c.lineWidth = 5 * u; c.lineCap = 'round';
  for (const [a, b, yy] of [[118, 170, 96], [118, 204, 112], [118, 158, 128]]) { c.beginPath(); c.moveTo(x + a * u, y0 + yy * u); c.lineTo(x + b * u, y0 + yy * u); c.stroke(); }
  R(118, 144, 12, 16, 0, '#BFF5E8'); R(120, 252, 160, 10, 3, '#B7AC90'); R(160, 300, 80, 20, 0, '#C4B99C');
}
