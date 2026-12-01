// Sound, the way his site does it: three files and nothing else. The boot sound plays once
// when the machine starts booting the OS (0.7), a click plays on every pointer down on the
// desktop (0.25), and the ambient hum loops on the desktop (0.35) through WebAudio so the
// loop is seamless. The files are his, licensed 2026-10-11 (web/sound/).
const FILES = { boot: 'sound/computer-boot.mp3', click: 'sound/computer-click.wav', ambient: 'sound/computer-ambient.mp3' };
const VOL = { boot: 0.7, click: 0.25, ambient: 0.35 };
const BOOT_FALLBACK_MS = 5000;   // if the boot sound never reports "ended", carry on after this

// Settings switches (persisted): boot sound, mouse click, ambient hum.
const FLAGS = { boot: true, click: true, hum: true };
for (const k of Object.keys(FLAGS)) { try { FLAGS[k] = localStorage.getItem(`retro-snd-${k}`) !== 'off'; } catch {} }
export function flag(k) { return FLAGS[k]; }
export function setFlag(k, on) {
  FLAGS[k] = on;
  try { localStorage.setItem(`retro-snd-${k}`, on ? 'on' : 'off'); } catch {}
  if (k === 'hum') ambient();
}
export function isOn() { return FLAGS.boot || FLAGS.click || FLAGS.hum; }
export function setOn(on) { for (const k of Object.keys(FLAGS)) setFlag(k, on); }

const els = {};
function el(name) {
  if (typeof Audio === 'undefined') return null;
  let a = els[name];
  if (!a) {
    a = new Audio(FILES[name]);
    a.preload = 'auto';
    a.volume = VOL[name];
    if (name === 'ambient') a.loop = true;
    els[name] = a;
  }
  return a;
}

// Warm the boot sound so it starts on time.
export function preload() { const a = el('boot'); if (a) try { a.load(); } catch {} }

// ---- boot sound: once per boot, then the ambient hum takes over ----
let bootDone = true, bootPlayedThisBoot = false, bootTimer = null, bootEndedBound = false;
export function resetBoot() { bootPlayedThisBoot = false; }
function playBoot() {
  if (!FLAGS.boot) { bootDone = true; ambient(); return; }
  const a = el('boot');
  if (!a) { bootDone = true; ambient(); return; }
  bootDone = false;
  const done = () => { if (bootDone) return; bootDone = true; if (bootTimer !== null) { clearTimeout(bootTimer); bootTimer = null; } ambient(); };
  if (!bootEndedBound) { a.addEventListener('ended', done); bootEndedBound = true; }
  if (bootTimer !== null) clearTimeout(bootTimer);
  bootTimer = setTimeout(done, BOOT_FALLBACK_MS);
  try {
    a.currentTime = 0; a.volume = VOL.boot;
    const p = a.play();
    // a page opened with no gesture yet may not play sound: hold the boot sound for the first gesture while the
    // loading screen is up (unlock()), else carry on as if it had played
    if (p && typeof p.catch === 'function') p.catch((e) => { if (e && e.name === 'NotAllowedError' && splashing) { bootPending = true; bootDone = true; } else done(); });
  } catch { done(); }
}
export function boot() { if (bootPlayedThisBoot) return; bootPlayedThisBoot = true; playBoot(); }

// ---- the loading screen and the open: the boot sound over the splash, then a crossfade into the hum ----
let splashing = false, bootPending = false, bootFade = null, humFadeMs = 0;
/** The loading screen starts: the boot sound plays, the hum waits for the desktop. */
export function startSplash() {
  splashing = true; bootPending = false; allowAmbient(false); resetBoot(); boot();
  const c = context(); if (c && state === 'idle') loadHum(c);   // decoded during the splash, so the open starts it at once
}
/** The desktop opens: the boot sound fades out over ms while the hum fades in over the same time. */
export function openDesktop(ms = 1600) {
  splashing = false; bootPending = false;
  fadeOutBoot(ms);
  humFadeMs = ms;
  allowAmbient(true);
}
function fadeOutBoot(ms) {
  const a = els.boot;
  if (!a || a.paused) return;
  if (bootFade) clearInterval(bootFade);
  const from = a.volume, t0 = performance.now();
  bootFade = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    a.volume = Math.max(0, from * (1 - k));
    if (k >= 1) { clearInterval(bootFade); bootFade = null; a.pause(); a.volume = VOL.boot; bootDone = true; }
  }, 40);
}
/** For tools/check.cjs: is the boot sound playing, is the hum running and at what gain. */
export function debug() {
  const a = els.boot;
  return { boot: !!a && !a.paused, hum: !!source, humGain: gain ? Math.round(gain.gain.value * 1000) / 1000 : 0, pending: bootPending };
}

