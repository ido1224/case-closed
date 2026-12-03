// ===== CASE CLOSED — table UI, deck builder, online play =====
const $app = document.getElementById('app');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
const PHASE = { setup: 'Setup', start: 'Start Phase', main: 'Main Phase', play: 'Play Phase', end: 'End Phase' };
const TYPE = { normal: 'Normal', rule: 'Rule', split: 'Split Action', action: 'Action' };
const defBrief = () => ({ atty: 'elaine', deck: 'balanced', custom: Object.assign({}, PRESETS.balanced.c) });

const S = {
  screen: 'menu', mode: null,
  name: lsGet('cc.name', '') || 'Counsel',
  name2: lsGet('cc.name2', '') || 'Opposing Counsel',
  brief: lsGet('cc.brief', null) || defBrief(),
  brief2: lsGet('cc.brief2', null) || { atty: 'marcus', deck: 'lockdown', custom: Object.assign({}, PRESETS.lockdown.c) },
  effSide: lsGet('cc.effSide', true) !== false,
  editing: 'brief', sel: [], sheet: null, pk: [], pkSeq: -1, peek: false, shownPi: -1, confirmLose: false,
  remote: null, netMsg: '', sentKey: '', roomState: 'loading', tables: [], guestHere: true, toast: '', back: 'menu',
};
const NET = { peer: null, conn: null, role: null, code: null, tok: null, guestTok: null, guestCfg: null, lastResp: 0, pubT: null };

function deckCounts(b) { return b.deck === 'custom' ? b.custom : (PRESETS[b.deck] ? PRESETS[b.deck].c : PRESETS.balanced.c); }
function briefCheck(b) { return deckCheck(b.atty, deckCounts(b)); }
function deckName(b) { return b.deck === 'custom' ? (b.customName || 'Custom deck') : PRESETS[b.deck].n; }
// Saved custom decks live in this browser: [{ n: name, c: counts }]
const savedDecks = () => { const a = lsGet('cc.decks', []); return Array.isArray(a) ? a.filter(x => x && typeof x.n === 'string' && x.c && typeof x.c === 'object') : []; };
const ccount = c => Object.values(c).reduce((a, n) => a + (n | 0), 0);
function saveDeck(b) {
  const name = String(b.customName || '').trim().slice(0, 30);
  if (!name) { toast('Give your deck a name first.'); return; }
  const list = savedDecks(), ix = list.findIndex(x => x.n.toLowerCase() === name.toLowerCase());
  const entry = { n: name, c: Object.assign({}, b.custom) };
  if (ix >= 0) list[ix] = entry; else list.push(entry);
  lsSet('cc.decks', list); b.customName = name;
  toast(ix >= 0 ? `Updated “${name}”.` : `Saved “${name}” in this browser.`);
}
// Short deck codes: "[Deck name] CC1-xxxxxxxxxxxxxxxxxx". 2 bits per card (0-3 copies) in NONNORMAL order.
// NONNORMAL order must stay append-only, or old codes would decode to the wrong cards.
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function deckText(name, counts) {
  const bytes = new Uint8Array(Math.ceil(NONNORMAL.length / 4));
  NONNORMAL.forEach((k, i) => { bytes[i >> 2] |= (Math.min(3, counts[k] | 0)) << ((i & 3) * 2); });
  return `[${String(name || 'Custom deck').replace(/[[\]]/g, '').trim()}] CC1-${b64u(bytes)}`;
}
function deckDecode(text) {
  text = String(text || '');
  const m = text.match(/CC1-([A-Za-z0-9_-]{4,})/);
  if (m) {
    try {
      const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      const c = {};
      NONNORMAL.forEach((k, i) => { const v = i >> 2 < bin.length ? (bin.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3 : 0; if (v) c[k] = v; });
      if (!Object.keys(c).length) return null;
      const pre = text.slice(0, m.index), br = pre.match(/\[([^[\]]*)\]\s*$/);
      const name = (br ? br[1] : pre.split('\n').pop().replace(/[\s·:\-–]+$/, '')).trim().slice(0, 30);
      return { n: name || 'Shared deck', c };
    } catch (e) { return null; }
  }
  return deckDecodeLink(text);
}
function deckDecodeLink(text) { // older #deck- links
  try {
    let code = String(text || '').trim();
    const m = code.match(/deck-([A-Za-z0-9_-]+)/); if (m) code = m[1];
    if (!/^[A-Za-z0-9_-]{4,}$/.test(code)) return null;
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const body = new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
    const bar = body.indexOf('|'); if (bar < 0) return null;
    const c = {};
    for (const part of body.slice(bar + 1).split(',')) {
      const [k, n] = part.split(':');
      if (NONNORMAL.includes(k)) { const v = Math.max(0, Math.min(3, n | 0)); if (v) c[k] = v; }
    }
    if (!Object.keys(c).length) return null;
    return { n: body.slice(0, bar).trim().slice(0, 30) || 'Shared deck', c };
  } catch (e) { return null; }
}
function shareDeck(b) {
  const name = String(b.customName || '').trim() || 'Custom deck';
  const text = deckText(name, b.custom);
  const show = () => { S.shareText = text; render(); };
  try { navigator.clipboard.writeText(text).then(() => { toast('Deck code copied. Paste it anywhere.'); show(); }, show); } catch (e) { show(); }
}
function importDeck(x) {
  const list = savedDecks(), same = c => JSON.stringify(Object.entries(c).sort()) === JSON.stringify(Object.entries(x.c).sort());
  let name = x.n;
  const dup = list.find(d => d.n.toLowerCase() === name.toLowerCase());
  if (dup && same(dup.c)) { toast(`You already have “${name}”.`); return dup.n; }
  for (let i = 2; list.some(d => d.n.toLowerCase() === name.toLowerCase()); i++) name = `${x.n.slice(0, 25)} (${i})`;
  list.push({ n: name, c: Object.assign({}, x.c) }); lsSet('cc.decks', list);
  toast(`Added “${name}” to your decks.`);
  return name;
}
function toast(t) { S.toast = t; render(); clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = ''; render(); }, 2600); }
const randCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

// ---------- card rendering ----------
const isRed = s => s === 'H' || s === 'D';
function cardHTML(id, k, o = {}) {
  const d = D[k];
  const cls = ['card'];
  if (o.big) cls.push('big');
  if (o.sel) cls.push('sel'); if (o.dim) cls.push('dim'); if (o.fit) cls.push('fit'); if (o.can) cls.push('can');
  const attrs = o.act ? ` data-a="${o.act}" data-id="${esc(id)}"` : '';
  const tag = o.act ? 'button' : 'div';
  if (!d) return `<${tag} class="card unk"${attrs}>?</${tag}>`;
  cls.push('t-' + d.t);
  if (d.t === 'normal') {
    const [v, s] = d.f; if (isRed(s)) cls.push('red');
    return `<${tag} class="${cls.join(' ')}"${attrs} aria-label="${v} of ${SNAME[s]}"><span class="pip tl">${v}<i>${SYM[s]}</i></span><span class="mid">${SYM[s]}</span><span class="pip br">${v}<i>${SYM[s]}</i></span></${tag}>`;
  }
  let band = TYPE[d.t], sub = '';
  if (d.t === 'rule') { band = 'Rule'; sub = d.d ? 'D' + d.d : 'Permanent'; }
  if (d.t === 'action') sub = d.ling ? 'Lingering' : 'Instant';
  if (d.t === 'split') band = 'Split';
  const face = d.t === 'split' ? `<span class="face ${isRed(d.f[1]) ? 'red' : ''}">${d.f[0]}${SYM[d.f[1]]}</span>` : '';
  const chip = d.t === 'rule' && chipFor(k) ? ` · ${esc(chipFor(k))}` : '';
  return `<${tag} class="${cls.join(' ')}"${attrs} aria-label="${esc(d.n)}"><span class="band"><span>${band}</span></span><span class="nm">${esc(d.n)}</span>${face}<span class="sub">${esc(sub)}${o.big ? chip : ''}</span></${tag}>`;
}
function tileHTML(r, isAct, pi) {
  const id = r[0], k = r[1], d = D[k]; if (!d) return '';
  if (isAct) return `<button class="tile t-${d.t}" data-a="tile" data-id="${esc(id)}" data-k="${esc(k)}" data-p="${pi}"><b>${esc(d.n)}</b><span class="meta"><span>${r[2] ? 'Lingering' : 'Instant'}</span></span></button>`;
  const dur = r[2] < 0 ? '∞' : r[2];
  return `<button class="tile t-rule${r[3] ? ' prot' : ''}" data-a="tile" data-id="${esc(id)}" data-k="${esc(k)}" data-d="${esc(dur)}" data-pr="${r[3] ? 1 : 0}" data-p="${pi}"><b>${esc(d.n)}</b><span class="meta"><span>${esc(chipFor(k) || '')}</span><span class="dur${r[2] === 1 ? ' hot' : ''}">${dur}</span></span></button>`;
}
function cardText(k) {
  const d = D[k]; if (!d) return '';
  if (d.t === 'normal') return `A Normal card: value ${d.f[0]}, ${SNAME[d.f[1]]}. Use it as your legal play when it fits every active Rule.`;
  return d.tx;
}
function tagsHTML(k) {
  const d = D[k]; if (!d) return '';
  const t = [TYPE[d.t]];
  if (d.t === 'rule') t.push(d.d ? 'Duration ' + d.d : 'Permanent');
  if (d.t === 'action') t.push(d.ling ? 'Lingering' : 'Instant');
  if (d.t === 'split') t.push('Face ' + d.f[0] + SYM[d.f[1]], 'Instant');
  return `<div class="tags">${t.concat(d.tags).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>`;
}

