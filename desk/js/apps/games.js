// Game adapter: each game paints into the panel every frame and gets keys and pointer events.
// The three games share a title/pause menu drawn in its own style per game.
import { FONT } from '../ui.js';
import * as snd from '../sound.js';
import * as G from '../geom.js';
import * as lb from '../wallet.js';

const best = (k, v) => { try { if (v === undefined) return +(localStorage.getItem(k) || 0); localStorage.setItem(k, String(v)); } catch { return 0; } };
const pad6 = (n) => String(Math.max(0, Math.floor(n))).padStart(6, '0');
const fl = Math.floor;
const WH = '#F4F1E8', CY = '#5BE0F0', MG = '#FF66E0', YE = '#FFE040', GR = '#8CE68C', DIM = 'rgba(244,241,232,.45)';

function vt(p, s, x, y, size, color, align = 'left', glow = 0) {
  const c = p.ctx;
  c.font = `${size}px ${FONT.term}`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillStyle = color;
  if (glow) { c.shadowColor = color; c.shadowBlur = glow; }
  c.fillText(s, x, y);
  c.shadowBlur = 0;
  return c.measureText(s).width;
}

// The leaderboard's line on a title screen, in the game's own font and colours (Nocturne, owner 2026-10-12).
function onlineLine(p, game, x, y, size, colors, align, maxW) {
  const l = lb.line(game);
  if (!l) return;
  vt(p, l.text, x, y, fitSize(p.ctx, l.text, size, maxW), colors[l.tone] || colors.dim, align, l.tone === 'dim' ? 0 : 4);
}
// The VT323 size at which a line fits maxW (phones are narrow).
function fitSize(c, text, size, maxW) {
  c.font = `${size}px ${FONT.term}`;
  const tw = c.measureText(text).width;
  return tw > maxW ? Math.max(8, Math.floor(size * maxW / tw)) : size;
}

export function createGame(id, { desk }) {
  const game = id === 'rocks' ? rocks() : id === 'lander' ? lander() : pong();
  let keys = {};
  const exit = () => desk.close();
  let last = performance.now();
  const app = {
    title: id, dark: true, bare: true, chrome: 'none', animated: true, wantsKeys: true,
    leave() { game.pointer?.('leave', -1, -1, 1, 1, keys, exit); },
    paint(p, r) {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      p.ctx.save();
      p.ctx.translate(r.x, r.y);
      game.frame(p, r.w, r.h, dt, now / 1000, keys);
      p.ctx.restore();
      // His games are keyboard-only, so he hides the cursor while one runs; ours aim with the
      // mouse (Rocks), so the crosshair stays (owner 2026-10-11).
      p.region({ id: 'game', x: r.x, y: r.y, w: r.w, h: r.h, cursor: 'crosshair',
        onDown: (pt) => game.pointer('down', pt.x - r.x, pt.y - r.y, r.w, r.h, keys, exit),
        onUp: (pt) => game.pointer('up', pt.x - r.x, pt.y - r.y, r.w, r.h, keys, exit),
        onMove: (pt) => game.pointer('move', pt.x - r.x, pt.y - r.y, r.w, r.h, keys, exit) });
    },
    key(e, down) { return game.key(e, down, keys, exit); },
    destroy() { keys = {}; },
  };
  return app;
}

// ---- shared menu model ----
function menuModel(items) {
  return {
    items, sel: 0,
    key(e) {
      const k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') { this.sel = (this.sel + this.items.length - 1) % this.items.length; snd.click(0.1); return 'move'; }
      if (k === 'ArrowDown' || k === 's' || k === 'S') { this.sel = (this.sel + 1) % this.items.length; snd.click(0.1); return 'move'; }
      if (k === 'Enter' || k === ' ') { snd.beep(880, 0.05, 0.05); return this.items[this.sel]; }
      return null;
    },
  };
}

