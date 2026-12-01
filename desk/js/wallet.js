// EVM / ETH Wallet sign-in for NOCT/OS (Base / Ethereum)
export const API = (() => { try { return window.__modLeaderboard || null; } catch { return null; } })();
export const enabled = () => !!API;

export const BOARDS = [['rocks', 'Rocks', 'SCORE'], ['lander', 'Lander', 'SCORE'], ['pong', 'Paddle Ball', 'BEST RALLY']];

const KEY = 'noct-eth-session';
let session = readSession();
const subs = new Set();
export const onChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach((f) => { try { f(); } catch {} });

function readSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s && s.wallet && s.expires > Date.now() ? s : null;
  } catch { return null; }
}
function saveSession(s) {
  session = s;
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch {}
  emit();
}
export const current = () => (session && session.expires > Date.now() ? session : null);
export const short = (w) => (w ? w.slice(0, 6) + '…' + w.slice(-4) : '');

export function wallets() {
  const wins = [window];
  try { if (window.parent && window.parent !== window && window.parent.location.origin === location.origin) wins.push(window.parent); } catch {}
  const out = [], seen = new Set();
  for (const w of wins) {
    const eth = w.ethereum;
    if (eth && typeof eth.request === 'function' && !seen.has(eth)) {
      seen.add(eth);
      const name = eth.isCoinbaseWallet ? 'Coinbase Wallet' : eth.isMetaMask ? 'MetaMask' : eth.isRabby ? 'Rabby' : 'ETH Wallet';
      out.push({ id: 'ethereum', name, provider: eth });
    }
  }
  return out;
}

export function openInApp(id) {
  const u = encodeURIComponent(location.href);
  const href = id === 'metamask' ? `https://metamask.app.link/dapp/${location.host}${location.pathname}` : `https://go.cb-w.com/dapp?cb_url=${u}`;
  window.open(href, '_blank', 'noopener');
}
export const getWallet = () => window.open('https://www.coinbase.com/wallet/downloads', '_blank', 'noopener');

async function call(path, opts = {}) {
  const headers = {};
  if (opts.body) headers['content-type'] = 'application/json';
  const s = current();
  if (opts.auth && s) headers.authorization = 'Bearer ' + s.token;
  const r = await fetch(API + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin', cache: 'no-store' });
  let data = null;
  try { data = await r.json(); } catch { data = null; }
  if (r.status === 401 && opts.auth && s) saveSession(null);
  if (!r.ok) throw new Error((data && data.message) || `The server said ${r.status}.`);
  return data;
}

export async function connect(id) {
  const list = wallets();
  const w = list.find((x) => x.id === id) || list[0];
  if (!w) throw new Error('No ETH wallet found in this browser.');
  const eth = w.provider;
  const accounts = await eth.request({ method: 'eth_requestAccounts' });
  const wallet = accounts && accounts[0];
  if (!wallet) throw new Error('The wallet did not share its ETH address.');
  if (API) {
    try {
      const ch = await call('/challenge', { body: { wallet } });
      const signature = await eth.request({ method: 'personal_sign', params: [ch.message, wallet] });
      const data = await call('/verify', { body: { wallet, signature, message: ch.message } });
      saveSession({ wallet, token: data.token, expires: Date.now() + 86400e3 });
      return current();
    } catch {
      // Fallback to local read-only session if backend challenge API is offline
    }
  }
  saveSession({ wallet, token: 'local', expires: Date.now() + 86400e3 });
  return current();
}

export function disconnect() { saveSession(null); }

export function reason(e) {
  const m = (e && e.message) || String(e || '');
  if (/reject|denied|cancel/i.test(m)) return 'You cancelled the wallet request.';
  return m || 'Could not connect ETH wallet.';
}

export async function postScore(game, score) {
  if (!API || !current()) return null;
  try { return await call('/score', { method: 'POST', auth: true, body: { game, score } }); } catch { return null; }
}
export async function getBoard(game) {
  if (!API) return [];
  try { return await call('/board?game=' + encodeURIComponent(game)); } catch { return []; }
}

// Compatibility hooks for games.js and leaderboard.js
export function line() {
  const s = current();
  return s ? { text: `LINKED ${short(s.wallet)}`, tone: 'cyan' } : null;
}
export function startRun() {}
export function submit(game, score) { void postScore(game, score); }
export function top(game) { return getBoard(game); }
export function status() { return { state: 'idle', rows: [] }; }
