// The loading screen the owner asked for (2026-10-12): the retro page's X splash, the same drawing
// (two dithered hands, LOADING..., the bar) through the same tube shader (gl.js, copied from
// lm-retro), over the Juno page from the first paint. The bar is real (owner, later the same day):
// it follows the page's own loading (scripts, the 3D model, the environment map, the 3D canvas, the
// first screen video) and the screen ends when the bot is fully in, then 0.4 s of black as on the
// retro page. Under it the page's soundtrack (ambient.mp3) fades in (see the soundtrack section for
// when browsers allow it); the robot does not speak until the loading screen is gone.
import { Tube, lookFor } from './gl.js';

const FLASH = 400, MIN_SHOW = 1200, MAX_WAIT = 30000, SETTLE = 250;
const ART = { src: '/assets/vendor/loading/splash-white.png', box: { x: 28, y: 274, w: 945, h: 441 }, aspect: 945 / 441, ink: '#EDEAE0' };
const AMBIENT = '/assets/juno/fx/ambient.mp3';
const VOLUME = 0.5;   // the page's own resting level for the ambient

const overlay = document.getElementById('mod-loading');
if (overlay) run(overlay);

function run(overlay) {
  const screen = overlay.querySelector('canvas');
  const frame = document.createElement('canvas');
  const fctx = frame.getContext('2d');
  const dpr = () => Math.min(devicePixelRatio || 1, 2);
  const phone = () => Math.min(innerWidth, innerHeight) < 700;
  const vw = () => Math.max(50, overlay.clientWidth || innerWidth);
  const vh = () => Math.max(50, overlay.clientHeight || innerHeight);
  let tube = null;
  try { tube = new Tube(screen); } catch (e) { tube = null; }
  if (!tube || !tube.ok) { screen.replaceWith(frame); frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; }

  // ---- what "loaded" means: the page's own milestones, each a share of the bar ----
  const steps = { load: 0.25, model: 0.5, envmap: 0.6, canvas: 0.8, video: 0.95 };
  const hit = {};
  let target = 0.05;
  const mark = (k) => { if (!hit[k]) { hit[k] = performance.now(); target = Math.max(target, steps[k] || target); } };
  const seen = (name) => {
    if (name.indexOf('juno.glb') >= 0) mark('model');
    if (name.indexOf('envmap.exr') >= 0) mark('envmap');
    if (name.indexOf('/assets/mux/') >= 0 && name.indexOf('.mp4') >= 0) mark('video');
  };
  try {
    for (const e of performance.getEntriesByType('resource')) seen(e.name);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) seen(e.name); }).observe({ type: 'resource', buffered: true });
  } catch (e) { /* no resource timing: the canvas alone ends the wait */ }
  // the TV's first video: the page keeps its <video> off the page, so its play() is wrapped and
  // the "playing" event (real frames available) is the milestone
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.tagName === 'VIDEO' && (this.currentSrc || this.src || '').indexOf('/assets/mux/') >= 0) this.addEventListener('playing', () => mark('video'), { once: true });
    return origPlay.apply(this, arguments);
  };
  if (document.readyState === 'complete') mark('load'); else addEventListener('load', () => mark('load'));
  const sceneCanvas = () => {
    // the 3D renderer's canvas is window sized; the small audio visualizer canvas does not count
    for (const c of document.querySelectorAll('canvas')) if (c !== screen && c !== frame && c.width >= 200 && c.height >= 200 && c.isConnected) return true;
    return false;
  };

  // ---- the drawing, as the retro page draws it (without the hands) ----

  const start = performance.now();
  let shown = 0, lastT = start, black = false;
  function paint() {
    const d = dpr();
    const W = Math.max(1, Math.floor(vw() * d)), H = Math.max(1, Math.floor(vh() * d));
    if (frame.width !== W || frame.height !== H) { frame.width = W; frame.height = H; }
    const ctx = fctx, w = W, h = H, now = performance.now(), el = now - start;
    const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    // the bar eases toward what has really loaded
    shown += (target - shown) * Math.min(1, dt * (target >= 1 ? 10 : 4));
    if (target >= 1 && shown > 0.99) shown = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, w, h);
    if (black) return;
    const s = Math.floor(Math.min(w * 0.38, h * 0.58)), cx = w / 2, cy = Math.floor(h * 0.45);
    const bw = Math.floor(s * 0.66), bh = Math.floor(bw / ART.aspect);
    // the hands are not drawn (owner 2026-10-12: "from both loading screens i want the hands removed")
    const fs = Math.max(14, Math.floor(s * 0.055));
    ctx.save();
    ctx.font = `${fs}px VT323, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#EDEAE0'; ctx.shadowColor = 'rgba(237, 234, 224, 0.75)'; ctx.shadowBlur = Math.floor(fs * 0.9);
    // LOADING... and the bar sit as one block in the middle of the screen (owner 2026-10-12)
    const barH = Math.max(6, Math.round(fs * 0.62));
    const dots = Math.min(1 + Math.floor(el / 500), 3), ty = Math.floor(h / 2 - (Math.floor(fs * 1.9) + barH) / 2);
    ctx.fillText('LOADING' + '.'.repeat(dots), cx, ty);
    ctx.restore();
    const barW = Math.round(bw * 0.58), barX = Math.round(cx - barW / 2), barY = ty + Math.floor(fs * 1.9);
    ctx.save();
    ctx.shadowColor = 'rgba(237, 234, 224, 0.75)'; ctx.shadowBlur = Math.floor(fs * 0.7);
    ctx.strokeStyle = '#EDEAE0'; ctx.lineWidth = 1; ctx.strokeRect(barX + 0.5, barY + 0.5, barW, barH);
    const pad = Math.max(2, Math.round(barH * 0.25));
    ctx.fillStyle = '#EDEAE0'; ctx.fillRect(barX + pad, barY + pad, Math.round((barW - pad * 2) * shown), barH - pad * 2);
    ctx.restore();
  }

  let done = false;
  function loop() {
    if (done) return;
    paint();
    if (tube && tube.ok) tube.draw(frame, lookFor('splash', phone()));
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---- the soundtrack (the page's ambient), fading in under the loading screen ----
  // Browsers only allow sound once the visitor has clicked, tapped or pressed a key on the site (or
  // arrived by clicking on it, as through the password page). So it starts at once when allowed,
  // otherwise on the first click / tap / key here; that same click also counts as the robot page's
  // "[CLICK] TO START", so the visitor is not asked twice.
  const music = new Audio(AMBIENT);
  window.__modLoaderMusic = music;   // so the retro layer can fade it out with the page's own (Mod)
  music.loop = true; music.volume = 0; music.preload = 'auto';
  let musicOn = false, handed = false, musicStart = 0;
  const tryMusic = () => {
    if (musicOn) return;
    music.play().then(() => { if (!musicOn) { musicOn = true; musicStart = performance.now(); } }).catch(() => {});
  };
  tryMusic();
  function unlock() {
    tryMusic();
    window.dispatchEvent(new Event('mod-audio-unlocked'));   // the page accepts audio (patched in the build)
  }
  overlay.addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);
  function pageAmbient() {
    for (const a of document.querySelectorAll('audio')) if (a !== music && (a.currentSrc || a.src || '').indexOf('ambient') >= 0) return a;
    return null;
  }
  const level = () => VOLUME * Math.min(1, (performance.now() - musicStart) / 2500);
  function tickMusic() {
    if (handed) return;
    const a = pageAmbient();
    if (a && !a.paused && musicOn) {
      // the page's own player is playing: it takes over at the same point and level, then rises
      handed = true;
      try { a.currentTime = music.currentTime; } catch (e) { /* not seekable yet */ }
      const from = music.volume;
      a.volume = from;
      music.pause();
      const tStart = performance.now(), ms = Math.max(400, 2500 - (performance.now() - musicStart));
      (function rise() {
        const k = Math.min(1, (performance.now() - tStart) / ms);
        if (a.volume < from + (VOLUME - from) * k) a.volume = from + (VOLUME - from) * k;
        if (k < 1) requestAnimationFrame(rise);
      })();
      return;
    }
    if (musicOn) music.volume = level();
    requestAnimationFrame(tickMusic);
  }
  requestAnimationFrame(tickMusic);

  // ---- the end: the bot is fully in ----
  function finish() {
    if (done) return;
    done = true;
    HTMLMediaElement.prototype.play = origPlay;
    overlay.removeEventListener('pointerdown', unlock);
    removeEventListener('keydown', unlock);
    overlay.remove();
    window.dispatchEvent(new Event('mod-loading-done'));   // the page speaks the line it held back
  }
  function wait() {
    const el = performance.now() - start;
    if (sceneCanvas()) mark('canvas');
    // the first screen video may not register on some browsers: the canvas plus a moment is enough
    if (hit.canvas && !hit.video && performance.now() - hit.canvas > 1500) mark('video');
    if (hit.canvas && hit.video && performance.now() - Math.max(hit.canvas, hit.video) > SETTLE) target = 1;
    const ready = target >= 1 && shown >= 1 && el >= MIN_SHOW;
    if (ready || el >= MAX_WAIT) {
      black = true;
      setTimeout(finish, FLASH);
      return;
    }
    setTimeout(wait, 100);
  }
  wait();
}