// ======================= Rocks =======================
function rocks() {
  const menu = menuModel(['START', 'RESTART', 'EXIT']);
  let mode = 'menu', W = 1000, H = 600;
  // Mouse: the ship turns toward the pointer and any button press fires. Thrust is keys only
  // (up arrow or W). Keys work alongside and are not touched by the mouse.
  const mouse = { x: null, y: null, fire: false };
  const g = { ship: null, shots: [], rocks: [], bits: [], score: 0, lives: 3, wave: 1, cool: 0, nextLife: 1500, banner: 0, started: false };
  const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random(), Math.random()]);
  const mkRock = (x, y, r) => {
    const pts = []; const n = 8 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) pts.push(0.7 + Math.random() * 0.38);
    const a = Math.random() * Math.PI * 2, sp = (28 + Math.random() * 46) * (48 / r) ** 0.5;
    return { x, y, r, pts, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() - 0.5, ang: 0 };
  };
  const decor = Array.from({ length: 8 }, () => mkRock(Math.random() * 1000, Math.random() * 600, 16 + Math.random() * 16));
  const newShip = () => ({ x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, safe: 2.5 });
  const spawnWave = () => {
    for (let i = 0; i < 3 + g.wave; i++) {
      let x, y;
      do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - W / 2, y - H / 2) < 170);
      g.rocks.push(mkRock(x, y, 46));
    }
    g.banner = 2;
  };
  const reset = () => { Object.assign(g, { shots: [], rocks: [], bits: [], score: 0, lives: 3, wave: 1, nextLife: 1500, started: true }); g.ship = newShip(); spawnWave(); lb.startRun('rocks'); };
  const boom = (x, y, n = 10) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 40 + Math.random() * 130; g.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.5 + Math.random() * 0.5 }); } };
  const wrap = (o) => { o.x = (o.x + W) % W; o.y = (o.y + H) % H; };
  const drawRock = (c, r, color, glow) => {
    c.strokeStyle = color; c.lineWidth = 2.5; c.shadowColor = color; c.shadowBlur = glow; c.beginPath();
    r.pts.forEach((k, i) => { const a = r.ang + i / r.pts.length * Math.PI * 2; const px = r.x + Math.cos(a) * r.r * k, py = r.y + Math.sin(a) * r.r * k; i ? c.lineTo(px, py) : c.moveTo(px, py); });
    c.closePath(); c.stroke(); c.shadowBlur = 0;
  };
  const drawShip = (c, x, y, a, sc = 1, thrust = false, color = WH) => {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(sc, sc);
    c.strokeStyle = color; c.lineWidth = 2; c.shadowColor = color; c.shadowBlur = 8;
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-10, -9); c.lineTo(-5, 0); c.lineTo(-10, 9); c.closePath(); c.stroke();
    if (thrust && Math.random() > 0.3) { c.strokeStyle = YE; c.beginPath(); c.moveTo(-6, -4); c.lineTo(-17 - Math.random() * 7, 0); c.lineTo(-6, 4); c.stroke(); }
    c.shadowBlur = 0; c.restore();
  };
  function update(dt, keys) {
    const s = g.ship;
    let thrust = keys.up;
    if (mouse.x !== null && !keys.left && !keys.right) {
      const dx = mouse.x - s.x, dy = mouse.y - s.y, dist = Math.hypot(dx, dy);
      // the nose follows the cursor at once, so circling the mouse spins the ship with it
      if (dist > 6) s.a = Math.atan2(dy, dx);
    } else {
      if (keys.left) s.a -= 4.2 * dt;
      if (keys.right) s.a += 4.2 * dt;
    }
    g.thrusting = thrust;
    if (thrust) { s.vx += Math.cos(s.a) * 270 * dt; s.vy += Math.sin(s.a) * 270 * dt; }
    s.vx *= 1 - 0.5 * dt; s.vy *= 1 - 0.5 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; wrap(s);
    s.safe -= dt; g.cool -= dt; g.banner -= dt;
    if ((keys.fire || mouse.fire) && g.cool <= 0 && g.shots.length < 6) {
      g.shots.push({ x: s.x + Math.cos(s.a) * 15, y: s.y + Math.sin(s.a) * 15, vx: s.vx + Math.cos(s.a) * 500, vy: s.vy + Math.sin(s.a) * 500, t: 0.9 });
      g.cool = 0.17; snd.beep(1500, 0.035, 0.035, 'sawtooth');
    }
    for (const b of g.shots) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; wrap(b); }
    for (const b of g.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; }
    g.bits = g.bits.filter((b) => b.t > 0);
    for (const r of g.rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.ang += r.rot * dt; wrap(r); }
    const born = [];
    for (const r of g.rocks) {
      for (const b of g.shots) {
        if (b.t > 0 && Math.hypot(b.x - r.x, b.y - r.y) < r.r * 0.9) {
          b.t = 0; r.dead = true; boom(r.x, r.y);
          g.score += r.r > 40 ? 20 : r.r > 20 ? 50 : 100; snd.seek(2);
          if (r.r > 15) born.push(mkRock(r.x, r.y, r.r / 2), mkRock(r.x, r.y, r.r / 2));
          break;
        }
      }
      if (!r.dead && s.safe <= 0 && Math.hypot(s.x - r.x, s.y - r.y) < r.r * 0.85 + 8) {
        boom(s.x, s.y, 22); snd.beep(110, 0.4, 0.08, 'sawtooth');
        g.lives--;
        if (g.lives <= 0) { best('rocks-best', Math.max(best('rocks-best'), g.score)); lb.submit('rocks', g.score); mode = 'over'; menu.sel = 1; g.started = false; return; }
        g.ship = newShip();
      }
    }
    if (g.score >= g.nextLife) { g.lives++; g.nextLife += 1500; snd.beep(1320, 0.12, 0.05); }
    g.shots = g.shots.filter((b) => b.t > 0);
    g.rocks = g.rocks.filter((r) => !r.dead).concat(born);
    if (!g.rocks.length) { g.wave++; spawnWave(); }
  }
  const choose = (it, exit) => {
    if (it === 'START') { if (!g.started) reset(); mode = 'play'; }
    else if (it === 'RESTART') { reset(); mode = 'play'; }
    else if (it === 'EXIT') exit();
  };
  let menuRows = [];
  return {
    playing: () => mode === 'play',
    frame(p, w, h, dt, t, keys) {
      W = w; H = h;
      const c = p.ctx;
      c.fillStyle = '#02030A'; c.fillRect(0, 0, w, h);
      for (const [sx, sy, b] of stars) { c.fillStyle = `rgba(255,255,255,${0.2 + b * 0.5})`; c.fillRect(sx * w, sy * h, 2, 2); }
      if (mode === 'play') update(dt, keys);
      const inPlay = mode === 'play';
      if (!g.started && mode === 'menu') for (const r of decor) { r.x += r.vx * dt * 0.4; r.y += r.vy * dt * 0.4; r.ang += r.rot * dt * 0.4; wrap(r); drawRock(c, r, 'rgba(180,180,190,.35)', 0); }
      else {
        for (const r of g.rocks) drawRock(c, r, inPlay ? '#EAF6FF' : 'rgba(180,180,190,.35)', inPlay ? 12 : 0);
        c.fillStyle = WH; for (const b of g.shots) c.fillRect(b.x - 2, b.y - 2, 4, 4);
        for (const b of g.bits) { c.globalAlpha = Math.max(0, b.t); c.fillStyle = WH; c.fillRect(b.x, b.y, 2, 2); }
        c.globalAlpha = 1;
        const s = g.ship;
        if (s && inPlay && (s.safe <= 0 || Math.floor(s.safe * 8) % 2)) drawShip(c, s.x, s.y, s.a, 1, g.thrusting);
      }
      // HUD
      const hudColor = inPlay ? WH : 'rgba(244,241,232,.3)';
      vt(p, pad6(g.score).slice(1), 8, 21, 20, hudColor);
      vt(p, `WAVE ${g.wave}`, 8, 38, 11, inPlay ? DIM : 'rgba(244,241,232,.2)');
      vt(p, `NEXT TIER IN ${Math.max(0, g.nextLife - g.score)}`, w / 2, 21, 20, inPlay ? DIM : 'rgba(244,241,232,.2)', 'center');
      for (let i = 0; i < g.lives; i++) drawShip(c, w - 16 - i * 20, 21, -Math.PI / 2, 0.7, false, hudColor);
      if (inPlay && g.banner > 0) { c.globalAlpha = Math.min(1, g.banner) * 0.35; vt(p, `WAVE ${g.wave}`, w / 2, h * 0.4, 48, WH, 'center'); c.globalAlpha = 1; }
      if (inPlay) vt(p, 'MOUSE AIMS  ·  CLICK FIRES  ·  ←/→ ROTATE  ·  ↑ THRUST  ·  SPACE FIRE  ·  ESC MENU', w / 2, h - 16, 13, DIM, 'center');
      else {
        // title screen
        c.fillStyle = 'rgba(2,3,10,.55)'; c.fillRect(0, 0, w, h);
        c.strokeStyle = CY; c.lineWidth = 2; c.shadowColor = CY; c.shadowBlur = 6;
        const m = fl(w * 0.06), my = fl(h * 0.06), Lb = Math.min(w - m * 2, h - my * 2) * 0.14;
        for (const [cx, cy, sx, sy] of [[m, my, 1, 1], [w - m, my, -1, 1], [m, h - my, 1, -1], [w - m, h - my, -1, -1]]) { c.beginPath(); c.moveTo(cx, cy + sy * Lb); c.lineTo(cx, cy); c.lineTo(cx + sx * Lb, cy); c.stroke(); }
        c.shadowBlur = 0;
        const ia = fl(w * 0.06), sa = fl(h * 0.06), aa = sa, fa = w - ia * 2, ha = h - sa * 2;
        const title = mode === 'over' ? 'GAME OVER' : 'ROCKS';
        const ts = fl(h * 0.092), ty0 = aa + fl(ha * 0.1);
        c.font = `${ts}px ${FONT.term}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.shadowColor = MG; c.shadowBlur = ts * 0.25; c.strokeStyle = MG; c.lineWidth = Math.max(3, ts * 0.075);
        c.strokeText(title, w / 2, ty0); c.shadowBlur = 0;
        c.fillStyle = '#FFE8FB'; c.fillText(title, w / 2, ty0);
        const sub = fl(h * 0.03), subY = ty0 + fl(ts * 1.5);
        if (mode === 'over') vt(p, 'GAME OVER', w / 2, subY, sub, YE, 'center', 6);
        else if (g.started) vt(p, 'PAUSED', w / 2, subY, sub, CY, 'center', 4);
        else if (Math.floor(t * 1000 / 700) % 2 === 0) vt(p, 'INSERT COIN', w / 2, subY, sub, YE, 'center', 6);
        const fs = fl(h * 0.028), ty = aa + fl(ha * 0.36), bstep = fl(fs * 1.9), lx = w / 2 - fl(fa * 0.34), rx = w / 2 + fl(fa * 0.34);
        const hi = Math.max(best('rocks-best'), g.score);
        [['SCORE', pad6(g.score), '#F0F4FF'], ['BEST', pad6(hi), YE], ['WAVE', String(g.wave).padStart(2, '0'), CY]].forEach(([k, v, col], i) => {
          vt(p, k, lx, ty + i * bstep, fs, CY, 'left', 3);
          vt(p, v, rx, ty + i * bstep, fs, col, 'right', 5);
        });
        onlineLine(p, 'rocks', w / 2, ty + fl(bstep * 3.05), fl(fs * 0.8), { dim: '#7A82A0', good: GR, bad: MG }, 'center', w * 0.86);
        const R = G.rocksMenu({ x: 0, y: 0, w, h }), mfs = R.itemPx;
        menuRows = [];
        menu.items.forEach((it, i) => {
          const on = i === menu.sel;
          const label = it === 'START' ? (mode === 'over' ? 'NEW GAME' : g.started ? 'RESUME' : 'START') : it;
          const yy = R.firstY + i * R.gap - mfs / 2;
          const tw = vt(p, label, w / 2, yy, mfs, on ? YE : '#7A82A0', 'center', on ? 8 : 2);
          if (on) vt(p, '▷', w / 2 - tw / 2 - mfs * 1.1, yy, mfs * 0.75, YE, 'center', 6);
          menuRows.push({ y: yy, h: R.gap, i });
        });
        const F = fl(h * 0.021);
        vt(p, 'UP DOWN SELECT  ENTER OK  ' + (g.started && mode !== 'over' ? 'ESC RESUME' : 'ESC EXIT'), w / 2, aa + ha - fl(F * 2.2), F, '#2A6F7A', 'center', 2);
      }
    },
    key(e, down, keys, exit) {
      if (mode !== 'play') {
        if (!down) return true;
        if (e.key === 'Escape') { exit(); return true; }
        const r = menu.key(e); if (r && r !== 'move') choose(r, exit); return true;
      }
      if (e.key === 'Escape') { if (down) { mode = 'menu'; menu.sel = 0; for (const k in keys) keys[k] = false; mouse.fire = false; mouse.x = null; } return true; }
      const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ' ': 'fire' };
      if (map[e.key]) { keys[map[e.key]] = down; return true; }
      return false;
    },
    pointer(type, x, y, w, h, keys, exit) {
      if (mode !== 'play') { if (type === 'down') { const row = menuRows.find((r) => Math.abs(y - r.y) < r.h / 2); if (row) { menu.sel = row.i; choose(menu.items[row.i], exit); } } return; }
      if (type === 'leave') { mouse.x = null; mouse.y = null; mouse.fire = false; return; }
      mouse.x = x; mouse.y = y;
      if (type === 'down') mouse.fire = true;
      if (type === 'up') mouse.fire = false;
    },
  };
}

// ======================= Lander =======================
function lander() {
  const menu = menuModel(['START', 'RESTART', 'EXIT']);
  let mode = 'menu', W = 1000, H = 600;
  const LEVELS = 10, PX = 4;
  const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random() * 0.75, Math.random()]);
  const g = { level: 1, lives: 3, score: 0, ter: null, ship: null, msg: '', msgT: 0, wind: 0, started: false };
  const makeTerrain = () => {
    const cols = Math.ceil(W / PX) + 1, hs = new Array(cols), pads = [];
    let y = H * 0.78;
    const padW = Math.round(70 / PX), zones = [];
    for (let i = 0; i < 3; i++) zones.push(Math.floor((cols / 3) * (i + 0.25 + Math.random() * 0.4)));
    for (let i = 0; i < cols; i++) {
      if (zones.some((z) => i >= z && i < z + padW)) { hs[i] = hs[i - 1] ?? y; continue; }
      y += (Math.random() - 0.5) * 14 + (H * 0.8 - y) * 0.02;
      y = Math.max(H * 0.6, Math.min(H * 0.92, y));
      hs[i] = Math.round(y / PX) * PX;
    }
    const mult = [2, 3, 5].sort(() => Math.random() - 0.5);
    zones.forEach((z, i) => pads.push({ x0: z * PX, x1: (z + padW) * PX, y: hs[z], mult: mult[i] }));
    return { hs, pads, base: { x: W * 0.83, y: hs[Math.floor(W * 0.83 / PX)] } };
  };
  const ground = (x) => { const i = Math.max(0, Math.min(g.ter.hs.length - 1, Math.floor(x / PX))); return g.ter.hs[i]; };
  const newShip = () => ({ x: W * 0.12, y: H * 0.22, vx: 30 + g.level * 3, vy: 0, a: 0, fuel: Math.max(450, 1000 - g.level * 50), state: 'fly' });
  const startLevel = () => { g.ter = makeTerrain(); g.ship = newShip(); g.wind = (Math.random() - 0.5) * g.level * 2; g.msg = `LEVEL ${g.level}`; g.msgT = 1.6; };
  const reset = () => { Object.assign(g, { level: 1, lives: 3, score: 0, started: true }); startLevel(); lb.startRun('lander'); };
  const end = () => { best('lander-best', Math.max(best('lander-best'), g.score)); lb.submit('lander', g.score); mode = 'over'; menu.sel = 1; g.started = false; };
  function update(dt, keys) {
    const s = g.ship;
    if (s.state !== 'fly') return;
    const G = 16 + g.level * 1.6;
    if (keys.left || keys.mleft) s.a -= 2.2 * dt;
    if (keys.right || keys.mright) s.a += 2.2 * dt;
    s.a = Math.max(-1.5, Math.min(1.5, s.a));
    if (keys.mup) keys.up = true; else if (keys.mupWas) keys.up = false;
    keys.mupWas = keys.mup;
    if (keys.up && s.fuel > 0) { s.vx += Math.sin(s.a) * 62 * dt; s.vy -= Math.cos(s.a) * 62 * dt; s.fuel -= 55 * dt; if (Math.random() < 0.25) snd.click(0.03); }
    s.vy += G * dt; s.vx += g.wind * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < 0) s.x += W; if (s.x > W) s.x -= W;
    if (s.y < 10) { s.y = 10; s.vy = Math.max(0, s.vy); }
    if (s.y + 15 >= ground(s.x) || s.y + 15 >= ground(s.x - 10) || s.y + 15 >= ground(s.x + 10)) {
      const pad = g.ter.pads.find((pd) => s.x - 10 >= pd.x0 && s.x + 10 <= pd.x1);
      const soft = s.vy < 40 && Math.abs(s.vx) < 25 && Math.abs(s.a) < 0.3;
      if (pad && soft) {
        s.state = 'landed'; s.y = pad.y - 15; s.a = 0;
        const pts = Math.round((50 + s.fuel / 5) * pad.mult);
        g.score += pts; g.msg = `LANDED +${pts}`; g.msgT = 2.2;
        snd.beep(880, 0.1, 0.06); setTimeout(() => snd.beep(1320, 0.18, 0.06), 120);
        setTimeout(() => { if (mode !== 'play') return; if (g.level >= LEVELS) { end(); return; } g.level++; startLevel(); }, 2000);
      } else {
        s.state = 'crash'; g.lives--; g.msg = 'CRASHED'; g.msgT = 2;
        snd.beep(90, 0.5, 0.1, 'sawtooth'); snd.seek(6);
        setTimeout(() => { if (mode !== 'play') return; if (g.lives <= 0) end(); else g.ship = newShip(); }, 1800);
      }
    }
  }
  const choose = (it, exit) => {
    if (it === 'START') { if (!g.started) reset(); mode = 'play'; }
    else if (it === 'RESTART') { reset(); mode = 'play'; }
    else if (it === 'EXIT') exit();
  };
  let menuRows = [];
  return {
    playing: () => mode === 'play',
    frame(p, w, h, dt, t, keys) {
      if (w !== W || h !== H || !g.ter) { W = w; H = h; g.ter = makeTerrain(); if (g.ship) g.ship.x = Math.min(g.ship.x, W - 20); }
      const c = p.ctx;
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#05060F'); sky.addColorStop(1, '#141225');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      for (const [sx, sy, b] of stars) { c.fillStyle = `rgba(255,255,255,${0.12 + b * 0.4})`; c.fillRect(Math.floor(sx * w / 2) * 2, Math.floor(sy * h / 2) * 2, 2, 2); }
      c.fillStyle = '#1D3A6B'; c.beginPath(); c.arc(w * 0.17, h * 0.2, Math.min(w, h) * 0.04, 0, 7); c.fill();
      c.fillStyle = '#2F6E3C'; c.fillRect(w * 0.16, h * 0.185, Math.min(w, h) * 0.025, Math.min(w, h) * 0.018);
      if (mode === 'play') update(dt, keys);
      const inPlay = mode === 'play';
      // terrain
      const { hs, pads, base } = g.ter;
      c.fillStyle = '#1B1A1F'; for (let i = 0; i < hs.length; i++) c.fillRect(i * PX, hs[i], PX, h - hs[i]);
      c.fillStyle = '#2A2830'; for (let i = 0; i < hs.length; i++) c.fillRect(i * PX, hs[i], PX, PX);
      for (const pd of pads) {
        for (let x = pd.x0; x < pd.x1; x += PX * 2) { c.fillStyle = ((x - pd.x0) / (PX * 2)) % 2 ? '#E8C547' : '#1B1A1F'; c.fillRect(x, pd.y - PX, PX * 2, PX); }
        c.fillStyle = '#9A9384'; c.fillRect(pd.x0, pd.y - 26, 2, 26); c.fillStyle = '#E8C547'; c.fillRect(pd.x0 + 2, pd.y - 26, 10, 6);
        vt(p, `x${pd.mult}`, (pd.x0 + pd.x1) / 2, pd.y + 12, 16, '#E8C547', 'center');
      }
      c.fillStyle = '#26303A'; c.fillRect(base.x - 44, base.y - 40, 88, 40); c.fillStyle = '#34414E'; c.fillRect(base.x - 48, base.y - 44, 96, 6);
      c.fillStyle = CY; for (let i = 0; i < 4; i++) c.fillRect(base.x - 34 + i * 20, base.y - 30, 10, 6);
      c.fillStyle = '#0D1114'; c.fillRect(base.x - 10, base.y - 18, 20, 18);
      if (Math.floor(t * 1.6) % 2) { c.fillStyle = '#FF4040'; c.fillRect(base.x + 40, base.y - 52, 4, 4); }
      // ship
      const s = g.ship;
      if (s && inPlay) {
        if (s.state === 'crash') { for (let i = 0; i < 10; i++) { const a = i * 0.63; c.fillStyle = i % 2 ? '#FF6060' : YE; c.fillRect(s.x + Math.cos(a) * (8 + i * 3), s.y - 8 + Math.sin(a) * (6 + i * 2), 4, 4); } }
        else {
          c.save(); c.translate(s.x, s.y); c.rotate(s.a);
          const P = 3, sprite = ['..XXXX..', '.XWWWWX.', '.XWCCWX.', '.XWWWWX.', 'XXXXXXXX', 'X.XXXX.X', 'X......X', 'XX....XX'];
          sprite.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch === '.') return; c.fillStyle = ch === 'C' ? CY : ch === 'W' ? '#D9D9D9' : '#9A9A9A'; c.fillRect((xx - 4) * P, (yy - 5) * P, P, P); }));
          if (keys.up && s.fuel > 0 && s.state === 'fly') { c.fillStyle = Math.random() > 0.5 ? YE : '#FF8A3D'; const fl = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < fl; i++) c.fillRect(-P, (3 + i) * P, P * 2, P); }
          c.restore();
        }
      }
      // HUD
      const dim = inPlay ? GR : 'rgba(140,230,140,.3)';
      const top = 8, bh = Math.max(56, h * 0.11), bw = (w - 32) / 3, fs = Math.max(13, bh * 0.25);
      c.strokeStyle = inPlay ? 'rgba(140,230,140,.25)' : 'rgba(140,230,140,.1)'; c.lineWidth = 1;
      for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(8 + i * (bw + 8), top, bw, bh); c.strokeRect(8.5 + i * (bw + 8), top + 0.5, bw, bh); }
      const alt = s ? Math.max(0, Math.round(ground(s.x) - s.y - 15)) : 0;
      [['ALT', String(alt)], ['V-X', s ? s.vx.toFixed(1) : '0.0'], ['V-Y', s ? s.vy.toFixed(1) : '0.0']].forEach(([k, v], i) => {
        vt(p, k, 16, top + fs * (0.9 + i * 1.05), fs, dim);
        const warn = inPlay && ((k === 'V-Y' && s.vy > 40) || (k === 'V-X' && Math.abs(s.vx) > 25));
        vt(p, v, 8 + bw - 8, top + fs * (0.9 + i * 1.05), fs, warn ? '#FF6060' : dim, 'right');
      });
      vt(p, `LEVEL ${g.level}/${LEVELS}`, w / 2, top + fs * 1.1, fs * 1.1, dim, 'center');
      vt(p, `DRIFT: ${g.wind === 0 ? 'NONE' : (g.wind > 0 ? '→ ' : '← ') + Math.abs(g.wind).toFixed(1)}`, w / 2, top + fs * 2.4, fs, dim, 'center');
      const rx = 16 + 2 * (bw + 8);
      vt(p, 'FUEL', rx, top + fs * 0.9, fs, dim);
      const fuelMax = Math.max(450, 1000 - g.level * 50), fw = bw - fs * 4;
      for (let i = 0; i < 12; i++) { const on = s ? i / 12 < s.fuel / fuelMax : true; c.fillStyle = on ? (s && s.fuel / fuelMax < 0.2 ? '#FF6060' : dim) : 'rgba(140,230,140,.12)'; c.fillRect(rx + fs * 3 + i * (fw / 12), top + fs * 0.55, fw / 12 - 3, fs * 0.7); }
      vt(p, 'SCORE', rx, top + fs * 1.95, fs, dim); vt(p, String(g.score), rx + fs * 3, top + fs * 1.95, fs, dim);
      vt(p, 'LIVES', rx, top + fs * 3, fs, dim);
      for (let i = 0; i < g.lives; i++) { c.fillStyle = dim; const x = rx + fs * 3 + i * fs * 1.1; c.fillRect(x, top + fs * 2.7, fs * 0.7, fs * 0.4); c.fillRect(x + fs * 0.2, top + fs * 2.5, fs * 0.3, fs * 0.2); }
      c.globalAlpha = inPlay ? 0.25 : 0.18; vt(p, `LEVEL ${g.level}`, w * 0.5, h * 0.3, Math.round(h * 0.085), GR, 'center'); c.globalAlpha = 1;
      if (inPlay && g.msgT > 0) { g.msgT -= dt; c.globalAlpha = Math.min(1, g.msgT); vt(p, g.msg, w / 2, h * 0.45, h * 0.07, g.msg.includes('CRASH') ? '#FF6060' : g.msg.includes('LANDED') ? GR : WH, 'center', 8); c.globalAlpha = 1; }
      if (!inPlay) {
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, w, h);
        const x = fl(w * 0.1), ti = fl(h * 0.1), ss = fl(h * 0.032), dpr = p.env.dpr;
        c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        const ay = fl(h * 0.3);
        const title = mode === 'over' ? 'MISSION OVER' : 'LANDER';
        c.font = `${ti}px ${FONT.term}`; c.fillStyle = '#EFF1FA'; c.fillText(title, x, ay);
        const tw = c.measureText(title).width;
        c.fillStyle = '#F0D040'; c.fillRect(x, ay + fl(ti * 0.12), tw, Math.max(2, fl(dpr * 2)));
        c.font = `${ss}px ${FONT.term}`; c.fillStyle = '#5BE0F0';
        c.fillText(mode === 'over' ? 'CRAFT LOST  ·  AWAITING RECOVERY' : g.started ? 'FLIGHT PAUSED  ·  STANDBY' : 'READY FOR LAUNCH', x, ay + fl(ti * 0.62));
        const cs = fl(h * 0.034); c.font = `${cs}px ${FONT.term}`;
        const d = ay + fl(ti * 1.05), u = fl(cs * 1.25);
        const hi = Math.max(best('lander-best'), g.score);
        c.fillStyle = '#7A8392'; c.fillText('SCORE', x, d); c.fillText('HIGH', x, d + u);
        c.fillStyle = '#EFF1FA'; c.fillText(pad6(g.score), x + fl(w * 0.18), d);
        c.fillStyle = '#F0D040'; c.fillText(pad6(hi), x + fl(w * 0.18), d + u);
        { const ol = lb.line('lander'); if (ol) { c.font = `${fitSize(c, ol.text, fl(cs * 0.8), w - x * 2)}px ${FONT.term}`; c.fillStyle = ol.tone === 'good' ? '#8CE68C' : ol.tone === 'bad' ? '#FF6060' : '#7A8392'; c.fillText(ol.text, x, d + fl(u * 2.2)); c.font = `${cs}px ${FONT.term}`; } }
        const J = G.landerMenu({ x: 0, y: 0, w, h }), lpx = J.itemPx, v = fl(20 * dpr);
        c.font = `${lpx}px ${FONT.term}`;
        menuRows = [];
        menu.items.forEach((it, i) => {
          const on = i === menu.sel, gy = J.firstY + i * J.gap;
          const label = it === 'START' ? (mode === 'over' ? 'NEW GAME' : g.started ? 'RESUME GAME' : 'START') : it;
          if (on) { c.fillStyle = '#F0D040'; c.fillRect(x - v, gy - fl(lpx * 0.68), Math.max(3, fl(dpr * 3)), fl(lpx * 0.85)); }
          c.fillStyle = on ? '#F0D040' : '#C4CAD4';
          c.fillText(label, x, gy);
          menuRows.push({ y: gy - lpx * 0.4, h: J.gap, i });
        });
        c.font = `${fl(h * 0.028)}px ${FONT.term}`; c.fillStyle = '#7A8392';
        c.fillText('↑/↓ SELECT  ·  ENTER CONFIRM  ·  ' + (g.started && mode !== 'over' ? 'ESC RESUME' : 'ESC EXIT'), x, h - fl(24 * dpr));
        c.textBaseline = 'middle';
      }
    },
    key(e, down, keys, exit) {
      if (mode !== 'play') { if (!down) return true; if (e.key === 'Escape') { exit(); return true; } const r = menu.key(e); if (r && r !== 'move') choose(r, exit); return true; }
      if (e.key === 'Escape') { if (down) { mode = 'menu'; menu.sel = 0; for (const k in keys) keys[k] = false; } return true; }
      const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ' ': 'up' };
      if (map[e.key]) { keys[map[e.key]] = down; return true; }
      return false;
    },
    pointer(type, x, y, w, h, keys, exit) {
      if (mode !== 'play') { if (type === 'down') { const row = menuRows.find((r) => Math.abs(y - r.y) < r.h / 2); if (row) { menu.sel = row.i; choose(menu.items[row.i], exit); } } return; }
      if (type === 'down') { if (x < w * 0.3) keys.mleft = true; else if (x > w * 0.7) keys.mright = true; else keys.mup = true; }
      if (type === 'up' || type === 'leave') keys.mleft = keys.mright = keys.mup = false;
    },
  };
}

// ======================= Paddle Ball =======================
function pong() {
  const LEVELS = ['EASY', 'NORMAL', 'HARD'];
  const menu = menuModel(['START', 'LEVEL', 'RESTART', 'EXIT']);
  let mode = 'menu', level = 1, pointerY = null;
  const PH = 0.18, WIN = 7;
  const g = { p: 0.5, c: 0.5, bx: 0.5, by: 0.5, vx: 0.45, vy: 0.2, ps: 0, cs: 0, serve: 1.2, started: false, rally: 0, bestRally: 0, matchRally: 0 };
  const serve = (dir) => { Object.assign(g, { bx: 0.5, by: 0.5, vx: 0.42 * dir, vy: (Math.random() - 0.5) * 0.5, serve: 1, rally: 0 }); };
  const reset = () => { Object.assign(g, { p: 0.5, c: 0.5, ps: 0, cs: 0, started: true, matchRally: 0 }); serve(Math.random() < 0.5 ? 1 : -1); lb.startRun('pong'); };
  function update(dt, w, h, keys) {
    if (g.serve > 0) g.serve -= dt;
    const sp = 1.15 * dt;
    if (keys.up) g.p -= sp;
    if (keys.down) g.p += sp;
    if (pointerY != null) g.p += (pointerY - g.p) * Math.min(1, dt * 14);
    g.p = Math.max(PH / 2, Math.min(1 - PH / 2, g.p));
    const cpu = [0.5, 0.72, 1.0][level];
    const target = g.vx > 0 ? g.by : 0.5;
    g.c += Math.max(-cpu * dt, Math.min(cpu * dt, target - g.c));
    g.c = Math.max(PH / 2, Math.min(1 - PH / 2, g.c));
    if (g.serve > 0.6) return;
    g.bx += g.vx * dt; g.by += g.vy * dt * (w / h);
    if (g.by < 0.01 || g.by > 0.99) { g.vy *= -1; g.by = Math.max(0.01, Math.min(0.99, g.by)); snd.beep(440, 0.03, 0.05); }
    const hit = (py) => Math.abs(g.by - py) < PH / 2 + 0.012;
    if (g.vx < 0 && g.bx < 0.065 && g.bx > 0.035 && hit(g.p)) { g.vx = Math.abs(g.vx) * 1.06; g.vy = (g.by - g.p) * 3; g.rally++; g.bestRally = Math.max(g.bestRally, g.rally); g.matchRally = Math.max(g.matchRally, g.rally); snd.beep(880, 0.04, 0.06); }
    if (g.vx > 0 && g.bx > 0.935 && g.bx < 0.965 && hit(g.c)) { g.vx = -Math.abs(g.vx) * 1.06; g.vy = (g.by - g.c) * 3; snd.beep(660, 0.04, 0.06); }
    if (g.bx < -0.02) { g.cs++; snd.beep(180, 0.2, 0.06); serve(1); }
    if (g.bx > 1.02) { g.ps++; snd.beep(1200, 0.15, 0.05); serve(-1); }
    if (g.ps >= WIN || g.cs >= WIN) { best('pong-best', Math.max(best('pong-best'), g.bestRally)); lb.submit('pong', g.matchRally); mode = 'over'; menu.sel = 2; g.started = false; }
  }
  const choose = (it, exit) => {
    if (it === 'START') { if (!g.started) reset(); mode = 'play'; }
    else if (it === 'LEVEL') { level = (level + 1) % 3; }
    else if (it === 'RESTART') { reset(); mode = 'play'; }
    else if (it === 'EXIT') exit();
  };
  let menuRows = [];
  return {
    playing: () => mode === 'play',
    frame(p, w, h, dt, t, keys) {
      const c = p.ctx;
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      if (mode === 'play') update(dt, w, h, keys);
      const inPlay = mode === 'play';
      c.globalAlpha = inPlay ? 1 : 0.28;
      c.fillStyle = WH;
      for (let y = 0; y < h; y += 26) c.fillRect(w / 2 - 3, y, 6, 14);
      const pw = Math.max(10, w * 0.012);
      c.shadowColor = WH; c.shadowBlur = inPlay ? 10 : 0;
      c.fillRect(w * 0.05, (g.p - PH / 2) * h, pw, PH * h);
      c.fillRect(w * 0.95 - pw, (g.c - PH / 2) * h, pw, PH * h);
      const bs = Math.max(10, w * 0.012);
      if (inPlay && g.serve <= 0.6) c.fillRect(g.bx * w - bs / 2, g.by * h - bs / 2, bs, bs);
      c.shadowBlur = 0;
      // big score digits
      const sc = (n, x) => { c.font = `${Math.round(h * 0.18)}px ${FONT.pixel}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = WH; c.fillText(String(n), x, h * 0.13); };
      sc(g.ps, w * 0.42); sc(g.cs, w * 0.58);
      c.globalAlpha = 1;
      if (inPlay) vt(p, 'W/S OR ARROWS OR MOUSE  ·  ESC MENU', w / 2, h - 16, 13, DIM, 'center');
      else {
        const dpr = p.env.dpr, r = fl(h * 0.13), i2 = fl(h * 0.03), a = h * 0.2;
        const title = 'PADDLE BALL';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${r}px ${FONT.term}`; c.fillStyle = '#FFFFFF'; c.fillText(title, w / 2, a);
        const f = c.measureText(title).width;
        c.fillRect(w / 2 - f * 0.3, a + r * 0.52, f * 0.6, Math.max(2, fl(dpr * 2)));
        c.font = `${i2}px ${FONT.term}`; c.fillStyle = '#888888';
        c.fillText(mode === 'over' ? `- ${g.ps > g.cs ? 'YOU WIN' : 'YOU LOSE'}  ${g.ps}-${g.cs} -` : g.started ? '- PAUSED -' : `- FIRST TO ${WIN} -`, w / 2, a + r * 0.95);
        const cs = fl(h * 0.032); c.font = `${cs}px ${FONT.term}`;
        const d = a + fl(r * 1.5), u = fl(cs * 1.25), pl = w / 2 - fl(w * 0.02), pr = w / 2 + fl(w * 0.02);
        c.fillStyle = '#888888'; c.textAlign = 'right'; c.fillText('RALLY', pl, d); c.fillText('BEST', pl, d + u); c.fillText('MATCH', pl, d + u * 2);
        c.fillStyle = '#FFFFFF'; c.textAlign = 'left'; c.fillText(String(g.rally), pr, d); c.fillText(String(Math.max(g.bestRally, best('pong-best'))), pr, d + u); c.fillText(`${g.ps}-${g.cs}`, pr, d + u * 2);
        { const ol = lb.line('pong'); if (ol) { c.font = `${fitSize(c, ol.text, fl(cs * 0.8), w * 0.86)}px ${FONT.term}`; c.textAlign = 'center'; c.fillStyle = ol.tone === 'good' ? '#FFFFFF' : ol.tone === 'bad' ? '#FF6060' : '#666666'; c.fillText(ol.text, w / 2, d + fl(u * 3.4)); c.font = `${cs}px ${FONT.term}`; } }
        c.textAlign = 'center';
        const M = G.pongMenu({ x: 0, y: 0, w, h }), mfs = M.itemPx;
        c.font = `${mfs}px ${FONT.term}`;
        menuRows = [];
        menu.items.forEach((it, i) => {
          const on = i === menu.sel, gy = M.firstY + i * M.gap;
          const label = it === 'LEVEL' ? `◄  ${LEVELS[level]}  ►` : it === 'START' ? (mode === 'over' ? 'NEW GAME' : g.started ? 'RESUME GAME' : 'START') : it;
          c.fillStyle = on ? '#FFFFFF' : '#888888';
          c.fillText(on && it !== 'LEVEL' ? `▶  ${label}  ◀` : label, w / 2, gy);
          menuRows.push({ y: gy, h: M.gap, i });
        });
        c.font = `${fl(h * 0.026)}px ${FONT.term}`; c.fillStyle = '#888888';
        c.fillText('↑/↓ SELECT  ·  ←/→ DIFFICULTY  ·  ENTER CONFIRM  ·  ' + (g.started && mode !== 'over' ? 'ESC RESUME' : 'ESC EXIT'), w / 2, h - 24 * dpr);
        c.textAlign = 'left';
      }
    },
    key(e, down, keys, exit) {
      if (mode !== 'play') {
        if (!down) return true;
        if (e.key === 'Escape') { exit(); return true; }
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && menu.items[menu.sel] === 'LEVEL') { level = (level + (e.key === 'ArrowRight' ? 1 : 2)) % 3; snd.click(0.1); return true; }
        const r = menu.key(e); if (r && r !== 'move') choose(r, exit); return true;
      }
      if (e.key === 'Escape') { if (down) { mode = 'menu'; menu.sel = 0; keys.up = keys.down = false; } return true; }
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') { keys.up = down; pointerY = null; return true; }
      if (k === 's' || k === 'arrowdown') { keys.down = down; pointerY = null; return true; }
      return false;
    },
    pointer(type, x, y, w, h, keys, exit) {
      if (mode !== 'play') { if (type === 'down') { const row = menuRows.find((r) => Math.abs(y - r.y) < r.h / 2); if (row) { menu.sel = row.i; choose(menu.items[row.i], exit); } } return; }
      pointerY = y / h;
    },
  };
}
