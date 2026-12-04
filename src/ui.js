// ===== CASE CLOSED — table UI, deck builder, online play =====
const $app = document.getElementById('app');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
const phaseName = ph => t('ph.' + ph);
const typeName = ty => t('type.' + ty);
const defBrief = () => ({ atty: 'elaine', deck: 'balanced', custom: Object.assign({}, PRESETS.balanced.c) });

const S = {
  screen: 'menu', mode: null,
  name: lsGet('cc.name', '') || t('u.defName'),
  name2: lsGet('cc.name2', '') || t('u.defName2'),
  brief: lsGet('cc.brief', null) || defBrief(),
  brief2: lsGet('cc.brief2', null) || { atty: 'marcus', deck: 'lockdown', custom: Object.assign({}, PRESETS.lockdown.c) },
  effSide: lsGet('cc.effSide', true) !== false,
  editing: 'brief', sel: [], sheet: null, pk: [], pkSeq: -1, peek: false, shownPi: -1, confirmLose: false,
  remote: null, netMsg: '', sentKey: '', roomState: 'loading', tables: [], guestHere: true, toast: '', back: 'menu',
};
const NET = { peer: null, conn: null, role: null, code: null, tok: null, guestTok: null, guestCfg: null, lastResp: 0, pubT: null };

function deckCounts(b) { return b.deck === 'custom' ? b.custom : (PRESETS[b.deck] ? PRESETS[b.deck].c : PRESETS.balanced.c); }
function briefCheck(b) { return deckCheck(b.atty, deckCounts(b)); }
function deckName(b) { return b.deck === 'custom' ? (b.customName || t('u.customDeck')) : presetName(b.deck); }
// Saved custom decks live in this browser: [{ n: name, c: counts }]
const savedDecks = () => { const a = lsGet('cc.decks', []); return Array.isArray(a) ? a.filter(x => x && typeof x.n === 'string' && x.c && typeof x.c === 'object') : []; };
const ccount = c => Object.values(c).reduce((a, n) => a + (n | 0), 0);
function saveDeck(b) {
  const name = String(b.customName || '').trim().slice(0, 30);
  if (!name) { toast(t('t.nameFirst')); return; }
  const list = savedDecks(), ix = list.findIndex(x => x.n.toLowerCase() === name.toLowerCase());
  const entry = { n: name, c: Object.assign({}, b.custom) };
  if (ix >= 0) list[ix] = entry; else list.push(entry);
  lsSet('cc.decks', list); b.customName = name;
  toast(ix >= 0 ? t('t.updated', name) : t('t.saved', name));
}
// Short deck codes: "[Deck name] CC1-xxxxxxxxxxxxxxxxxx". 2 bits per card (0-3 copies) in NONNORMAL order.
// NONNORMAL order must stay append-only, or old codes would decode to the wrong cards.
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function deckText(name, counts) {
  const bytes = new Uint8Array(Math.ceil(NONNORMAL.length / 4));
  NONNORMAL.forEach((k, i) => { bytes[i >> 2] |= (Math.min(3, counts[k] | 0)) << ((i & 3) * 2); });
  return `[${String(name || t('u.customDeck')).replace(/[[\]]/g, '').trim()}] CC1-${b64u(bytes)}`;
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
      return { n: name || t('u.sharedDeck'), c };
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
    return { n: body.slice(0, bar).trim().slice(0, 30) || t('u.sharedDeck'), c };
  } catch (e) { return null; }
}
function shareDeck(b) {
  const name = String(b.customName || '').trim() || t('u.customDeck');
  const text = deckText(name, b.custom);
  const show = () => { S.shareText = text; render(); };
  try { navigator.clipboard.writeText(text).then(() => { toast(t('t.copied')); show(); }, show); } catch (e) { show(); }
}
function importDeck(x) {
  const list = savedDecks(), same = c => JSON.stringify(Object.entries(c).sort()) === JSON.stringify(Object.entries(x.c).sort());
  let name = x.n;
  const dup = list.find(d => d.n.toLowerCase() === name.toLowerCase());
  if (dup && same(dup.c)) { toast(t('t.have', name)); return dup.n; }
  for (let i = 2; list.some(d => d.n.toLowerCase() === name.toLowerCase()); i++) name = `${x.n.slice(0, 25)} (${i})`;
  list.push({ n: name, c: Object.assign({}, x.c) }); lsSet('cc.decks', list);
  toast(t('t.added', name));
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
    return `<${tag} class="${cls.join(' ')}"${attrs} aria-label="${esc(t('u.cardOf', v, suitName(s)))}"><span class="pip tl">${v}<i>${SYM[s]}</i></span><span class="mid">${SYM[s]}</span><span class="pip br">${v}<i>${SYM[s]}</i></span></${tag}>`;
  }
  let band = typeName(d.t), sub = '';
  if (d.t === 'rule') { band = typeName('rule'); sub = d.d ? t('u.dShort', d.d) : t('u.permanent'); }
  if (d.t === 'action') sub = d.ling ? t('u.lingering') : t('u.instant');
  if (d.t === 'split') band = t('u.split');
  const face = d.t === 'split' ? `<span class="face ${isRed(d.f[1]) ? 'red' : ''}">${d.f[0]}${SYM[d.f[1]]}</span>` : '';
  const chip = d.t === 'rule' && chipFor(k) ? ` · ${esc(fmt(chipFor(k)))}` : '';
  return `<${tag} class="${cls.join(' ')}"${attrs} aria-label="${esc(cardName(k))}"><span class="band"><span>${esc(band)}</span></span><span class="nm">${esc(cardName(k))}</span>${face}<span class="sub">${esc(sub)}${o.big ? chip : ''}</span></${tag}>`;
}
function tileHTML(r, isAct, pi) {
  const id = r[0], k = r[1], d = D[k]; if (!d) return '';
  if (isAct) return `<button class="tile t-${d.t}" data-a="tile" data-id="${esc(id)}" data-k="${esc(k)}" data-p="${pi}"><b>${esc(cardName(k))}</b><span class="meta"><span>${r[2] ? t('u.lingering') : t('u.instant')}</span></span></button>`;
  const dur = r[2] < 0 ? '∞' : r[2];
  return `<button class="tile t-rule${r[3] ? ' prot' : ''}" data-a="tile" data-id="${esc(id)}" data-k="${esc(k)}" data-d="${esc(dur)}" data-pr="${r[3] ? 1 : 0}" data-p="${pi}"><b>${esc(cardName(k))}</b><span class="meta"><span>${esc(fmt(chipFor(k)))}</span><span class="dur${r[2] === 1 ? ' hot' : ''}">${dur}</span></span></button>`;
}
function cardText(k) {
  const d = D[k]; if (!d) return '';
  if (d.t === 'normal') return t('u.normalText', d.f[0], suitName(d.f[1]));
  return cardTx(k);
}
function tagsHTML(k) {
  const d = D[k]; if (!d) return '';
  const tg = [typeName(d.t)];
  if (d.t === 'rule') tg.push(d.d ? t('u.duration', d.d) : t('u.permanent'));
  if (d.t === 'action') tg.push(d.ling ? t('u.lingering') : t('u.instant'));
  if (d.t === 'split') tg.push(t('u.face', ltr(d.f[0] + SYM[d.f[1]])), t('u.instant'));
  return `<div class="tags">${tg.concat(d.tags.map(x => t('tag.' + x))).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>`;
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
  if (c1.errs.length) { toast(t('t.briefBad', fmt(c1.errs[0]))); return; }
  let p2;
  if (mode === 'ai') {
    const atts = Object.keys(ATT).filter(a => a !== b1.atty);
    const at = atts[Math.floor(Math.random() * atts.length)];
    const pre = at === 'calvin' ? 'veteran' : ['balanced', 'lockdown', 'speed'][Math.floor(Math.random() * 3)];
    p2 = { nm: t('u.cpu', attName(at).split(' ')[0]), atty: at, counts: PRESETS[pre].c, ctrl: 'ai' };
  } else {
    const c2 = briefCheck(S.brief2);
    if (c2.errs.length) { toast(t('t.brief2Bad', fmt(c2.errs[0]))); return; }
    p2 = { nm: S.name2, atty: S.brief2.atty, counts: deckCounts(S.brief2), ctrl: 'local' };
  }
  S.lastLocal = mode;
  newGame({ players: [{ nm: S.name, atty: b1.atty, counts: deckCounts(b1), ctrl: 'local' }, p2] });
  S.mode = mode; S.screen = 'game'; S.sel = []; S.sheet = null; S.shownPi = -1;
  runGame(); render();
}
function leaveGame() {
  if (G && !G.over) abortGame(-1, M('end.abandoned'));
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
  if (!S.incoming) toast(t('t.badLink'));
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
    else { S.netMsg = t('n.noServer'); render(); }
  }, 8000);
  c.on('connect', () => { if (NET.client !== c) return; const first = !up; up = true; clearTimeout(NET.brokerT); onUp(c, first); });
  c.on('offline', () => { if (NET.client === c && up) { S.netMsg = t('n.lost'); render(); } });
  c.on('error', e => console.warn('mqtt', e && e.message));
  return c;
}
function openTable() {
  const c0 = briefCheck(S.brief); if (c0.errs.length) { toast(t('t.fixBrief', fmt(c0.errs[0]))); return; }
  if (S.roomState !== 'ok') { toast(t('t.noOnline')); return; }
  netDestroy();
  NET.code = randCode(); NET.role = 'host'; NET.guestTok = null; NET.lastResp = 0; NET.peerSeen = 0;
  S.mode = 'host'; S.screen = 'hostwait'; S.netMsg = t('n.opening'); S.guestHere = false;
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
  return { nm: String(pr.nm || t('u.defName2')).slice(0, 24), at, counts: ok ? counts : PRESETS[at === 'calvin' ? 'veteran' : 'balanced'].c };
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
  if (d.type === 'concede' && d.gid === G.gid && !G.over) { abortGame(0, M('end.concede', G.players[1].nm, G.players[0].nm)); return; }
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
  if (code.length < 4) { toast(t('t.code4')); return; }
  const c0 = briefCheck(S.brief); if (c0.errs.length) { toast(t('t.fixBrief', fmt(c0.errs[0]))); return; }
  if (S.roomState !== 'ok') { toast(t('t.noOnline')); return; }
  netDestroy();
  const toks = lsGet('cc.toks', {}); if (!toks[code]) { toks[code] = Math.random().toString(36).slice(2, 12); lsSet('cc.toks', toks); }
  NET.role = 'guest'; NET.code = code; NET.tok = toks[code]; NET.peerSeen = 0; NET.hostUp = null;
  S.mode = 'guest'; S.screen = 'game'; S.remote = null; S.sentKey = ''; S.netMsg = t('n.connecting'); S.invite = null;
  try { history.replaceState(null, '', location.pathname); } catch (e) { }
  const T = TOPIC + code;
  brokerConnect({}, (c, first) => {
    c.subscribe([T + '/h', T + '/s', T + '/hb'], { qos: 1 });
    if (!S.remote) S.netMsg = t('n.looking', code);
    sendHello();
    clearTimeout(NET.findT);
    NET.findT = setTimeout(() => { if (NET.client === c && !NET.hostUp && !S.remote) { S.netMsg = t('n.noTable', code); render(); } }, 6000);
    render();
    if (first) {
      c.on('message', (topic, p) => {
        const d = dec(p);
        if (topic === T + '/h') {
          NET.hostUp = d && d.up === 1;
          if (NET.hostUp) { NET.peerSeen = Date.now(); if (!S.remote) S.netMsg = t('n.found', String(d.nm || t('n.host')).slice(0, 24)); else S.netMsg = ''; sendHello(); }
          else if (d) S.netMsg = t('n.hostLeft');
          else if (!S.remote) S.netMsg = t('n.noTableShort', code);
        } else if (topic === T + '/hb') { NET.peerSeen = Date.now(); if (S.netMsg && S.remote && NET.hostUp !== false) S.netMsg = ''; }
        else if (topic === T + '/s') {
          if (!d || !d.st || typeof d.st !== 'object') return;
          if (d.st.for !== NET.tok) { if (!S.remote) S.netMsg = t('n.full'); }
          else { if (!S.remote || S.remote.gid !== d.st.gid) S.sentKey = ''; S.remote = d.st; S.netMsg = ''; NET.peerSeen = Date.now(); }
        }
        render();
      });
      clearInterval(NET.hb);
      NET.hb = setInterval(() => {
        if (NET.client !== c) return;
        c.publish(T + '/g', enc({ type: 'hb', tok: NET.tok }), { qos: 0 });
        if (S.remote && NET.peerSeen && Date.now() - NET.peerSeen > GONE_MS && !S.remote.over) { S.netMsg = t('n.hostOffline'); render(); }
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
  toast(t('t.notConnected')); return false;
}
function concede() {
  const v = currentView(); if (!v || v.over) { leaveGame(); return; }
  if (S.mode === 'guest') { guestSend({ type: 'concede', gid: v.gid }); S.sheet = null; toast(t('t.conceded')); return; }
  const me = viewerPi();
  abortGame(1 - me, M('end.concede', G.players[me].nm, G.players[1 - me].nm));
  S.sheet = null;
}
function copyInvite() {
  const link = inviteLink(NET.code);
  try { navigator.clipboard.writeText(link).then(() => toast(t('t.inviteCopied')), () => toast(link)); } catch (e) { toast(link); }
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
function langHTML() {
  return `<div class="langs" role="group" aria-label="${esc(t('u.language'))}">${Object.keys(LANGS).map(l => `<button class="btn sm${LANG === l ? ' on' : ''}" data-a="lang" data-v="${l}" lang="${l}" aria-pressed="${LANG === l}">${esc(LANGS[l])}</button>`).join('')}</div>`;
}
function menuHTML() {
  const b = S.brief, c = briefCheck(b);
  let online;
  if (S.roomState === 'loading') online = `<p class="muted">${t('u.loading')}</p>`;
  else if (S.roomState === 'none') online = `<p class="note">${t('m.noOnline')}</p>`;
  else online = `<div class="row"><button class="btn primary" data-a="host">${t('m.open')}</button><span class="muted">${t('m.openTx')}</span></div>
      <div class="row"><input type="text" id="joincode" maxlength="6" placeholder="ABCD" dir="ltr" value="${esc(S.invite || '')}" style="max-width:120px;text-transform:uppercase" aria-label="${esc(t('m.codeLabel'))}"><button class="btn${S.invite ? ' primary' : ''}" data-a="joincode">${t('m.join')}</button></div>
      <p class="note">${t('m.onlineNote')}</p>`;
  const invite = S.invite ? `<section class="panel" style="border-color:var(--brass)"><span class="eyebrow">${t('m.invited')}</span><h2>${esc(t('m.table', S.invite))}</h2><p class="muted" style="margin:0">${t('m.invitedNote')}</p><div class="row"><button class="btn primary" data-a="join" data-code="${esc(S.invite)}">${esc(t('m.joinTable', S.invite))}</button></div></section>` : '';
  const inc = S.incoming ? `<section class="panel" style="border-color:var(--brass)"><span class="eyebrow">${t('m.shared')}</span><h2>${esc(S.incoming.n)}</h2><p class="muted" style="margin:0">${esc(t('m.cards', 32 + ccount(S.incoming.c)))} · ${Object.keys(S.incoming.c).map(k => esc(cardName(k)) + (S.incoming.c[k] > 1 ? ' ×' + S.incoming.c[k] : '')).join(', ')}</p><div class="row"><button class="btn primary" data-a="takedeck">${t('m.take')}</button><button class="btn" data-a="usedeck">${t('m.use')}</button><button class="btn ghost" data-a="dropdeck">${t('m.drop')}</button></div></section>` : '';
  return `<div class="menu">
  <div class="crest"><div class="crest-top"><span class="eyebrow">${t('m.session')}</span>${langHTML()}</div><h1 lang="en" dir="ltr">${t('m.title')}</h1><p>${t('m.intro')}</p></div>
  ${invite}${inc}<section class="panel"><label class="eyebrow" for="name">${t('m.name')}</label><input type="text" id="name" maxlength="20" dir="auto" value="${esc(S.name)}"></section>
  <section class="panel"><div class="brief-sum"><div><span class="eyebrow">${t('m.brief')}</span><h2>${esc(attName(b.atty))}</h2><div class="muted">${esc(attEp(b.atty))} · ${esc(deckName(b))} · ${esc(t('m.cards', c.size))}</div></div><button class="btn" data-a="editbrief" data-w="brief">${t('m.changeBrief')}</button></div>
   ${c.errs.length ? `<div class="errs">${esc(c.errs.map(fmt).join(' · '))}</div>` : ''}</section>
  <section class="panel"><h2>${t('m.play')}</h2><div class="modes">
    <button class="mode" data-a="ai"><b>${t('m.ai')}</b><span>${t('m.aiTx')}</span></button>
    <button class="mode" data-a="hotsetup"><b>${t('m.hot')}</b><span>${t('m.hotTx')}</span></button>
    <button class="mode" data-a="rules"><b>${t('m.rules')}</b><span>${t('m.rulesTx')}</span></button>
  </div></section>
  <section class="panel"><h2>${t('m.online')}</h2>${online}</section>
  </div>`;
}
function briefHTML() {
  const key = S.editing, b = S[key];
  const c = briefCheck(b);
  const attys = Object.keys(ATT).map(a => `<button class="atty${b.atty === a ? ' on' : ''}" data-a="setatty" data-v="${a}"><b>${esc(attName(a))}</b><i>${esc(attEp(a))}</i><span>${esc(attTx(a))}</span></button>`).join('');
  const pres = Object.keys(PRESETS).map(p => {
    const bad = deckCheck(b.atty, PRESETS[p].c).errs.length;
    return `<button class="preset${b.deck === p ? ' on' : ''}" data-a="setdeck" data-v="${p}" ${bad ? 'disabled' : ''}><b>${esc(presetName(p))}</b><span>${esc(presetDesc(p))}</span></button>`;
  }).join('') + savedDecks().map((x, i) => {
    const bad = deckCheck(b.atty, x.c).errs.length, on = b.deck === 'custom' && b.customName === x.n;
    return `<button class="preset${on ? ' on' : ''}" data-a="loaddeck" data-i="${i}" ${bad ? 'disabled' : ''}><b dir="auto">${esc(x.n)}</b><span>${esc(t('br.savedDeck', 32 + ccount(x.c)))}</span></button>`;
  }).join('') + `<button class="preset${b.deck === 'custom' && !savedDecks().some(x => x.n === b.customName) ? ' on' : ''}" data-a="newcustom"><b>${t('br.new')}</b><span>${t('br.newTx')}</span></button>`;
  let builder = '';
  if (b.deck === 'custom') {
    const color = { rule: 'var(--rule)', split: 'var(--split)', action: 'var(--act)' };
    const groups = ['rule', 'split', 'action'].map(ty => {
      const rows = NONNORMAL.filter(k => D[k].t === ty).map(k => {
        const n = b.custom[k] | 0, dis = b.atty === 'calvin' && ty === 'rule';
        return `<div class="bld-row"><span class="stripe" style="background:${color[ty]}"></span><div style="min-width:0"><div class="nm">${esc(cardName(k))}${ty === 'split' ? ` <span class="muted" dir="ltr">${D[k].f[0]}${SYM[D[k].f[1]]}</span>` : ''}${ty === 'rule' ? ` <span class="muted">${esc(D[k].d ? t('u.dShort', D[k].d) : t('u.perm'))}</span>` : ''}</div><div class="tx">${esc(cardTx(k))}</div></div>
        <div class="stepper"><button data-a="cnt" data-k="${k}" data-d="-1" ${n <= 0 ? 'disabled' : ''} aria-label="${esc(t('br.removeOne'))}">−</button><b>${n}</b><button data-a="cnt" data-k="${k}" data-d="1" ${n >= 3 || dis ? 'disabled' : ''} aria-label="${esc(t('br.addOne'))}">+</button></div></div>`;
      }).join('');
      return `<h3 class="eyebrow" style="margin-top:8px">${ty === 'rule' ? t('br.rules') : ty === 'split' ? t('br.splits') : t('br.acts')}</h3>${rows}`;
    }).join('');
    const saved = savedDecks();
    builder = `<section class="panel"><div class="row"><input type="text" id="deckname" maxlength="30" dir="auto" placeholder="${esc(t('br.namePh'))}" value="${esc(b.customName || '')}" style="flex:1;min-width:140px" aria-label="${esc(t('br.namePh'))}"><button class="btn primary" data-a="savedeck">${t('br.save')}</button><button class="btn" data-a="sharedeck">${t('br.share')}</button>${saved.some(x => x.n === b.customName) ? `<button class="btn ghost" data-a="deldeck">${t('br.delete')}</button>` : ''}</div>
      <p class="muted" style="margin:0">${t('br.savedNote')}</p>${S.shareText ? `<input type="text" readonly id="sharetext" dir="ltr" value="${esc(S.shareText)}" aria-label="${esc(t('br.importPh'))}" onfocus="this.select()">` : ''}</section>
      <section class="panel"><div class="row" style="justify-content:space-between"><h2 dir="auto">${esc(b.customName || t('u.customDeck'))}</h2><div class="row"><span class="muted">${t('br.copyFrom')}</span>${Object.keys(PRESETS).map(p => `<button class="btn sm" data-a="copypre" data-v="${p}">${esc(presetName(p))}</button>`).join('')}<button class="btn sm ghost" data-a="clearcustom">${t('br.clear')}</button></div></div>
      <p class="muted" style="margin:0">${t('br.normalsNote')}</p><div class="builder">${groups}</div></section>`;
  }
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="briefdone">${t('u.back')}</button><span class="eyebrow">${key === 'brief2' ? t('br.p2') : t('br.your')}</span></div>
   <section class="panel"><h2>${t('br.attys')}</h2><div class="attys">${attys}</div></section>
   <section class="panel"><h2>${t('br.deck')}</h2><div class="presets">${pres}</div>
     <div class="row"><input type="text" id="importdeck" dir="ltr" placeholder="${esc(t('br.importPh'))}" style="flex:1;min-width:160px" aria-label="${esc(t('br.importPh'))}"><button class="btn" data-a="importdeck">${t('br.import')}</button></div></section>
   ${builder}
   <div class="valid"><div><b>${esc(t('br.size', c.size))}</b> <span class="muted">${esc(t('br.nn', c.nn))}</span><div class="${c.errs.length ? 'errs' : 'oks'}">${c.errs.length ? esc(c.errs.map(fmt).join(' · ')) : t('br.legal')}</div></div><button class="btn primary" data-a="briefdone">${t('u.done')}</button></div></div>`;
}
function hotHTML() {
  const card = (key, label, nameId, name) => { const b = S[key], c = briefCheck(b); return `<section class="panel"><span class="eyebrow">${label}</span><input type="text" id="${nameId}" maxlength="20" dir="auto" value="${esc(name)}" aria-label="${esc(t('hot.name', label))}"><div class="brief-sum"><div><b>${esc(attName(b.atty))}</b> <span class="muted">· ${esc(deckName(b))} · ${esc(t('m.cards', c.size))}</span>${c.errs.length ? `<div class="errs">${esc(fmt(c.errs[0]))}</div>` : ''}</div><button class="btn sm" data-a="editbrief" data-w="${key}">${t('m.changeBrief')}</button></div></section>`; };
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="tomenu">${t('u.back')}</button><span class="eyebrow">${t('hot.title')}</span></div>
  ${card('brief', t('hot.p1'), 'name', S.name)}${card('brief2', t('hot.p2'), 'name2', S.name2)}
  <p class="note">${t('hot.note')}</p>
  <div class="row"><button class="btn primary" data-a="hot">${t('hot.start')}</button></div></div>`;
}
function hostWaitHTML() {
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="leave">${t('host.close')}</button><span class="eyebrow">${t('host.title')}</span></div>
  <section class="panel" style="align-items:flex-start"><span class="eyebrow">${t('host.code')}</span><h1 dir="ltr" style="font-size:64px;letter-spacing:.12em">${esc(NET.code)}</h1>
  ${S.netMsg ? `<p class="muted">${esc(S.netMsg)}</p>` : `<p>${t('host.waiting')}</p>
  <div class="row"><button class="btn primary" data-a="copyinvite">${t('host.copy')}</button></div><p class="muted" dir="ltr" style="word-break:break-all;margin:0">${esc(inviteLink(NET.code))}</p>`}
  <p class="muted">${esc(t('host.note', attName(S.brief.atty), deckName(S.brief)))}</p></section></div>`;
}
const RULES_DOC = {
  en: `<h3>Two ways to win</h3><ul><li><b>Deck-Out.</b> If your deck is empty at your End Phase, you win at once.</li><li><b>Restriction.</b> If a player has no legal play in their Play Phase, they lose at once.</li></ul>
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
  <h3>Tip</h3><p>Before you lay down a Rule, make sure you can still make a legal play afterwards. Rules cannot be taken back.</p>`,
  he: `<h3>הרעיון</h3><p>כל שחקן הוא עורך דין עם חפיסת קלפים. בכל תור צריך לשחק קלף רגיל אחד (1 עד 8, באחת מ־4 הצורות ♠ ♥ ♣ ♦). זה נקרא <b>המהלך החוקי</b>. כדי להקשות על היריב, מניחים על השולחן <b>חוקים</b> שקובעים איזה קלפים מותר לשחק, למשל „רק 5 ומעלה” או „בלי לבבות”. כל חוק חל על שני השחקנים.</p>
  <h3>איך מנצחים</h3><ul><li><b>מרוקנים את החפיסה.</b> אם בסוף התור שלכם החפיסה ריקה, ניצחתם.</li><li><b>חוסמים את היריב.</b> אם בתורו אין ליריב אף קלף שמתאים לחוקים שעל השולחן, הוא מפסיד.</li></ul>
  <h3>לפני המשחק</h3><p>בוחרים עורך דין (לכל אחד יש יכולת מיוחדת שפועלת כל המשחק) וחפיסה. בחפיסה יש תמיד 32 קלפים רגילים, ועוד 8 עד 28 קלפים מיוחדים (חוקים ופעולות), עד 3 מכל סוג. כל שחקן מתחיל עם 6 קלפים ביד.</p>
  <h3>החלפת קלפים בפתיחה</h3><p>אחרי שרואים את היד הראשונה, מותר להחזיר עד 3 קלפים לחפיסה ולקבל במקומם קלפים חדשים. מי שמתחיל מחליט ראשון.</p>
  <h3>מה קורה בכל תור</h3><ul>
   <li><b>תחילת התור.</b> לכל חוק על השולחן (של שני השחקנים) יורד תור אחד. חוק שנגמרו לו התורות יורד מהשולחן. הפעולות שלכם מהתור הקודם יורדות.</li>
   <li><b>שלב ההכנה.</b> מניחים כמה חוקים שרוצים (עד 4 בצד שלכם, ולא אותו חוק פעמיים), ואפשר גם להשתמש בפעולה אחת (לקלווין: 2).</li>
   <li><b>שלב המהלך.</b> משחקים קלף רגיל אחד שמתאים ל<i>כל</i> החוקים שעל השולחן, שלכם ושל היריב. יש חוקים שמחייבים לשחק 2 קלפים.</li>
   <li><b>סוף התור.</b> החפיסה ריקה? ניצחתם. אחרת מושכים קלפים עד שיש לכם 6 ביד (אם יש לכם יותר, לא משליכים), ועוד משיכות נוספות אם קלף כלשהו נותן אותן.</li></ul>
  <h3>סוגי הקלפים</h3><ul><li><b style="color:#5fb3ad">חוקים (טורקיז)</b> נשארים על השולחן כמה תורות ומגבילים את שני השחקנים: לפי המספר (5 ומעלה, 4 ומטה, זוגי, אי־זוגי), לפי הצורה (רק ♥, בלי ♠), או לפי הכמות (2 קלפים ביחד).</li><li><b style="color:#a58ad6">קלפים דו־שימושיים (סגול)</b>: בשלב ההכנה אפשר להשתמש בהם כפעולה, או לשמור אותם ולשחק אותם כקלף רגיל (המספר והצורה מודפסים עליהם, למשל <span dir="ltr">3♣</span>).</li><li><b style="color:#e0a04a">פעולות (כתום)</b> עושות משהו מיד, למשל משיכת קלפים או הורדת חוק של היריב.</li></ul>
  <h3>התור הראשון</h3><p>מי שמתחיל יכול להניח בתור הראשון שלו רק 2 חוקים, ובלי פעולות.</p>
  <h3>איך לקרוא את המסך</h3><p>המשטח הירוק באמצע מראה את הקלף האחרון ששוחק ואת כל מה שמותר לשחק עכשיו. בשלב ההכנה, קו זהב מתחת לקלף ביד אומר שהוא מתאים לחוקים כרגע, וקלף זוהר אפשר להניח כחוק או להשתמש בו כפעולה. הקישו על כל קלף כדי לקרוא מה הוא עושה.</p>
  <h3>טיפ</h3><p>לפני שמניחים חוק, בדקו שגם אחריו יישאר לכם קלף שמותר לשחק. אי אפשר להחזיר חוק ליד.</p>`,
};
function rulesHTML() {
  return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="tomenu">${t('u.back')}</button><span class="eyebrow">${t('m.rules')}</span></div>
  <div class="rules-doc">${RULES_DOC[LANG] || RULES_DOC.en}</div></div>`;
}

function gameHTML() {
  const v = currentView();
  if (!v) {
    return `<div class="page"><div class="topbar"><button class="btn ghost" data-a="leave">${t('g.leave')}</button><span class="eyebrow">${esc(t('m.table', NET.code || ''))}</span></div><section class="panel"><h2>${t('g.onlineTable')}</h2><p>${esc(S.netMsg || t('n.conn'))}</p></section></div>`;
  }
  if (S.mode === 'hot' && !v.over && S.shownPi !== v.me) {
    const nm = v.p[v.me].nm;
    return `<div class="cover"><span class="eyebrow">${t('g.pass')}</span><h2 dir="auto">${esc(nm)}</h2><p class="muted">${v.cur === v.me ? t('g.yourTurn') : t('g.decision')}</p><button class="btn primary" data-a="reveal">${esc(t('g.show', nm))}</button></div>`;
  }
  const meI = v.me, me = v.p[meI], op = v.p[1 - meI];
  const req = v.req && !(S.mode === 'guest' && S.sentKey === v.gid + ':' + v.req.seq) ? v.req : null;
  if (req && req.seq !== S.pkSeq) { S.pkSeq = req.seq; S.pk = []; S.peek = false; if (req.t !== 'play') S.sel = []; if (req.t !== 'main') S.confirmLose = false; }
  const seat = (p, pi, mine) => {
    return `<div class="seat${v.cur === pi && !v.over ? ' turn' : ''}"><div class="who"><b dir="auto">${esc(p.nm)}</b><span>${esc(attName(p.at))} · ${esc(attEp(p.at))}</span></div>
      <button class="icon-btn" data-a="attyinfo" data-p="${pi}" aria-label="${esc(t('g.abilityAria'))}">⚖</button>
      <div class="stat" title="${esc(t('g.handTitle'))}"><b>${p.hc}</b><i>${t('g.hand')}</i></div>
      <div class="stat${p.dc <= 5 ? ' low' : ''}" title="${esc(t('g.deckTitle'))}"><b>${p.dc}</b><i>${t('g.deck')}</i></div>
      <button class="stat" data-a="disc" data-p="${pi}" title="${esc(t('g.discTitle'))}"><b>${p.dz}</b><i>${t('g.discard')}</i></button>
      ${mine ? `<button class="icon-btn" data-a="gamemenu" aria-label="${esc(t('g.menuAria'))}">☰</button>` : ''}</div>`;
  };
  const zones = (p, pi) => `<div class="zones"><div class="zone rules">${p.r.length ? p.r.map(r => tileHTML(r, false, pi)).join('') : `<span class="empty">${t('g.noRules')}</span>`}</div><div class="zone acts">${p.a.length ? p.a.map(a => tileHTML(a, true, pi)).join('') : `<span class="empty">${t('g.actZone')}</span>`}</div></div>`;
  const top = v.pile.length ? v.pile[v.pile.length - 1] : null;
  const chips = v.chips.length ? v.chips.map(c => `<span class="chip${c[1] ? ' off' : ''}">${esc(fmt(c[0]))}</span>`).join('') : `<span class="chip free">${t('g.anyNormal')}</span>`;
  const mods = [];
  if (v.tf.v) mods.push(t('g.modV')); if (v.tf.s) mods.push(t('g.modS')); if (v.tf.q) mods.push(t('g.modQ'));
  if (v.tf.dj) mods.push(t('g.modDj')); if (v.tf.cl) mods.push(t('g.modCl'));
  const turnName = v.p[v.cur].nm;
  const logLine = l => isTurnLine(l) ? `<span>${esc(fmt(l))}</span>` : `<span>${esc(fmt(l))}</span>`;
  const bench = `<section class="bench"><div class="turnline"><span>${esc(t('g.turnLine', v.turn, phaseName(v.ph)))}</span><span dir="auto">${esc(turnName)}</span></div>
    <div class="benchrow"><div class="pile">${top ? cardHTML(top[0], top[1], { act: 'pilecard' }) : '<div class="card back"></div>'}<span class="count">${esc(t('g.pile', v.pc))}</span></div>
    <div class="law"><span class="lbl">${t('g.mustBe')}</span><div class="chips">${chips}${mods.map(m => `<span class="chip mod">${esc(m)}</span>`).join('')}</div></div></div>
    <button class="effbtn${S.effSide ? ' on' : ''}" data-a="effects" aria-pressed="${S.effSide}">${esc(t('g.inEffect', effectsCount(v)))}</button>
    <button class="lastlog" data-a="log" aria-label="${esc(t('g.recordAria'))}">${v.log.slice(-3).map(logLine).join('')}</button></section>`;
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
  if (v.over) bar = `<div class="msg"><b>${t('g.closed')}</b></div>`;
  else if (req && req.t === 'main') {
    bar = `<div class="msg">${v.ok ? t('g.haveLegal') : t('g.noLegal')}</div>
      ${req.atty ? `<button class="btn sm" data-a="useatty">${esc(fmt(req.atty))}</button>` : ''}${req.amnesty ? `<button class="btn sm" data-a="amnesty">${t('g.amnesty')}</button>` : ''}
      <button class="btn primary" data-a="toplay">${S.confirmLose ? t('g.confirmPlay') : t('g.toPlay')}</button>`;
  } else if (req && req.t === 'play') {
    bar = `<div class="msg">${t('g.choose', req.n, S.sel.length)}</div><button class="btn primary" data-a="makeplay" ${S.sel.length === req.n ? '' : 'disabled'}>${t('g.makePlay')}</button>`;
  } else if (req && S.peek) bar = `<div class="msg">${t('g.looking')}</div><button class="btn primary" data-a="unpeek">${t('g.backDecision')}</button>`;
  else if (S.mode === 'guest' && v.req && S.sentKey === v.gid + ':' + v.req.seq) bar = `<div class="msg">${t('g.sending')}</div>`;
  else if (v.wait >= 0) bar = `<div class="msg">${t('g.waitingFor', esc(v.p[v.wait].nm))}</div>`;
  else bar = `<div class="msg">…</div>`;
  let over = '';
  if (req && !S.peek && (req.t === 'pick' || req.t === 'yn' || req.t === 'info')) over += decisionHTML(req);
  if (S.sheet) over += sheetHTML(v, req);
  if (v.over && !S.sheet) {
    const w = v.win, title = w < 0 ? t('g.adjourned') : (S.mode === 'hot' ? t('g.wins', v.p[w].nm) : (w === meI ? t('g.youWin') : t('g.youLose')));
    over += `<div class="verdict"><div class="card-v"><span class="eyebrow" style="color:var(--red)">${t('g.verdict')}</span><h2>${esc(title)}</h2><p>${esc(fmt(v.why))}</p><div class="row" style="justify-content:center">${S.mode !== 'guest' && w >= 0 ? `<button class="btn primary" data-a="rematch">${t('g.rematch')}</button>` : ''}<button class="btn" data-a="log">${t('g.record')}</button><button class="btn" data-a="leave">${t('g.mainMenu')}</button></div>${S.mode === 'guest' ? `<p class="muted" style="font-size:13px">${t('g.hostRematch')}</p>` : ''}</div></div>`;
  }
  const banner = (S.mode === 'guest' && S.netMsg) || (S.mode === 'host' && !S.guestHere && !v.over) ? `<div class="note" style="color:var(--brass)">${esc(S.mode === 'guest' ? S.netMsg : t('n.oppGone'))}</div>` : '';
  return `<div class="gamewrap${S.effSide ? '' : ' effhide'}"><div class="game">${banner}${seat(op, 1 - meI, false)}${zones(op, 1 - meI)}${bench}${zones(me, meI)}${seat(me, meI, true)}<div class="hand" aria-label="${esc(t('g.handAria'))}">${hand || `<span class="muted">${t('g.handEmpty')}</span>`}</div><div class="bar">${bar}</div></div><aside class="effside" aria-label="${esc(t('g.inEffectT'))}"><span class="eyebrow">${t('g.inEffectT')}</span>${effectsHTML(v)}</aside></div>${over}`;
}
// A turn's first log line ("— Turn 3: Ido —"): a heading in the court record.
const isTurnLine = l => (Array.isArray(l) ? l[0] === 'log.turn' : String(l).startsWith('—'));
// ---------- "In effect" panel: every Rule, Split Action, Action and turn modifier currently in play ----------
function effectsCount(v) { return v.p[0].r.length + v.p[1].r.length + v.p[0].a.length + v.p[1].a.length + turnMods(v).length; }
function turnMods(v) {
  const out = [], who = iso(v.p[v.cur].nm), tf = v.tf;
  const ruleName = id => { for (const p of v.p) for (const r of p.r) if (r[0] === id) return iso(cardName(r[1])); return t('e.aRule'); };
  for (const id of tf.ig || []) out.push([t('e.ruleIgnored'), t('e.ruleIgnoredTx', ruleName(id), who)]);
  if (tf.v) out.push([t('g.modV'), t('e.vTx', who)]);
  if (tf.s) out.push([t('g.modS'), t('e.sTx', who)]);
  if (tf.q) out.push([t('g.modQ'), t('e.qTx', who)]);
  if (tf.dj) out.push([t('g.modDj'), t('e.djTx', who)]);
  if (tf.cl) out.push([t('e.clTitle'), t('e.clTx', who)]);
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
      const meta = [r[2] < 0 ? `<span>${t('u.permanent')}</span>` : `<span class="${r[2] === 1 ? 'hot' : ''}">${r[2] === 1 ? t('e.lastTurn') : esc(t('e.turnsLeft', r[2]))}</span>`];
      if (chipFor(r[1])) meta.push(`<span>${esc(fmt(chipFor(r[1])))}</span>`);
      if (r[3]) meta.push(`<span>${t('e.protected')}</span>`);
      if (off) meta.push(`<span>${t('e.ignoredNow')}</span>`);
      rules.push(`<button class="eff t-rule${off ? ' off' : ''}" data-a="tile" data-id="${esc(r[0])}" data-k="${esc(r[1])}" data-d="${r[2] < 0 ? '∞' : r[2]}" data-pr="${r[3] ? 1 : 0}" data-p="${pi}"><div class="hd"><b>${esc(cardName(r[1]))}</b><span class="who" dir="auto">${esc(p.nm)}</span></div><div class="meta">${meta.join('')}</div><div class="tx">${esc(cardTx(r[1]))}</div></button>`);
    }
    for (const a of p.a) {
      const d = D[a[1]]; if (!d) continue;
      const life = a[2] ? t('e.lingering', iso(p.nm)) : (a[3] ? t('e.objection') : t('e.instant'));
      const html = `<button class="eff t-${d.t}" data-a="tile" data-id="${esc(a[0])}" data-k="${esc(a[1])}" data-p="${pi}"><div class="hd"><b>${esc(cardName(a[1]))}</b><span class="who" dir="auto">${esc(p.nm)}</span></div><div class="meta"><span>${esc(life)}</span>${d.t === 'split' ? `<span>${esc(t('u.face', ltr(d.f[0] + SYM[d.f[1]])))}</span>` : ''}</div><div class="tx">${esc(cardTx(a[1]))}</div></button>`;
      (d.t === 'split' ? splits : acts).push(html);
    }
  });
  const mods = turnMods(v).map(([x, y]) => `<div class="eff t-turn"><div class="hd"><b>${esc(x)}</b></div><div class="tx">${esc(y)}</div></div>`);
  const sec = (title, list, none) => `<h4>${title}${list.length ? ` · ${list.length}` : ''}</h4>${list.length ? list.join('') : `<span class="none">${none}</span>`}`;
  return `<div class="effects">${sec(t('e.thisTurn'), mods, t('e.noThisTurn'))}${sec(t('e.rules'), rules, t('e.noRules'))}${sec(t('e.splits'), splits, t('e.none'))}${sec(t('e.acts'), acts, t('e.none'))}</div>`;
}
function decisionHTML(req) {
  if (req.t === 'yn') return `<div class="scrim"><div class="sheet" role="dialog"><h3>${esc(fmt(req.title))}</h3><div class="actions"><button class="btn ghost" data-a="peek">${t('d.look')}</button><button class="btn" data-a="yn" data-v="0">${esc(fmt(req.no))}</button><button class="btn primary" data-a="yn" data-v="1">${esc(fmt(req.yes))}</button></div></div></div>`;
  if (req.t === 'info') return `<div class="scrim"><div class="sheet" role="dialog"><h3>${esc(fmt(req.title))}</h3><div class="grid">${req.cards.map(c => cardHTML(c[0], c[1])).join('') || `<span class="muted">${t('d.noCards')}</span>`}</div><div class="actions"><button class="btn primary" data-a="infook">${t('d.ok')}</button></div></div></div>`;
  const n = S.pk.length, ok = n >= req.min && n <= req.max;
  const items = req.cards.map(c => {
    const on = S.pk.includes(c[0]);
    if (c.length > 2) { // rule
      const dur = c[2] < 0 ? '∞' : c[2];
      return `<button class="tile t-rule${c[3] ? ' prot' : ''}" data-a="pk" data-id="${esc(c[0])}" style="${on ? 'box-shadow:0 0 0 3px var(--brass)' : ''};width:120px"><b>${esc(D[c[1]] ? cardName(c[1]) : '?')}</b><span class="meta"><span>${c[4] != null ? esc((currentView().p[c[4]] || {}).nm || '') : ''}</span><span class="dur">${dur}</span></span></button>`;
    }
    return cardHTML(c[0], c[1], { act: 'pk', sel: on });
  }).join('');
  const hint = req.min === req.max ? t('d.chooseN', req.min) : req.min === 0 ? t('d.upTo', req.max) : t('d.range', req.min, req.max);
  return `<div class="scrim"><div class="sheet" role="dialog"><h3>${esc(fmt(req.title))}</h3><span class="muted">${esc(hint)}</span><div class="grid">${items}</div>
   <div class="actions"><button class="btn ghost" data-a="peek">${t('d.look')}</button><button class="btn primary" data-a="pkok" ${ok ? '' : 'disabled'}>${t('d.confirm')}${req.max > 1 || req.min === 0 ? ` (${n})` : ''}</button></div></div></div>`;
}
function sheetHTML(v, req) {
  const sh = S.sheet;
  const close = `<button class="btn" data-a="close">${t('u.close')}</button>`;
  if (sh.kind === 'log') {
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>${t('sh.record')}</h3><div class="logbox">${v.log.map(l => isTurnLine(l) ? `<div class="turnhd">${esc(fmt(l))}</div>` : `<div>${esc(fmt(l))}</div>`).join('')}</div><div class="actions">${close}</div></div></div>`;
  }
  if (sh.kind === 'effects') {
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>${t('g.inEffectT')}</h3>${effectsHTML(v)}<div class="actions">${close}</div></div></div>`;
  }
  if (sh.kind === 'menu') {
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>${t('sh.game')}</h3><p class="muted">${S.mode === 'guest' || S.mode === 'host' ? esc(t('sh.online', NET.code)) : ''} ${t('sh.concedeNote')}</p>${langHTML()}<div class="actions">${!v.over ? `<button class="btn danger" data-a="concede">${t('sh.concede')}</button>` : ''}<button class="btn" data-a="leave">${t('sh.leave')}</button>${close}</div></div></div>`;
  }
  if (sh.kind === 'atty') {
    const p = v.p[sh.p]; if (!ATT[p.at]) return '';
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><span class="eyebrow">${esc(t('sh.attyOf', iso(p.nm)))}</span><h3>${esc(attName(p.at))} · <i>${esc(attEp(p.at))}</i></h3><p class="quote">${esc(attTx(p.at))}</p>${p.at === 'owen' && p.ow ? `<p class="muted">${t('sh.used')}</p>` : ''}<div class="actions">${close}</div></div></div>`;
  }
  if (sh.kind === 'disc') {
    const p = v.p[sh.p];
    return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><h3>${esc(t('sh.discOf', iso(p.nm), p.dz))}</h3><span class="muted">${p.dz > p.dt.length ? esc(t('sh.recent', p.dt.length)) : t('sh.newestLast')}</span><div class="grid">${p.dt.map(c => cardHTML(c[0], c[1], { act: 'peekcard', id: c[0] })).join('') || `<span class="muted">${t('sh.empty')}</span>`}</div><div class="actions">${close}</div></div></div>`;
  }
  // card detail
  const k = sh.k, d = D[k]; if (!d) return '';
  let extra = '', btns = '';
  if (sh.kind === 'tile') {
    extra = `<p class="muted">${esc(t('sh.inZone', iso(v.p[sh.p].nm), d.t === 'rule', sh.d, sh.pr))}</p>`;
  }
  if (sh.kind === 'hand') {
    const id = sh.id;
    if (isNk(k) && v.fit) extra += v.fit.includes(id) ? `<p class="oks">${t('sh.fits')}</p>` : `<p class="block">${t('sh.noFit')}</p>`;
    if (req && req.t === 'main') {
      if (d.t === 'rule') btns += req.rules.includes(id) ? `<button class="btn primary" data-a="playrule" data-id="${esc(id)}">${t('sh.playRule')}</button>` : `<span class="block">${esc(req.no && req.no[id] ? fmt(req.no[id]) : t('sh.cantPlay'))}</span>`;
      if (d.t === 'action' || d.t === 'split') btns += req.acts.includes(id) ? `<button class="btn primary" data-a="playact" data-id="${esc(id)}">${t('sh.useAct')}</button>` : `<span class="block">${esc(req.no && req.no[id] ? fmt(req.no[id]) : t('sh.cantUse'))}</span>`;
      if (d.t === 'split') extra += `<p class="muted">${esc(t('sh.orFace', ltr(d.f[0] + SYM[d.f[1]])))}</p>`;
    } else if (!v.over && v.cur !== v.me) extra += `<p class="muted">${esc(t('sh.theirTurn', iso(v.p[v.cur].nm)))}</p>`;
  }
  return `<div class="scrim" data-a="close"><div class="sheet" data-stop="1"><div class="detail">${cardHTML(sh.id, k, { big: true })}<div class="txt"><h3>${esc(cardName(k))}</h3>${tagsHTML(k)}<p class="quote">${esc(cardText(k))}</p>${extra}</div></div><div class="actions">${btns}${close}</div></div></div>`;
}
const isNk = k => D[k] && (D[k].t === 'normal' || D[k].t === 'split');

// ---------- events ----------
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'name') { S.name = el.value.slice(0, 20) || t('u.defName'); lsSet('cc.name', el.value.slice(0, 20)); }
  if (el.id === 'deckname' && S.screen === 'brief') { S[S.editing].customName = el.value.slice(0, 30); }
  if (el.id === 'name2') { S.name2 = el.value.slice(0, 20) || t('u.defName2'); lsSet('cc.name2', el.value.slice(0, 20)); }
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
    case 'sharedeck': { const b = S[S.editing]; if (!ccount(b.custom)) { toast(t('t.addCards')); return; } shareDeck(b); return; }
    case 'importdeck': {
      const i = document.getElementById('importdeck'), x = deckDecode(i && i.value);
      if (!x) { toast(t('t.notCode')); return; }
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
      if (S.delArm !== b.customName) { S.delArm = b.customName; toast(t('t.delAgain', b.customName)); return; }
      lsSet('cc.decks', savedDecks().filter(x => x.n !== b.customName)); toast(t('t.deleted', b.customName)); S.delArm = null; break;
    }
    case 'cnt': { const b = S[S.editing]; const n = Math.max(0, Math.min(3, (b.custom[ds.k] | 0) + Number(ds.d))); if (n) b.custom[ds.k] = n; else delete b.custom[ds.k]; break; }
    case 'copypre': S[S.editing].custom = Object.assign({}, PRESETS[ds.v].c); break;
    case 'clearcustom': S[S.editing].custom = {}; break;
    case 'briefdone': lsSet('cc.' + S.editing, S[S.editing]); S.screen = S.back || 'menu'; break;
    case 'rules': S.screen = 'rules'; break;
    case 'lang': setLang(ds.v); break;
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
      if (v && v.ok === false && !S.confirmLose) { S.confirmLose = true; toast(t('t.noLegal')); break; }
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
applyLang();
render();
initRoom();