// ---------- engine glue ----------
let rafPending = false;
function render() {
  if (rafPending) return; rafPending = true;
  requestAnimationFrame(() => { rafPending = false; try { draw(); } catch (e) { console.error(e); } });
}
HOOK.change = () => { render(); schedulePublish(); };
function viewerPi() { if (S.mode === 'hot' && G) return G.pending ? G.pending.pi : G.cur; return 0; }
function currentView() {
  if (S.mode === 'guest') return S.remote;
  if (!G) return null;
  return viewFor(viewerPi());
}
function respond(resp) {
  const v = currentView(); if (!v || !v.req) return;
  S.sel = []; S.sheet = null; S.peek = false; S.confirmLose = false;
  if (S.mode === 'guest') {
    if (S.sentKey === v.gid + ':' + v.req.seq) return;
    S.sentKey = v.gid + ':' + v.req.seq;
    if (!guestSend({ type: 'resp', resp: Object.assign({ seq: v.req.seq, gid: v.gid }, resp) })) S.sentKey = '';
    render(); return;
  }
  const pd = G && G.pending;
  if (!pd || pd.req.seq !== v.req.seq) return;
  G.pending = null; pd.res(resp);
}
function startLocal(mode) {
  const b1 = S.brief, c1 = briefCheck(b1);
  if (c1.errs.length) { toast('Your brief has problems: ' + c1.errs[0]); return; }
  let p2;
  if (mode === 'ai') {
    const atts = Object.keys(ATT).filter(a => a !== b1.atty);
    const at = atts[Math.floor(Math.random() * atts.length)];
    const pre = at === 'calvin' ? 'veteran' : ['balanced', 'lockdown', 'speed'][Math.floor(Math.random() * 3)];
    p2 = { nm: ATT[at].n.split(' ')[0] + ' (CPU)', atty: at, counts: PRESETS[pre].c, ctrl: 'ai' };
  } else {
    const c2 = briefCheck(S.brief2);
    if (c2.errs.length) { toast('Player 2’s brief has problems: ' + c2.errs[0]); return; }
    p2 = { nm: S.name2, atty: S.brief2.atty, counts: deckCounts(S.brief2), ctrl: 'local' };
  }
  S.lastLocal = mode;
  newGame({ players: [{ nm: S.name, atty: b1.atty, counts: deckCounts(b1), ctrl: 'local' }, p2] });
  S.mode = mode; S.screen = 'game'; S.sel = []; S.sheet = null; S.shownPi = -1;
  runGame(); render();
}
function leaveGame() {
  if (G && !G.over) abortGame(-1, 'The game was abandoned.');
  netDestroy();
  NET.role = null; NET.guestTok = null; S.remote = null; S.mode = null; S.screen = 'menu'; S.sheet = null;
  render();
}

