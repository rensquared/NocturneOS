// Leaderboard (Nocturne, owner 2026-10-12): every player's best per game, ranked, shown by wallet. One tab per game;
// the signed-in wallet's own row is marked. Drawn in the desktop's paper style (see about.js, settings).
import * as G from '../geom.js';
import { C, FONT, fl, ie } from '../geom.js';
import * as lb from '../wallet.js';

const TAB_KEY = 'mod-lb-tab';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (ms) => { const d = new Date(ms); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const num = (n) => Number(n || 0).toLocaleString('en-US');
const YOU = 'rgba(42,111,142,0.12)';

export function createLeaderboard({ desk, arg }) {
  let tab = (arg && arg.game) || (() => { try { return localStorage.getItem(TAB_KEY); } catch { return null; } })() || 'rocks';
  if (!lb.BOARDS.some(([id]) => id === tab)) tab = 'rocks';
  const cache = {};   // game -> { state: 'loading' | 'ready' | 'error', rows, me, players, msg, at }
  let scroll = 0, busy = false, wallet = lb.current()?.wallet || null;

  function load(game, force) {
    const c = cache[game];
    if (c && c.loading) return;
    if (c && !force && c.state !== 'error' && Date.now() - c.at < 20000) return;
    cache[game] = { ...(c || { state: 'loading' }), loading: true, at: Date.now() };
    lb.top(game).then(
      (d) => { cache[game] = { state: 'ready', rows: d.rows || [], me: d.me || null, players: d.players || 0, at: Date.now() }; desk.invalidate(); },
      (e) => { cache[game] = { state: 'error', msg: lb.reason(e), at: Date.now() }; desk.invalidate(); },
    );
  }
  // A new sign-in, a sign-out or a posted score reloads the open tab.
  const off = lb.onChange(() => {
    const w = lb.current()?.wallet || null;
    const posted = lb.status[tab]?.state === 'posted';
    if (w !== wallet || posted) { wallet = w; for (const k in cache) cache[k].at = 0; load(tab, true); }
    desk.invalidate();
  });
  const pick = (id) => { if (id === tab) return; tab = id; scroll = 0; try { localStorage.setItem(TAB_KEY, id); } catch { /* fine */ } load(tab); };
  const signIn = () => desk.open('wallet', { next: 'leaderboard' });
  const signOut = () => { lb.disconnect(); };
  const play = () => desk.open(tab);
  // drag the list (phones have no wheel): one row per row height dragged
  let dragY = null, dragFrom = 0;
  const drag = (rowH) => ({
    onDown: (pt) => { dragY = pt.y; dragFrom = scroll; },
    onDrag: (pt) => { if (dragY !== null) scroll = Math.max(0, dragFrom + Math.round((dragY - pt.y) / rowH)); },
    onUp: () => { dragY = null; },
  });
  load(tab);
  const refresh = setInterval(() => { load(tab); }, 30000);

  return {
    title: 'Leaderboard',
    wheel(dy) { scroll = Math.max(0, scroll + (dy > 0 ? 1 : -1)); },
    destroy() { off(); clearInterval(refresh); },
    paint(p, o) {
      if (o.phone) return paintPhone(p, o);
      const c = p.ctx, env = p.env, d = env.dpr, fr = G.z(env, 0.5), frBig = G.z(env, 1.2, 1.6);
      const padX = fl(o.w * 0.045), x0 = o.x + padX, x1 = o.x + o.w - padX;
      const titlePx = ie(26 * d, o.h * 0.07), base = ie(12 * d, o.h * 0.023), small = ie(10 * d, o.h * 0.019);
      let y = o.y + fl(o.h * 0.07);
      G.text(c, 'Leaderboard', x0, y, `600 ${titlePx}px ${FONT.serif}`, C.ink, frBig);
      y += fl(titlePx * 1.25);
      G.text(c, 'Every player’s best, ranked by wallet. Connect a wallet to play ranked and get on the board.', x0, y, `400 ${base}px ${FONT.serif}`, C.inkSoft, fr);
      y += fl(base * 2.6);

      // tabs on the left, the wallet on the right
      const bh = fl(base * 2.5), gap = fl(base * 0.6);
      let tx = x0;
      for (const [id, label] of lb.BOARDS) {
        const w = Math.ceil(G.measure(label, `400 ${base}px ${FONT.ui}`)) + fl(base * 2.4), on = id === tab;
        G.button(c, env, { x: tx, y, w, h: bh }, label, on, base, p.hot('lbtab:' + id));
        p.region({ id: 'lbtab:' + id, x: tx, y, w, h: bh, cursor: 'pointer', onClick: () => pick(id) });
        tx += w + gap;
      }
      const s = lb.current();
      if (s) {
        const lw = Math.ceil(G.measure('Disconnect', `400 ${base}px ${FONT.ui}`)) + fl(base * 2.4), bx = x1 - lw;
        G.button(c, env, { x: bx, y, w: lw, h: bh }, 'Disconnect', false, base, p.hot('lb:out'));
        p.region({ id: 'lb:out', x: bx, y, w: lw, h: bh, cursor: 'pointer', onClick: signOut });
        const iw = fl(base * 1.25), label = lb.short(s.wallet), tw = G.measure(label, `500 ${base}px ${FONT.plex}`);
        const lx = bx - fl(base * 1.2) - tw;
        G.Ne(c, 'wallet', lx - iw - fl(base * 0.5), y + (bh - iw) / 2, iw, C.ink, fr);
        G.text(c, label, lx, y + bh / 2, `500 ${base}px ${FONT.plex}`, C.ink, fr, 'left', 'middle');
      } else {
        const lw = Math.ceil(G.measure('Connect wallet', `400 ${base}px ${FONT.ui}`)) + fl(base * 2.4), bx = x1 - lw;
        G.button(c, env, { x: bx, y, w: lw, h: bh }, 'Connect wallet', true, base, p.hot('lb:in'));
        p.region({ id: 'lb:in', x: bx, y, w: lw, h: bh, cursor: 'pointer', onClick: signIn });
      }
      y += bh + fl(base * 1.6);

      // the table
      const board = lb.BOARDS.find(([id]) => id === tab), data = cache[tab] || { state: 'loading' };
      const rowH = fl(base * 2.3), footH = fl(base * 3.2), bottom = o.y + o.h - fl(o.h * 0.05);
      const cols = { rank: x0 + fl(base * 0.8), wallet: x0 + fl(base * 4.6), score: x1 - fl(o.w * 0.2), date: x1 - fl(base * 0.8) };
      const head = (t, x, align) => G.text(c, t, x, y + rowH / 2, `600 ${small}px ${FONT.ui}`, C.inkMuted, fr, align, 'middle');
      head('RANK', cols.rank, 'left'); head('WALLET', cols.wallet, 'left'); head(board[2], cols.score, 'right'); head('SET ON', cols.date, 'right');
      y += rowH;
      c.fillStyle = C.divider; c.fillRect(x0, y, x1 - x0, Math.max(1, fl(d)));
      const listTop = y + fl(d * 2), listBottom = bottom - footH;
      const fits = Math.max(1, fl((listBottom - listTop) / rowH));
      const msgAt = (t, color) => G.text(c, t, x0 + fl(base * 0.8), listTop + rowH, `400 ${base}px ${FONT.serif}`, color, fr, 'left', 'middle');
      if (data.state === 'loading') msgAt('Loading the scores…', C.inkMuted);
      else if (data.state === 'error') msgAt('Could not load the scores: ' + data.msg, C.error);
      else if (!data.rows.length) msgAt(`No scores yet. Play ${board[1]} and be the first on the board.`, C.inkSoft);
      else {
        const rows = data.rows, maxScroll = Math.max(0, rows.length - fits);
        if (scroll > maxScroll) scroll = maxScroll;
        for (let i = 0; i < fits && scroll + i < rows.length; i++) {
          const r = rows[scroll + i], ry = listTop + i * rowH, mine = s && r.wallet === s.wallet;
          drawRow(p, r, ry, rowH, cols, x0, x1, base, fr, mine);
        }
        if (maxScroll > 0) {   // a thin scroll bar
          const th = listBottom - listTop, bh2 = Math.max(fl(base * 2), th * fits / rows.length), by = listTop + (th - bh2) * (scroll / maxScroll);
          G.fillRR(c, x1 + fl(padX * 0.35), by, Math.max(2, fl(d * 3)), bh2, fl(d * 1.5), 'rgba(0,0,0,0.18)');
        }
      }
      p.region({ id: 'lb:list', x: x0, y: listTop, w: x1 - x0, h: listBottom - listTop, onWheel: (dy) => { scroll = Math.max(0, scroll + (dy > 0 ? 1 : -1)); }, ...drag(rowH) });

      // footer: the player count, your place if it is off screen, and Play
      const fy = listBottom + fl(base * 0.6);
      c.fillStyle = C.divider; c.fillRect(x0, listBottom, x1 - x0, Math.max(1, fl(d)));
      const me = data.state === 'ready' ? data.me : null;
      let left = data.state === 'ready' ? `${num(data.players)} ${data.players === 1 ? 'player' : 'players'}` : '';
      if (s && me) left += `  ·  You: #${me.rank}, ${num(me.best)}`;
      else if (s && data.state === 'ready') left += '  ·  You are not on this board yet';
      if (left) G.text(c, left, x0, fy + bh / 2, `500 ${base}px ${FONT.ui}`, C.inkSoft, fr, 'left', 'middle');
      const playLabel = `Play ${board[1]}`, pw = Math.ceil(G.measure(playLabel, `400 ${base}px ${FONT.ui}`)) + fl(base * 2.4);
      G.button(c, env, { x: x1 - pw, y: fy, w: pw, h: bh }, playLabel, true, base, p.hot('lb:play'));
      p.region({ id: 'lb:play', x: x1 - pw, y: fy, w: pw, h: bh, cursor: 'pointer', onClick: play });
      c.textAlign = 'left'; c.textBaseline = 'top';
    },
  };

  function drawRow(p, r, ry, rowH, cols, x0, x1, base, fr, mine) {
    const c = p.ctx, cy = ry + rowH / 2;
    if (mine) G.fillRR(c, x0, ry + fl(rowH * 0.08), x1 - x0, fl(rowH * 0.84), fl(rowH * 0.24), YOU);
    const podium = r.rank <= 3;
    G.text(c, String(r.rank).padStart(2, '0'), cols.rank, cy, `${podium ? 600 : 400} ${base}px ${FONT.plex}`, podium ? C.ink : C.inkMuted, fr, 'left', 'middle');
    if (r.rank === 1) G.Ne(c, 'trophy', cols.rank + fl(base * 1.7), cy - fl(base * 0.55), fl(base * 1.1), C.ink, 0);
    const ww = G.text(c, lb.short(r.wallet), cols.wallet, cy, `${mine ? 600 : 400} ${base}px ${FONT.plex}`, C.ink, fr, 'left', 'middle');
    if (mine) G.text(c, 'YOU', cols.wallet + ww + fl(base * 0.8), cy, `600 ${fl(base * 0.8)}px ${FONT.ui}`, C.link, fr, 'left', 'middle');
    G.text(c, num(r.best), cols.score, cy, `${podium ? 600 : 400} ${base}px ${FONT.plex}`, C.ink, fr, 'right', 'middle');
    G.text(c, day(r.at), cols.date, cy, `400 ${fl(base * 0.9)}px ${FONT.ui}`, C.inkMuted, fr, 'right', 'middle');
  }

  function paintPhone(p, o) {
    const c = p.ctx, env = p.env, t = o.m, d = env.dpr, fr = Math.max(1, Math.round(d * 0.9) - 1);
    const x0 = o.x + t.pad, x1 = o.x + o.w - t.pad, base = t.fs, small = t.fsSm;
    const closeH = Math.round(t.row * 0.56);
    let y = o.y + t.pad;
    G.text(c, 'Leaderboard', x0, y + closeH / 2, `${t.serifLg}px ${FONT.serif}`, C.ink, Math.max(1, Math.round(d * 1.15) - 1), 'left', 'middle');
    y += Math.max(closeH, t.serifLg * 1.15) + t.pad * 0.9;
    // tabs: three across
    const bh = Math.round(base * 2.5), gap = fl(base * 0.5), tw = fl((x1 - x0 - gap * 2) / 3);
    lb.BOARDS.forEach(([id, label], i) => {
      const bx = x0 + i * (tw + gap);
      G.button(c, env, { x: bx, y, w: tw, h: bh }, label, id === tab, fl(small * 1.1), p.hot('lbtab:' + id));
      p.region({ id: 'lbtab:' + id, x: bx, y, w: tw, h: bh, cursor: 'pointer', onClick: () => pick(id) });
    });
    y += bh + fl(base * 0.9);
    const s = lb.current();
    if (s) {
      const ow = Math.ceil(G.measure('Disconnect', `400 ${small}px ${FONT.ui}`)) + fl(base * 1.8), sh = Math.round(base * 2.1);
      G.Ne(c, 'wallet', x0, y + (sh - fl(base * 1.15)) / 2, fl(base * 1.15), C.ink, fr);
      G.text(c, lb.short(s.wallet), x0 + fl(base * 1.7), y + sh / 2, `500 ${base}px ${FONT.plex}`, C.ink, fr, 'left', 'middle');
      G.button(c, env, { x: x1 - ow, y, w: ow, h: sh }, 'Disconnect', false, small, p.hot('lb:out'));
      p.region({ id: 'lb:out', x: x1 - ow, y, w: ow, h: sh, cursor: 'pointer', onClick: signOut });
      y += sh + fl(base * 0.8);
    } else {
      G.button(c, env, { x: x0, y, w: x1 - x0, h: bh }, 'Connect wallet', true, base, p.hot('lb:in'));
      p.region({ id: 'lb:in', x: x0, y, w: x1 - x0, h: bh, cursor: 'pointer', onClick: signIn });
      y += bh + fl(base * 0.8);
    }
    const board = lb.BOARDS.find(([id]) => id === tab), data = cache[tab] || { state: 'loading' };
    const rowH = Math.round(base * 2.4), bottom = o.y + o.h - t.pad, playY = bottom - bh;
    const cols = { rank: x0, wallet: x0 + fl(base * 3.2), score: x1, date: null };
    G.text(c, 'RANK', cols.rank, y + rowH / 2, `600 ${small}px ${FONT.ui}`, C.inkMuted, fr, 'left', 'middle');
    G.text(c, 'WALLET', cols.wallet, y + rowH / 2, `600 ${small}px ${FONT.ui}`, C.inkMuted, fr, 'left', 'middle');
    G.text(c, board[2], cols.score, y + rowH / 2, `600 ${small}px ${FONT.ui}`, C.inkMuted, fr, 'right', 'middle');
    y += rowH;
    c.fillStyle = C.divider; c.fillRect(x0, y, x1 - x0, Math.max(1, fl(d)));
    const listTop = y + fl(d * 2), listBottom = playY - fl(base * 2.6), fits = Math.max(1, fl((listBottom - listTop) / rowH));
    const msg = (text, color) => { c.font = `400 ${base}px ${FONT.serif}`; G.paragraph(c, env, text, x0, listTop + fl(base * 0.6), x1 - x0, Math.round(base * 1.45), color, fr); };
    c.textBaseline = 'top'; c.textAlign = 'left';
    if (data.state === 'loading') msg('Loading the scores…', C.inkMuted);
    else if (data.state === 'error') msg('Could not load the scores: ' + data.msg, C.error);
    else if (!data.rows.length) msg(`No scores yet. Play ${board[1]} and be the first on the board.`, C.inkSoft);
    else {
      const rows = data.rows, maxScroll = Math.max(0, rows.length - fits);
      if (scroll > maxScroll) scroll = maxScroll;
      for (let i = 0; i < fits && scroll + i < rows.length; i++) {
        const r = rows[scroll + i], ry = listTop + i * rowH, mine = s && r.wallet === s.wallet, cy = ry + rowH / 2;
        if (mine) G.fillRR(c, x0 - fl(base * 0.4), ry + fl(rowH * 0.08), x1 - x0 + fl(base * 0.8), fl(rowH * 0.84), fl(rowH * 0.24), YOU);
        const podium = r.rank <= 3;
        G.text(c, String(r.rank).padStart(2, '0'), cols.rank, cy, `${podium ? 600 : 400} ${base}px ${FONT.plex}`, podium ? C.ink : C.inkMuted, fr, 'left', 'middle');
        const ww = G.text(c, lb.short(r.wallet), cols.wallet, cy, `${mine ? 600 : 400} ${base}px ${FONT.plex}`, C.ink, fr, 'left', 'middle');
        if (mine) G.text(c, 'YOU', cols.wallet + ww + fl(base * 0.6), cy, `600 ${fl(small * 0.9)}px ${FONT.ui}`, C.link, fr, 'left', 'middle');
        G.text(c, num(r.best), cols.score, cy, `${podium ? 600 : 400} ${base}px ${FONT.plex}`, C.ink, fr, 'right', 'middle');
      }
    }
    p.region({ id: 'lb:list', x: x0, y: listTop, w: x1 - x0, h: listBottom - listTop, onWheel: (dy) => { scroll = Math.max(0, scroll + (dy > 0 ? 1 : -1)); }, ...drag(rowH) });
    const me = data.state === 'ready' ? data.me : null;
    let line = data.state === 'ready' ? `${num(data.players)} ${data.players === 1 ? 'player' : 'players'}` : '';
    if (s && me) line += `  ·  You: #${me.rank}, ${num(me.best)}`;
    if (line) G.text(c, line, x0, listBottom + fl(base * 1.3), `500 ${small}px ${FONT.ui}`, C.inkSoft, fr, 'left', 'middle');
    G.button(c, env, { x: x0, y: playY, w: x1 - x0, h: bh }, `Play ${board[1]}`, true, base, p.hot('lb:play'));
    p.region({ id: 'lb:play', x: x0, y: playY, w: x1 - x0, h: bh, cursor: 'pointer', onClick: play });
    c.textAlign = 'left'; c.textBaseline = 'top';
  }
}