// ---- click ----
export function click() {
  if (!FLAGS.click) return;
  const a = el('click');
  if (a) try { a.currentTime = 0; a.play(); } catch {}
}

// ---- ambient hum: decoded once, looped between the first and last non-silent samples ----
let actx = null, buffer = null, source = null, gain = null, state = 'idle';
function context() {
  if (actx) return actx;
  const AC = typeof window !== 'undefined' ? (window.AudioContext ?? window.webkitAudioContext) : undefined;
  if (!AC) return null;
  try { actx = new AC(); } catch { return null; }
  return actx;
}
function loopPoints(buf) {
  const d = buf.getChannelData(0), lead = Math.min(Math.floor(buf.sampleRate * 0.12), d.length >> 2), eps = 8e-4;
  let s = 0; while (s < lead && Math.abs(d[s]) < eps) s++;
  let e = d.length - 1; while (e > s && Math.abs(d[e]) < eps) e--;
  return { start: s / buf.sampleRate, end: (e + 1) / buf.sampleRate };
}
function startLoop() {
  const c = actx;
  if (!c || !buffer || source) return;
  const { start, end } = loopPoints(buffer);
  const src = c.createBufferSource();
  src.buffer = buffer; src.loop = true; src.loopStart = start; src.loopEnd = end;
  const g = c.createGain();
  // after the loading screen the hum fades in (openDesktop); any other start is at its level at once
  if (humFadeMs > 0) { g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(VOL.ambient, c.currentTime + humFadeMs / 1000); humFadeMs = 0; }
  else g.gain.value = VOL.ambient;
  src.connect(g).connect(c.destination);
  src.start(0, start);
  source = src; gain = g;
}
function stopLoop() {
  if (source) { try { source.stop(); } catch {} source.disconnect(); source = null; }
  if (gain) { gain.disconnect(); gain = null; }
}
// Fetch and decode the hum once; it starts as soon as it is ready if it is wanted by then.
function loadHum(c) {
  if (state !== 'idle') return;
  state = 'loading';
  fetch(FILES.ambient).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { buffer = b; state = 'ready'; if (FLAGS.hum && ambientAllowed) startLoop(); }).catch(() => { state = 'failed'; });
}
// Start or stop the hum to match the switch (his Et). Call after a user gesture.
export function ambient() {
  const want = FLAGS.hum && ambientAllowed;
  if (state !== 'failed') {
    const c = context();
    if (c) {
      if (!want) { stopLoop(); return; }
      if (c.state === 'suspended') c.resume();
      if (state === 'ready') { startLoop(); return; }
      loadHum(c);
      return;
    }
    state = 'failed';
  }
  const a = el('ambient');
  if (!a) return;
  if (want) { if (a.paused) try { a.play(); } catch {} } else if (!a.paused) a.pause();
}
// His hum starts when the boot sound ends and only the switch stops it; the gate is here
// for callers that want to hold it (nothing does by default).
let ambientAllowed = true;
export function allowAmbient(on) { ambientAllowed = on; ambient(); }
export function stopHum() { allowAmbient(false); }
export function startHum() { allowAmbient(true); }

// Resume a suspended context on the first gesture.
export function unlock() {
  const c = actx; if (c && c.state === 'suspended') c.resume();
  // the boot sound a no-gesture page could not play starts on the first gesture, while the loading screen is up
  if (bootPending && splashing) { bootPending = false; playBoot(); }
}

// His machine has no other sounds: no beeps, no disk chatter, no power-off whine.
export function beep() {}
export function seek() {}
export function powerOff() {}