// ---------- online (MQTT relay over secure WebSockets: works on any network, no accounts) ----------
const TOPIC = 'case-closed-ido1224/v2/';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const HB_MS = 8000, GONE_MS = 30000;
function initRoom() {
  S.roomState = typeof mqtt !== 'undefined' ? 'ok' : 'none';
  const m = (location.hash || '').match(/^#join-([A-Za-z0-9]{4,6})$/);
  if (m) S.invite = m[1].toUpperCase();
  readDeckHash();
  render();
}
function readDeckHash() {
  const dk = (location.hash || '').match(/^#(deck-[A-Za-z0-9_-]+)$/);
  if (!dk) return;
  S.incoming = deckDecode(dk[1]);
  try { history.replaceState(null, '', location.pathname); } catch (e) { }
  if (!S.incoming) toast('That deck link is broken or incomplete.');
  else if (S.screen !== 'game') S.screen = 'menu';
  render();
}
window.addEventListener('hashchange', readDeckHash);
function inviteLink(code) { return location.origin + location.pathname + '#join-' + code; }
const enc = o => JSON.stringify(o);
function dec(p) { try { const s = typeof p === 'string' ? p : new TextDecoder().decode(p); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function netDestroy() {
  clearInterval(NET.hb); NET.hb = null; clearTimeout(NET.findT); clearTimeout(NET.brokerT);
  const c = NET.client;
  if (c) {
    if (NET.role === 'host' && c.connected && NET.code) {
      c.publish(TOPIC + NET.code + '/h', '', { qos: 1, retain: true });
      c.publish(TOPIC + NET.code + '/s', '', { qos: 1, retain: true });
    }
    setTimeout(() => { try { c.end(true); } catch (e) { } }, 300);
  }
  NET.client = null; NET.peerSeen = 0;
}
// Connect to the first broker that answers. Both players try them in the same order.
function brokerConnect(opts, onUp, bi = 0) {
  const url = BROKERS[bi % BROKERS.length];
  const c = mqtt.connect(url, Object.assign({ clientId: 'cc_' + Math.random().toString(16).slice(2, 12), clean: true, connectTimeout: 7000, reconnectPeriod: 2500, keepalive: 20 }, opts));
  NET.client = c; NET.broker = bi;
  let up = false;
  NET.brokerT = setTimeout(() => {
    if (up || NET.client !== c) return;
    try { c.end(true); } catch (e) { }
    if (bi + 1 < BROKERS.length * 2) brokerConnect(opts, onUp, bi + 1);
    else { S.netMsg = 'Could not reach the game server. Check your internet connection and try again.'; render(); }
  }, 8000);
  c.on('connect', () => { if (NET.client !== c) return; const first = !up; up = true; clearTimeout(NET.brokerT); onUp(c, first); });
  c.on('offline', () => { if (NET.client === c && up) { S.netMsg = 'Connection lost. Reconnecting…'; render(); } });
  c.on('error', e => console.warn('mqtt', e && e.message));
  return c;
}
function openTable() {
  const c0 = briefCheck(S.brief); if (c0.errs.length) { toast('Fix your brief first: ' + c0.errs[0]); return; }
  if (S.roomState !== 'ok') { toast('Online play could not load. Check your internet connection and reload.'); return; }
  netDestroy();
  NET.code = randCode(); NET.role = 'host'; NET.guestTok = null; NET.lastResp = 0; NET.peerSeen = 0;
  S.mode = 'host'; S.screen = 'hostwait'; S.netMsg = 'Opening the table…'; S.guestHere = false;
  const T = TOPIC + NET.code;
  brokerConnect({ will: { topic: T + '/h', payload: enc({ up: 0 }), qos: 1, retain: true } }, (c, first) => {
    c.subscribe(T + '/g', { qos: 1 });
    c.publish(T + '/h', enc({ up: 1, nm: S.name, b: NET.broker }), { qos: 1, retain: true });
    S.netMsg = ''; if (G) schedulePublish(true); render();
    if (first) {
      c.on('message', (topic, p) => { if (topic === T + '/g') onHostData(dec(p)); });
      clearInterval(NET.hb);
      NET.hb = setInterval(() => {
        if (NET.client !== c) return;
        c.publish(T + '/hb', enc({ t: Date.now() }), { qos: 0 });
        const here = Date.now() - NET.peerSeen < GONE_MS;
        if (NET.guestTok && here !== S.guestHere) { S.guestHere = here; render(); }
      }, HB_MS);
    }
  });
  render();
}
function sanitizeGuest(pr) {
  const at = ATT[pr.at] ? pr.at : 'elaine';
  const counts = {};
  if (pr.counts && typeof pr.counts === 'object') for (const k of NONNORMAL) { const n = Math.max(0, Math.min(3, pr.counts[k] | 0)); if (n) counts[k] = n; }
  const ok = !deckCheck(at, counts).errs.length;
  return { nm: String(pr.nm || 'Opposing Counsel').slice(0, 24), at, counts: ok ? counts : PRESETS[at === 'calvin' ? 'veteran' : 'balanced'].c };
}
function startOnline() {
  const g = NET.guestCfg;
  newGame({ players: [{ nm: S.name, atty: S.brief.atty, counts: deckCounts(S.brief), ctrl: 'local' }, { nm: g.nm, atty: g.at, counts: g.counts, ctrl: 'remote' }] });
  G.gid = Math.floor(Math.random() * 1e9);
  NET.lastResp = 0;
  S.screen = 'game'; S.sel = []; S.sheet = null;
  runGame(); render(); schedulePublish(true);
}
function onHostData(d) {
  if (!d || typeof d !== 'object' || typeof d.tok !== 'string') return;
  if (d.type === 'hello') {
    if (!NET.guestTok) {
      if (S.screen !== 'hostwait') return;
      NET.guestTok = d.tok; NET.peerSeen = Date.now(); S.guestHere = true; NET.guestCfg = sanitizeGuest(d); startOnline();
    } else if (d.tok === NET.guestTok) { NET.peerSeen = Date.now(); S.guestHere = true; schedulePublish(true); render(); }
    return;
  }
  if (d.tok !== NET.guestTok || !G) return;
  NET.peerSeen = Date.now();
  if (!S.guestHere) { S.guestHere = true; render(); }
  if (d.type === 'concede' && d.gid === G.gid && !G.over) { abortGame(0, `${G.players[1].nm} concedes. Case closed: ${G.players[0].nm} wins.`); return; }
  if (d.type === 'resp') {
    const r = d.resp;
    if (!r || typeof r !== 'object' || r.gid !== G.gid || typeof r.seq !== 'number' || r.seq <= NET.lastResp) return;
    const pd = G.pending;
    if (pd && pd.pi === 1 && pd.req.seq === r.seq) {
      NET.lastResp = r.seq;
      const x = {}; for (const k of ['a', 'id', 'ids', 'v', 'ok']) if (k in r) x[k] = r[k];
      G.pending = null; pd.res(x);
    }
  }
}
function schedulePublish(now) {
  if (S.mode !== 'host' || !G || (NET.pubT && !now)) return;
  clearTimeout(NET.pubT);
  NET.pubT = setTimeout(() => {
    NET.pubT = null;
    const c = NET.client;
    if (!G || !c || !c.connected || !NET.guestTok) return;
    const st = viewFor(1, 40); st.gid = G.gid; st.for = NET.guestTok;
    c.publish(TOPIC + NET.code + '/s', enc({ st }), { qos: 1, retain: true });
  }, now ? 0 : 60);
}
function joinTable(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length < 4) { toast('Table codes have 4 characters.'); return; }
  const c0 = briefCheck(S.brief); if (c0.errs.length) { toast('Fix your brief first: ' + c0.errs[0]); return; }
  if (S.roomState !== 'ok') { toast('Online play could not load. Check your internet connection and reload.'); return; }
  netDestroy();
  const toks = lsGet('cc.toks', {}); if (!toks[code]) { toks[code] = Math.random().toString(36).slice(2, 12); lsSet('cc.toks', toks); }
  NET.role = 'guest'; NET.code = code; NET.tok = toks[code]; NET.peerSeen = 0; NET.hostUp = null;
  S.mode = 'guest'; S.screen = 'game'; S.remote = null; S.sentKey = ''; S.netMsg = 'Connecting to the game server…'; S.invite = null;
  try { history.replaceState(null, '', location.pathname); } catch (e) { }
  const T = TOPIC + code;
  brokerConnect({}, (c, first) => {
    c.subscribe([T + '/h', T + '/s', T + '/hb'], { qos: 1 });
    if (!S.remote) S.netMsg = `Looking for table ${code}…`;
    sendHello();
    clearTimeout(NET.findT);
    NET.findT = setTimeout(() => { if (NET.client === c && !NET.hostUp && !S.remote) { S.netMsg = `No open table with the code ${code}. Check the code, or ask your friend to open a new table and send the new link.`; render(); } }, 6000);
    render();
    if (first) {
      c.on('message', (topic, p) => {
        const d = dec(p);
        if (topic === T + '/h') {
          NET.hostUp = d && d.up === 1;
          if (NET.hostUp) { NET.peerSeen = Date.now(); if (!S.remote) S.netMsg = `Found ${String(d.nm || 'the host').slice(0, 24)}’s table. Waiting for the game to start…`; else S.netMsg = ''; sendHello(); }
          else if (d) S.netMsg = 'The host has left the table.';
          else if (!S.remote) S.netMsg = `No open table with the code ${code}.`;
        } else if (topic === T + '/hb') { NET.peerSeen = Date.now(); if (S.netMsg && S.remote && NET.hostUp !== false) S.netMsg = ''; }
        else if (topic === T + '/s') {
          if (!d || !d.st || typeof d.st !== 'object') return;
          if (d.st.for !== NET.tok) { if (!S.remote) S.netMsg = 'This table already has two players.'; }
          else { if (!S.remote || S.remote.gid !== d.st.gid) S.sentKey = ''; S.remote = d.st; S.netMsg = ''; NET.peerSeen = Date.now(); }
        }
        render();
      });
      clearInterval(NET.hb);
      NET.hb = setInterval(() => {
        if (NET.client !== c) return;
        c.publish(T + '/g', enc({ type: 'hb', tok: NET.tok }), { qos: 0 });
        if (S.remote && NET.peerSeen && Date.now() - NET.peerSeen > GONE_MS && !S.remote.over) { S.netMsg = 'The host seems to be offline. Waiting for them to come back…'; render(); }
      }, HB_MS);
    }
  });
  render();
}
function sendHello() {
  const c = NET.client; if (!c || !c.connected) return;
  c.publish(TOPIC + NET.code + '/g', enc({ type: 'hello', tok: NET.tok, nm: S.name, at: S.brief.atty, counts: deckCounts(S.brief) }), { qos: 1 });
}
function guestSend(msg) {
  const c = NET.client;
  if (c && c.connected) { c.publish(TOPIC + NET.code + '/g', enc(Object.assign({ tok: NET.tok }, msg)), { qos: 1 }); return true; }
  toast('Not connected right now. Wait a moment and try again.'); return false;
}
function concede() {
  const v = currentView(); if (!v || v.over) { leaveGame(); return; }
  if (S.mode === 'guest') { guestSend({ type: 'concede', gid: v.gid }); S.sheet = null; toast('You conceded.'); return; }
  const me = viewerPi();
  abortGame(1 - me, `${G.players[me].nm} concedes. Case closed: ${G.players[1 - me].nm} wins.`);
  S.sheet = null;
}
function copyInvite() {
  const link = inviteLink(NET.code);
  try { navigator.clipboard.writeText(link).then(() => toast('Invite link copied.'), () => toast(link)); } catch (e) { toast(link); }
}

// ---------- drawing ----------
function draw() {
  let h = '';
  switch (S.screen) {
    case 'menu': h = menuHTML(); break;
    case 'brief': h = briefHTML(); break;
    case 'hotsetup': h = hotHTML(); break;
    case 'rules': h = rulesHTML(); break;
    case 'hostwait': h = hostWaitHTML(); break;
    case 'game': h = gameHTML(); break;
  }
  if (S.toast) h += `<div class="toast" role="status">${esc(S.toast)}</div>`;
  const ae = document.activeElement, aid = ae && ae.id, ss = ae && ae.selectionStart;
  const hs = document.querySelector('.hand'), hsx = hs ? hs.scrollLeft : 0;
  $app.innerHTML = h;
  if (aid) { const el = document.getElementById(aid); if (el) { el.focus(); try { if (ss != null) el.setSelectionRange(ss, ss); } catch (e) { } } }
  const hs2 = document.querySelector('.hand'); if (hs2) hs2.scrollLeft = hsx;
}
function menuHTML() {
  const b = S.brief, c = briefCheck(b), A = ATT[b.atty];
  let online;
  if (S.roomState === 'loading') online = `<p class="muted">Loading…</p>`;
  else if (S.roomState === 'none') online = `<p class="note">Online play could not load. Check your internet connection and reload the page.</p>`;
  else online = `<div class="row"><button class="btn primary" data-a="host">Open a table</button><span class="muted">then send your friend the invite link</span></div>
      <div class="row"><input type="text" id="joincode" maxlength="6" placeholder="ABCD" value="${esc(S.invite || '')}" style="max-width:120px;text-transform:uppercase" aria-label="Table code"><button class="btn${S.invite ? ' primary' : ''}" data-a="joincode">Join table</button></div>
      <p class="note">No accounts needed. Whoever opens the table keeps this page open while you play.</p>`;
  const invite = S.invite ? `<section class="panel" style="border-color:var(--brass)"><span class="eyebrow">You are invited</span><h2>Table ${esc(S.invite)}</h2><p class="muted" style="margin:0">Set your name and brief below if you like, then join.</p><div class="row"><button class="btn primary" data-a="join" data-code="${esc(S.invite)}">Join table ${esc(S.invite)}</button></div></section>` : '';
  const inc = S.incoming ? `<section class="panel" style="border-color:var(--brass)"><span class="eyebrow">A deck was shared with you</span><h2>${esc(S.incoming.n)}</h2><p class="muted" style="margin:0">${32 + ccount(S.incoming.c)} cards · ${Object.keys(S.incoming.c).map(k => esc(D[k].n) + (S.incoming.c[k] > 1 ? ' ×' + S.incoming.c[k] : '')).join(', ')}</p><div class="row"><button class="btn primary" data-a="takedeck">Add to my decks</button><button class="btn" data-a="usedeck">Add and use it</button><button class="btn ghost" data-a="dropdeck">No thanks</button></div></section>` : '';
  return `<div class="menu">
  <div class="crest"><span class="eyebrow">The court is now in session</span><h1>CASE <em>Closed</em></h1><p>A two-player duel of counsel. Play Rules that bind both sides, then make a legal play every turn. Empty your deck first, or leave your rival with nothing legal to play.</p></div>
  ${invite}${inc}<section class="panel"><label class="eyebrow" for="name">Your name</label><input type="text" id="name" maxlength="20" value="${esc(S.name)}"></section>
  <section class="panel"><div class="brief-sum"><div><span class="eyebrow">Your brief</span><h2>${esc(A.n)}</h2><div class="muted">${esc(A.ep)} · ${esc(deckName(b))} · ${c.size} cards</div></div><button class="btn" data-a="editbrief" data-w="brief">Change brief</button></div>
   ${c.errs.length ? `<div class="errs">${esc(c.errs.join(' · '))}</div>` : ''}</section>
  <section class="panel"><h2>Play</h2><div class="modes">
    <button class="mode" data-a="ai"><b>Against the computer</b><span>A computer attorney with a random brief.</span></button>
    <button class="mode" data-a="hotsetup"><b>Pass and play</b><span>Two players, one device. Hands stay hidden between turns.</span></button>
    <button class="mode" data-a="rules"><b>How to play</b><span>The rulebook in two minutes.</span></button>
  </div></section>
  <section class="panel"><h2>Online</h2>${online}</section>
  </div>`;
}
function briefHTML() {
  const key = S.editing, b = S[key];
  const c = briefCheck(b);
  const attys = Object.keys(ATT).map(a => `<button class="atty${b.atty === a ? ' on' : ''}" data-a="setatty" data-v="${a}"><b>${esc(ATT[a].n)}</b><i>${esc(ATT[a].ep)}</i><span>${esc(ATT[a].tx)}</span></button>`).join('');
  const pres = Object.keys(PRESETS).map(p => {
    const bad = deckCheck(b.atty, PRESETS[p].c).errs.length;
    return `<button class="preset${b.deck === p ? ' on' : ''}" data-a="setdeck" data-v="${p}" ${bad ? 'disabled' : ''}><b>${esc(PRESETS[p].n)}</b><span>${esc(PRESETS[p].d)}</span></button>`;
  }).join('') + savedDecks().map((x, i) => {
    const bad = deckCheck(b.atty, x.c).errs.length, on = b.deck === 'custom' && b.customName === x.n;
    return `<button class="preset${on ? ' on' : ''}" data-a="loaddeck" data-i="${i}" ${bad ? 'disabled' : ''}><b>${esc(x.n)}</b><span>Your saved deck · ${32 + ccount(x.c)} cards</span></button>`;
  }).join('') + `<button class="preset${b.deck === 'custom' && !savedDecks().some(x => x.n === b.customName) ? ' on' : ''}" data-a="newcustom"><b>New custom deck</b><span>Pick every card yourself below.</span></button>`;
  let builder = '';
  if (b.deck === 'custom') {
    const color = { rule: 'var(--rule)', split: 'var(--split)', action: 'var(--act)' };
    const groups = ['rule', 'split', 'action'].map(t => {
      const rows = NONNORMAL.filter(k => D[k].t === t).map(k => {
        const n = b.custom[k] | 0, dis = b.atty === 'calvin' && t === 'rule';
        return `<div class="bld-row"><span class="stripe" style="background:${color[t]}"></span><div style="min-width:0"><div class="nm">${esc(D[k].n)}${t === 'split' ? ` <span class="muted">${D[k].f[0]}${SYM[D[k].f[1]]}</span>` : ''}${t === 'rule' ? ` <span class="muted">${D[k].d ? 'D' + D[k].d : 'Perm.'}</span>` : ''}</div><div class="tx">${esc(D[k].tx)}</div></div>
        <div class="stepper"><button data-a="cnt" data-k="${k}" data-d="-1" ${n <= 0 ? 'disabled' : ''} aria-label="Remove one">−</button><b>${n}</b><button data-a="cnt" data-k="${k}" data-d="1" ${n >= 3 || dis ? 'disabled' : ''} aria-label="Add one">+</button></div></div>`;
      }).join('');
      return `<h3 class="eyebrow" style="margin-top:8px">${t === 'rule' ? 'Rule cards' : t === 'split' ? 'Split Action cards' : 'Non-Split Action cards'}</h3>${rows}`;
    }).join('');
    const saved = savedDecks();
    builder = `<section class="panel"><div class="row"><input type="text" id="deckname" maxlength="30" placeholder="Name this deck" value="${esc(b.customName || '')}" style="flex:1;min-width:140px" aria-label="Deck name"><button class="btn primary" data-a="savedeck">Save deck</button><button class="btn" data-a="sharedeck">Share</button>${saved.some(x => x.n === b.customName) ? `<button class="btn ghost" data-a="deldeck">Delete</button>` : ''}</div>
      <p class="muted" style="margin:0">Saved decks stay in this browser and show up under <b>Choose your deck</b>. Saving with the same name updates it. <b>Share</b> copies a short code: paste it into the import box on any device.</p>${S.shareText ? `<input type="text" readonly id="sharetext" value="${esc(S.shareText)}" aria-label="Deck code" onfocus="this.select()">` : ''}</section>
      <section class="panel"><div class="row" style="justify-content:space-between"><h2>${esc(b.customName || 'Custom deck')}</h2><div class="row"><span class="muted">Copy from</span>${Object.keys(PRESETS).map(p => `<button class="btn sm" data-a="copypre" data-v="${p}">${esc(PRESETS[p].n)}</button>`).join('')}<button class="btn sm ghost" data-a="clearcustom">Clear</button></div></div>
      <p class="muted" style="margin:0">All 32 Normal cards (1–8 in every suit) are always included. Add 8 to 28 more, at most 3 of each.</p><div class="builder">${groups}</div></section>`;
  }
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="briefdone">‹ Back</button><span class="eyebrow">${key === 'brief2' ? 'Player 2’s brief' : 'Your brief'}</span></div>
   <section class="panel"><h2>Choose your Attorney</h2><div class="attys">${attys}</div></section>
   <section class="panel"><h2>Choose your deck</h2><div class="presets">${pres}</div>
     <div class="row"><input type="text" id="importdeck" placeholder="Paste a deck code" style="flex:1;min-width:160px" aria-label="Deck code"><button class="btn" data-a="importdeck">Import</button></div></section>
   ${builder}
   <div class="valid"><div><b>${c.size} cards</b> <span class="muted">· ${c.nn} non-Normal</span><div class="${c.errs.length ? 'errs' : 'oks'}">${c.errs.length ? esc(c.errs.join(' · ')) : 'Deck is legal.'}</div></div><button class="btn primary" data-a="briefdone">Done</button></div></div>`;
}
function hotHTML() {
  const card = (key, label, nameId, name) => { const b = S[key], c = briefCheck(b); return `<section class="panel"><span class="eyebrow">${label}</span><input type="text" id="${nameId}" maxlength="20" value="${esc(name)}" aria-label="${label} name"><div class="brief-sum"><div><b>${esc(ATT[b.atty].n)}</b> <span class="muted">· ${esc(deckName(b))} · ${c.size} cards</span>${c.errs.length ? `<div class="errs">${esc(c.errs[0])}</div>` : ''}</div><button class="btn sm" data-a="editbrief" data-w="${key}">Change brief</button></div></section>`; };
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="tomenu">‹ Back</button><span class="eyebrow">Pass and play</span></div>
  ${card('brief', 'Player 1', 'name', S.name)}${card('brief2', 'Player 2', 'name2', S.name2)}
  <p class="note">The first player is chosen at random. Between decisions the screen covers itself so you can hand the device over without showing your hand.</p>
  <div class="row"><button class="btn primary" data-a="hot">Start the case</button></div></div>`;
}
function hostWaitHTML() {
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="leave">‹ Close table</button><span class="eyebrow">Online table</span></div>
  <section class="panel" style="align-items:flex-start"><span class="eyebrow">Table code</span><h1 style="font-size:64px;letter-spacing:.12em">${esc(NET.code)}</h1>
  ${S.netMsg ? `<p class="muted">${esc(S.netMsg)}</p>` : `<p>Waiting for an opponent. Send your friend the invite link, or tell them the code to type under <b>Online</b>.</p>
  <div class="row"><button class="btn primary" data-a="copyinvite">Copy invite link</button></div><p class="muted" style="word-break:break-all;margin:0">${esc(inviteLink(NET.code))}</p>`}
  <p class="muted">You play as ${esc(ATT[S.brief.atty].n)} with ${esc(deckName(S.brief))}. Keep this page open and your screen on: the game runs on your device.</p></section></div>`;
}
function rulesHTML() {
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="tomenu">‹ Back</button><span class="eyebrow">How to play</span></div>
  <div class="rules-doc">
  <h3>Two ways to win</h3><ul><li><b>Deck-Out.</b> If your deck is empty at your End Phase, you win at once.</li><li><b>Restriction.</b> If a player has no legal play in their Play Phase, they lose at once.</li></ul>
  <h3>Your brief</h3><p>Pick one Attorney (a leader with a power that is always in play) and a deck: all 32 Normal cards (1–8 in ♠ ♥ ♣ ♦) plus 8–28 Rule and Action cards, max 3 copies each. Both players start with 6 cards.</p>
  <h3>Mulligan</h3><p>After seeing your opening hand you may shuffle up to 3 cards back into your deck, then draw the same number. The opening player decides first.</p>
  <h3>Each turn</h3><ul>
   <li><b>Start.</b> Every Rule’s duration ticks down by 1, on both sides. Rules that reach 0 expire. Your lingering Actions clear.</li>
   <li><b>Main.</b> Play any number of Rules (max 4 in your Rule Zone, no duplicates) and an Action if your Action Zone has room (1 slot, Calvin 2).</li>
   <li><b>Play.</b> Make one legal play: a Normal card, or a Split card’s face, that satisfies <i>every</i> active Rule from both zones. Burden of Proof and Disproportionate Representation make it two cards.</li>
   <li><b>End.</b> Deck empty? You win. Otherwise draw up to your hand floor of 6 (never discard down), then any Closing draw. Instant Actions clear.</li></ul>
  <h3>Card colours</h3><ul><li><b style="color:#5fb3ad">Rules</b> bind both players. Value Rules (≥5, ≤4, even, odd), Suit Rules (only ♥, no ♠) and Quantity Rules (two cards).</li><li><b style="color:#a58ad6">Split Actions</b> can be played as their effect in the Main Phase or as their printed face (like 3♣) for your legal play.</li><li><b style="color:#e0a04a">Actions</b> are pure effects.</li></ul>
  <h3>First turn</h3><p>The first player may play at most 2 Rules and no Actions on their very first turn.</p>
  <h3>Reading the table</h3><p>The green bench shows the top of the shared play pile and every active restriction as a chip. In your Main Phase, a gold underline marks the cards in your hand that fit right now; glowing cards can be played as a Rule or Action. Tap any card for its full text.</p>
  <h3>Tip</h3><p>Before you lay down a Rule, make sure you can still make a legal play afterwards. Rules cannot be taken back.</p>
  </div></div>`;
}

function gameHTML() {
  const v = currentView();
  if (!v) {
    return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="leave">‹ Leave</button><span class="eyebrow">Table ${esc(NET.code || '')}</span></div><section class="panel"><h2>Online table</h2><p>${esc(S.netMsg || 'Connecting…')}</p></section></div>`;
  }
  if (S.mode === 'hot' && !v.over && S.shownPi !== v.me) {
    const nm = v.p[v.me].nm;
    return `<div class="cover"><span class="eyebrow">Pass the device</span><h2>${esc(nm)}</h2><p class="muted">${v.cur === v.me ? 'It is your turn.' : 'You have a decision to make.'}</p><button class="btn primary" data-a="reveal">I am ${esc(nm)}, show my hand</button></div>`;
  }
  const meI = v.me, me = v.p[meI], op = v.p[1 - meI];
  const req = v.req && !(S.mode === 'guest' && S.sentKey === v.gid + ':' + v.req.seq) ? v.req : null;
  if (req && req.seq !== S.pkSeq) { S.pkSeq = req.seq; S.pk = []; S.peek = false; if (req.t !== 'play') S.sel = []; if (req.t !== 'main') S.confirmLose = false; }
  const seat = (p, pi, mine) => {
    const A = ATT[p.at] || { n: '?', ep: '' };
    return `<div class="seat${v.cur === pi && !v.over ? ' turn' : ''}"><div class="who"><b>${esc(p.nm)}</b><span>${esc(A.n)} · ${esc(A.ep)}</span></div>
      <button class="icon-btn" data-a="attyinfo" data-p="${pi}" aria-label="Attorney ability">⚖</button>
      <div class="stat" title="Cards in hand"><b>${p.hc}</b><i>Hand</i></div>
      <div class="stat${p.dc <= 5 ? ' low' : ''}" title="Cards left in deck"><b>${p.dc}</b><i>Deck</i></div>
      <button class="stat" data-a="disc" data-p="${pi}" title="Discard pile"><b>${p.dz}</b><i>Discard</i></button>
      ${mine ? `<button class="icon-btn" data-a="gamemenu" aria-label="Game menu">☰</button>` : ''}</div>`;
  };
  const zones = (p, pi) => `<div class="zones"><div class="zone rules">${p.r.length ? p.r.map(r => tileHTML(r, false, pi)).join('') : '<span class="empty">No Rules</span>'}</div><div class="zone acts">${p.a.length ? p.a.map(a => tileHTML(a, true, pi)).join('') : '<span class="empty">Action Zone</span>'}</div></div>`;
  const top = v.pile.length ? v.pile[v.pile.length - 1] : null;
  const chips = v.chips.length ? v.chips.map(c => `<span class="chip${c[1] ? ' off' : ''}">${esc(c[0])}</span>`).join('') : '<span class="chip free">Any Normal card</span>';
  const mods = [];
  if (v.tf.v) mods.push('Value Rules ignored'); if (v.tf.s) mods.push('Suit Rules ignored'); if (v.tf.q) mods.push('1 card only');
  if (v.tf.dj) mods.push('Double Jeopardy pending'); if (v.tf.cl) mods.push('+2 Closing draw');
  const turnName = v.p[v.cur].nm;
  const bench = `<section class="bench"><div class="turnline"><span>Turn ${v.turn} · ${esc(PHASE[v.ph] || '')}</span><span>${esc(turnName)}</span></div>
    <div class="benchrow"><div class="pile">${top ? cardHTML(top[0], top[1], { act: 'pilecard' }) : '<div class="card back"></div>'}<span class="count">Pile ${v.pc}</span></div>
    <div class="law"><span class="lbl">A legal play must be</span><div class="chips">${chips}${mods.map(m => `<span class="chip mod">${esc(m)}</span>`).join('')}</div></div></div>
    <button class="effbtn${S.effSide ? ' on' : ''}" data-a="effects" aria-pressed="${S.effSide}">In effect · ${effectsCount(v)}</button>
    <button class="lastlog" data-a="log" aria-label="Open the court record">${v.log.slice(-3).map(l => `<span>${esc(l)}</span>`).join('')}</button></section>`;
  // hand
  const fit = new Set(v.fit || []);
  const hand = (me.h || []).map(([id, k]) => {
    const o = { act: 'hand' };
    if (req && req.t === 'main') { o.fit = fit.has(id); o.can = req.rules.includes(id) || req.acts.includes(id); }
    if (req && req.t === 'play') { o.dim = !req.ids.includes(id); o.sel = S.sel.includes(id); o.fit = !o.dim; }
    return cardHTML(id, k, o);
  }).join('');
  // bar
  let bar = '';
  if (v.over) bar = `<div class="msg"><b>Case closed.</b></div>`;
  else if (req && req.t === 'main') {
    bar = `<div class="msg">${v.ok ? 'You have a legal play.' : '<b style="color:var(--bad)">No legal play right now.</b> Change the Rules first.'}</div>
      ${req.atty ? `<button class="btn sm" data-a="useatty">${esc(req.atty)}</button>` : ''}${req.amnesty ? `<button class="btn sm" data-a="amnesty">Amnesty</button>` : ''}
      <button class="btn primary" data-a="toplay">${S.confirmLose ? 'Confirm: go to Play' : 'To Play Phase ›'}</button>`;
  } else if (req && req.t === 'play') {
    bar = `<div class="msg">Choose <b>${req.n}</b> card${req.n > 1 ? 's' : ''} that fit every Rule. ${S.sel.length}/${req.n}</div><button class="btn primary" data-a="makeplay" ${S.sel.length === req.n ? '' : 'disabled'}>Make legal play</button>`;
  } else if (req && S.peek) bar = `<div class="msg">Looking at the table.</div><button class="btn primary" data-a="unpeek">Back to your decision</button>`;
  else if (S.mode === 'guest' && v.req && S.sentKey === v.gid + ':' + v.req.seq) bar = `<div class="msg">Sending to the table…</div>`;
  else if (v.wait >= 0) bar = `<div class="msg">Waiting for <b>${esc(v.p[v.wait].nm)}</b>…</div>`;
  else bar = `<div class="msg">…</div>`;
  let over = '';
  if (req && !S.peek && (req.t === 'pick' || req.t === 'yn' || req.t === 'info')) over += decisionHTML(req);
  if (S.sheet) over += sheetHTML(v, req);
  if (v.over && !S.sheet) {
    const w = v.win, title = w < 0 ? 'Adjourned' : (S.mode === 'hot' ? `${v.p[w].nm} wins` : (w === meI ? 'You win' : 'You lose'));
    over += `<div class="verdict"><div class="card-v"><span class="eyebrow" style="color:var(--red)">Verdict</span><h2>${esc(title)}</h2><p>${esc(v.why)}</p><div class="row" style="justify-content:center">${S.mode !== 'guest' && w >= 0 ? '<button class="btn primary" data-a="rematch">Rematch</button>' : ''}<button class="btn" data-a="log">Court record</button><button class="btn" data-a="leave">Main menu</button></div>${S.mode === 'guest' ? '<p class="muted" style="font-size:13px">The host can start a rematch.</p>' : ''}</div></div>`;
  }
  const banner = (S.mode === 'guest' && S.netMsg) || (S.mode === 'host' && !S.guestHere && !v.over) ? `<div class="note" style="color:var(--brass)">${esc(S.mode === 'guest' ? S.netMsg : 'Your opponent disconnected. Waiting for them to reconnect…')}</div>` : '';
  return `<div class="gamewrap${S.effSide ? '' : ' effhide'}"><div class="game">${banner}${seat(op, 1 - meI, false)}${zones(op, 1 - meI)}${bench}${zones(me, meI)}${seat(me, meI, true)}<div class="hand" aria-label="Your hand">${hand || '<span class="muted">Your hand is empty.</span>'}</div><div class="bar">${bar}</div></div><aside class="effside" aria-label="In effect"><span class="eyebrow">In effect</span>${effectsHTML(v)}</aside></div>${over}`;
}
// ---------- "In effect" panel: every Rule, Split Action, Action and turn modifier currently in play ----------
function effectsCount(v) { return v.p[0].r.length + v.p[1].r.length + v.p[0].a.length + v.p[1].a.length + turnMods(v).length; }
function turnMods(v) {
  const out = [], who = v.p[v.cur].nm, tf = v.tf;
  const ruleName = id => { for (const p of v.p) for (const r of p.r) if (r[0] === id) return D[r[1]].n; return 'a Rule'; };
  for (const id of tf.ig || []) out.push(['Rule ignored', `${ruleName(id)} does not apply to ${who}’s legal play this turn (Sustained Objection).`]);
  if (tf.v) out.push(['Value Rules ignored', `${who}’s legal play ignores every Value Rule this turn. Suit and Quantity Rules still apply.`]);
  if (tf.s) out.push(['Suit Rules ignored', `${who} invoked Amnesty: Suit Rules do not apply to their legal play this turn.`]);
  if (tf.q) out.push(['1 card only', `${who}’s legal play needs only 1 Normal card this turn, whatever the Quantity Rules say.`]);
  if (tf.dj) out.push(['Double Jeopardy pending', `After ${who}’s legal play, their Action Zone clears and they return to the Main Phase for a second legal play.`]);
  if (tf.cl) out.push(['Closing draw', `${who} draws 2 extra cards in their End Phase.`]);
  return out;
}
function effectsHTML(v) {
  const tf = v.tf, igIds = tf.ig || [];
  const rules = [], splits = [], acts = [];
  [v.cur, 1 - v.cur].forEach(pi => {
    const p = v.p[pi];
    for (const r of p.r) {
      const d = D[r[1]]; if (!d) continue;
      const tg = d.tags || [];
      const off = igIds.includes(r[0]) || (tf.v && tg.includes('VALUE')) || (tf.s && tg.includes('SUIT'));
      const meta = [r[2] < 0 ? '<span>Permanent</span>' : `<span class="${r[2] === 1 ? 'hot' : ''}">${r[2] === 1 ? 'Last turn' : r[2] + ' turns left'}</span>`];
      if (chipFor(r[1])) meta.push(`<span>${esc(chipFor(r[1]))}</span>`);
      if (r[3]) meta.push('<span>Protected</span>');
      if (off) meta.push('<span>Ignored this turn</span>');
      rules.push(`<button class="eff t-rule${off ? ' off' : ''}" data-a="tile" data-id="${esc(r[0])}" data-k="${esc(r[1])}" data-d="${r[2] < 0 ? '∞' : r[2]}" data-pr="${r[3] ? 1 : 0}" data-p="${pi}"><div class="hd"><b>${esc(d.n)}</b><span class="who">${esc(p.nm)}</span></div><div class="meta">${meta.join('')}</div><div class="tx">${esc(d.tx)}</div></button>`);
    }
    for (const a of p.a) {
      const d = D[a[1]]; if (!d) continue;
      const life = a[2] ? `Lingering · until ${p.nm}’s next turn` : (a[3] ? 'Objection · clears at end of turn' : 'Instant · clears at end of turn');
      const html = `<button class="eff t-${d.t}" data-a="tile" data-id="${esc(a[0])}" data-k="${esc(a[1])}" data-p="${pi}"><div class="hd"><b>${esc(d.n)}</b><span class="who">${esc(p.nm)}</span></div><div class="meta"><span>${esc(life)}</span>${d.t === 'split' ? `<span>Face ${d.f[0]}${SYM[d.f[1]]}</span>` : ''}</div><div class="tx">${esc(d.tx)}</div></button>`;
      (d.t === 'split' ? splits : acts).push(html);
    }
  });
  const mods = turnMods(v).map(([t, x]) => `<div class="eff t-turn"><div class="hd"><b>${esc(t)}</b></div><div class="tx">${esc(x)}</div></div>`);
  const sec = (t, list, none) => `<h4>${t}${list.length ? ` · ${list.length}` : ''}</h4>${list.length ? list.join('') : `<span class="none">${none}</span>`}`;
  return `<div class="effects">${sec('This turn', mods, 'No special effects on this turn’s play.')}${sec('Rules in play', rules, 'No active Rules: any Normal card is a legal play.')}${sec('Split Actions in play', splits, 'None.')}${sec('Actions in play', acts, 'None.')}</div>`;
}
function decisionHTML(req) {
  if (req.t === 'yn') return `<div class="scrim"><div class="sheet" role="dialog"><h3>${esc(req.title)}</h3><div class="actions"><button class="btn ghost" data-a="peek">Look at table</button><button class="btn" data-a="yn" data-v="0">${esc(req.no)}</button><button class="btn primary" data-a="yn" data-v="1">${esc(req.yes)}</button></div></div></div>`;
  if (req.t === 'info') return `<div class="scrim"><div class="sheet" role="dialog"><h3>${esc(req.title)}</h3><div class="grid">${req.cards.map(c => cardHTML(c[0], c[1])).join('') || '<span class="muted">No cards.</span>'}</div><div class="actions"><button class="btn primary" data-a="infook">OK</button></div></div></div>`;
  const n = S.pk.length, ok = n >= req.min && n <= req.max;
  const items = req.cards.map(c => {
    const on = S.pk.includes(c[0]);
    if (c.length > 2) { // rule
      const dur = c[2] < 0 ? '∞' : c[2];
      return `<button class="tile t-rule${c[3] ? ' prot' : ''}" data-a="pk" data-id="${esc(c[0])}" style="${on ? 'box-shadow:0 0 0 3px var(--brass)' : ''};width:120px"><b>${esc(D[c[1]] ? D[c[1]].n : '?')}</b><span class="meta"><span>${c[4] != null ? esc((currentView().p[c[4]] || {}).nm || '') : ''}</span><span class="dur">${dur}</span></span></button>`;
    }
    return cardHTML(c[0], c[1], { act: 'pk', sel: on });
  }).join('');
  const hint = req.min === req.max ? `Choose ${req.min}.` : req.min === 0 ? `Choose up to ${req.max}.` : `Choose ${req.min} to ${req.max}.`;
  return `<div class="scrim"><div class="sheet" role="dialog"><h3>${esc(req.title)}</h3><span class="muted">${hint}</span><div class="grid">${items}</div>
   <div class="actions"><button class="btn ghost" data-a="peek">Look at table</button><button class="btn primary" data-a="pkok" ${ok ? '' : 'disabled'}>Confirm${req.max > 1 || req.min === 0 ? ` (${n})` : ''}</button></div></div></div>`;
}
function sheetHTML(v, req) {
  const sh = S.sheet;
  const close = `<button class="btn" data-a="close">Close</button>`;
  if (sh.kind === 'log') {
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>Court record</h3><div class="logbox">${v.log.map(l => l.startsWith('—') ? `<div class="turnhd">${esc(l)}</div>` : `<div>${esc(l)}</div>`).join('')}</div><div class="actions">${close}</div></div></div>`;
  }
  if (sh.kind === 'effects') {
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>In effect</h3>${effectsHTML(v)}<div class="actions">${close}</div></div></div>`;
  }
  if (sh.kind === 'menu') {
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>Game</h3><p class="muted">${S.mode === 'guest' || S.mode === 'host' ? `Online table ${esc(NET.code)}.` : ''} Conceding ends the game as a loss for you.</p><div class="actions">${!v.over ? '<button class="btn danger" data-a="concede">Concede</button>' : ''}<button class="btn" data-a="leave">Leave to menu</button>${close}</div></div></div>`;
  }
  if (sh.kind === 'atty') {
    const p = v.p[sh.p], A = ATT[p.at]; if (!A) return '';
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><span class="eyebrow">${esc(p.nm)}’s Attorney</span><h3>${esc(A.n)} · <i>${esc(A.ep)}</i></h3><p class="quote">${esc(A.tx)}</p>${p.at === 'owen' && p.ow ? '<p class="muted">Already used this game.</p>' : ''}<div class="actions">${close}</div></div></div>`;
  }
  if (sh.kind === 'disc') {
    const p = v.p[sh.p];
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>${esc(p.nm)}’s discard pile (${p.dz})</h3><span class="muted">${p.dz > p.dt.length ? `Most recent ${p.dt.length}, newest last.` : 'Newest last.'}</span><div class="grid">${p.dt.map(c => cardHTML(c[0], c[1], { act: 'peekcard', id: c[0] })).join('') || '<span class="muted">Empty.</span>'}</div><div class="actions">${close}</div></div></div>`;
  }
  // card detail
  const k = sh.k, d = D[k]; if (!d) return '';
  let extra = '', btns = '';
  if (sh.kind === 'tile') {
    extra = `<p class="muted">In ${esc(v.p[sh.p].nm)}’s ${d.t === 'rule' ? 'Rule' : 'Action'} Zone${sh.d != null ? ` · duration ${esc(sh.d)}` : ''}${sh.pr ? ' · protected by Sustained Ruling' : ''}.</p>`;
  }
  if (sh.kind === 'hand') {
    const id = sh.id;
    if (isNk(k) && v.fit) extra += v.fit.includes(id) ? `<p class="oks">Fits every active Rule right now.</p>` : `<p class="block">Does not fit the active Rules right now.</p>`;
    if (req && req.t === 'main') {
      if (d.t === 'rule') btns += req.rules.includes(id) ? `<button class="btn primary" data-a="playrule" data-id="${esc(id)}">Play Rule</button>` : `<span class="block">${esc(req.no && req.no[id] || 'Cannot be played now')}</span>`;
      if (d.t === 'action' || d.t === 'split') btns += req.acts.includes(id) ? `<button class="btn primary" data-a="playact" data-id="${esc(id)}">Use as Action</button>` : `<span class="block">${esc(req.no && req.no[id] || 'Cannot be used now')}</span>`;
      if (d.t === 'split') extra += `<p class="muted">Or keep it and play its ${d.f[0]}${SYM[d.f[1]]} face as your legal play.</p>`;
    } else if (!v.over && v.cur !== v.me) extra += `<p class="muted">It is ${esc(v.p[v.cur].nm)}’s turn.</p>`;
  }
  return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><div class="detail">${cardHTML(sh.id, k, { big: true })}<div class="txt"><h3>${esc(d.n)}</h3>${tagsHTML(k)}<p class="quote">${esc(cardText(k))}</p>${extra}</div></div><div class="actions">${btns}${close}</div></div></div>`;
}
const isNk = k => D[k] && (D[k].t === 'normal' || D[k].t === 'split');

// ---------- events ----------
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'name') { S.name = t.value.slice(0, 20) || 'Counsel'; lsSet('cc.name', t.value.slice(0, 20)); }
  if (t.id === 'deckname' && S.screen === 'brief') { S[S.editing].customName = t.value.slice(0, 30); }
  if (t.id === 'name2') { S.name2 = t.value.slice(0, 20) || 'Opposing Counsel'; lsSet('cc.name2', t.value.slice(0, 20)); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'joincode') joinTable(e.target.value);
  if (e.key === 'Enter' && e.target.id === 'importdeck') { const b = document.querySelector('[data-a=importdeck]'); if (b) b.click(); }
  if (e.key === 'Escape' && S.sheet) { S.sheet = null; render(); }
});
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.a === 'close' && e.target.closest('[data-stop]') && !e.target.closest('button[data-a="close"]')) return;
  const a = el.dataset.a, ds = el.dataset;
  const v = S.screen === 'game' ? currentView() : null;
  const req = v && v.req && !(S.mode === 'guest' && S.sentKey === v.gid + ':' + v.req.seq) ? v.req : null;
  const num = x => { const n = Number(x); return isNaN(n) ? x : n; };
  if (a !== 'sharedeck') S.shareText = null;
  switch (a) {
    case 'editbrief': S.editing = ds.w; S.back = S.screen; S.screen = 'brief'; break;
    case 'setatty': { const b = S[S.editing]; b.atty = ds.v; if (deckCheck(b.atty, deckCounts(b)).errs.length && b.atty === 'calvin') b.deck = 'veteran'; break; }
    case 'setdeck': S[S.editing].deck = ds.v; break;
    case 'newcustom': { const b = S[S.editing]; if (b.deck !== 'custom' || savedDecks().some(x => x.n === b.customName)) { b.custom = {}; b.customName = ''; } b.deck = 'custom'; break; }
    case 'loaddeck': { const x = savedDecks()[Number(ds.i)]; if (x) { const b = S[S.editing]; b.deck = 'custom'; b.custom = Object.assign({}, x.c); b.customName = x.n; } break; }
    case 'savedeck': saveDeck(S[S.editing]); break;
    case 'sharedeck': { const b = S[S.editing]; if (!ccount(b.custom)) { toast('Add some cards first.'); return; } shareDeck(b); return; }
    case 'importdeck': {
      const i = document.getElementById('importdeck'), x = deckDecode(i && i.value);
      if (!x) { toast('That is not a deck code. It should contain CC1-…'); return; }
      const name = importDeck(x), b = S[S.editing]; b.deck = 'custom'; b.custom = Object.assign({}, x.c); b.customName = name; break;
    }
    case 'takedeck': case 'usedeck': {
      const x = S.incoming; S.incoming = null; if (!x) break;
      const name = importDeck(x);
      if (a === 'usedeck') { S.brief.deck = 'custom'; S.brief.custom = Object.assign({}, x.c); S.brief.customName = name; lsSet('cc.brief', S.brief); }
      break;
    }
    case 'dropdeck': S.incoming = null; break;
    case 'deldeck': {
      const b = S[S.editing];
      if (S.delArm !== b.customName) { S.delArm = b.customName; toast(`Tap Delete again to remove “${b.customName}”.`); return; }
      lsSet('cc.decks', savedDecks().filter(x => x.n !== b.customName)); toast(`Deleted “${b.customName}”.`); S.delArm = null; break;
    }
    case 'cnt': { const b = S[S.editing]; const n = Math.max(0, Math.min(3, (b.custom[ds.k] | 0) + Number(ds.d))); if (n) b.custom[ds.k] = n; else delete b.custom[ds.k]; break; }
    case 'copypre': S[S.editing].custom = Object.assign({}, PRESETS[ds.v].c); break;
    case 'clearcustom': S[S.editing].custom = {}; break;
    case 'briefdone': lsSet('cc.' + S.editing, S[S.editing]); S.screen = S.back || 'menu'; break;
    case 'rules': S.screen = 'rules'; break;
    case 'tomenu': S.screen = 'menu'; break;
    case 'hotsetup': S.screen = 'hotsetup'; break;
    case 'ai': startLocal('ai'); return;
    case 'hot': startLocal('hot'); return;
    case 'host': openTable(); return;
    case 'join': joinTable(ds.code); return;
    case 'joincode': { const i = document.getElementById('joincode'); joinTable(i && i.value); return; }
    case 'leave': leaveGame(); return;
    case 'copyinvite': copyInvite(); return;
    case 'reveal': S.shownPi = v ? v.me : -1; break;
    case 'hand': {
      const id = num(ds.id);
      if (req && req.t === 'play') {
        if (!req.ids.includes(id)) { const c = (v.p[v.me].h || []).find(x => x[0] === id); if (c) S.sheet = { kind: 'hand', id, k: c[1] }; break; }
        if (S.sel.includes(id)) S.sel = S.sel.filter(x => x !== id);
        else { if (S.sel.length >= req.n) S.sel.shift(); S.sel.push(id); }
      } else { const c = (v.p[v.me].h || []).find(x => x[0] === id); if (c) S.sheet = { kind: 'hand', id, k: c[1] }; }
      break;
    }
    case 'tile': S.sheet = { kind: 'tile', id: num(ds.id), k: ds.k, p: Number(ds.p), d: ds.d, pr: ds.pr === '1' }; break;
    case 'pilecard': case 'peekcard': { const c = findViewCard(v, num(ds.id)); if (c) S.sheet = { kind: 'card', id: c[0], k: c[1] }; break; }
    case 'attyinfo': S.sheet = { kind: 'atty', p: Number(ds.p) }; break;
    case 'disc': S.sheet = { kind: 'disc', p: Number(ds.p) }; break;
    case 'log': S.sheet = { kind: 'log' }; break;
    case 'effects':
      if (matchMedia('(min-width:1080px)').matches) { S.effSide = !S.effSide; lsSet('cc.effSide', S.effSide); }
      else S.sheet = { kind: 'effects' };
      break;
    case 'gamemenu': S.sheet = { kind: 'menu' }; break;
    case 'close': S.sheet = null; break;
    case 'concede': concede(); break;
    case 'playrule': respond({ a: 'rule', id: num(ds.id) }); return;
    case 'playact': respond({ a: 'act', id: num(ds.id) }); return;
    case 'useatty': respond({ a: 'atty' }); return;
    case 'amnesty': respond({ a: 'amnesty' }); return;
    case 'toplay':
      if (v && v.ok === false && !S.confirmLose) { S.confirmLose = true; toast('You have no legal play. Going to the Play Phase now loses the game.'); break; }
      respond({ a: 'play' }); return;
    case 'makeplay': if (req && S.sel.length === req.n) respond({ ids: S.sel.slice() }); return;
    case 'pk': {
      if (!req || req.t !== 'pick') break;
      const id = num(ds.id);
      if (S.pk.includes(id)) S.pk = S.pk.filter(x => x !== id);
      else { if (S.pk.length >= req.max) S.pk.shift(); S.pk.push(id); }
      break;
    }
    case 'pkok': if (req && req.t === 'pick') respond({ ids: S.pk.slice() }); return;
    case 'yn': respond({ v: ds.v === '1' }); return;
    case 'infook': respond({ ok: 1 }); return;
    case 'peek': S.peek = true; break;
    case 'unpeek': S.peek = false; break;
    case 'rematch':
      if (S.mode === 'host') { if (NET.guestCfg) { startOnline(); return; } }
      else { startLocal(S.lastLocal || 'ai'); return; }
      break;
  }
  render();
});
function findViewCard(v, id) {
  if (!v) return null;
  for (const c of v.pile) if (c[0] === id) return c;
  for (const p of v.p) for (const c of p.dt) if (c[0] === id) return c;
  return null;
}
render();
initRoom();
