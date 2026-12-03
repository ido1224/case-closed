// ===== CASE CLOSED — rules engine (no DOM) =====
const SUITS = ['S', 'H', 'C', 'D'];
const SYM = { S: '♠', H: '♥', C: '♣', D: '♦' };
const SNAME = { S: 'Spades', H: 'Hearts', C: 'Clubs', D: 'Diamonds' };
const D = {};
function R(k, n, d, tags, tx) { D[k] = { k, n, t: 'rule', d, tags, tx }; }
function SP(k, n, v, s, tags, tx) { D[k] = { k, n, t: 'split', f: [v, s], tags, tx, ling: false }; }
function AC(k, n, ling, tags, tx) { D[k] = { k, n, t: 'action', ling, tags, tx }; }

R('minstd', 'Minimum Standard', 4, ['RESTRICTION', 'VALUE'], 'Both players must play a card of value 5 or above as their legal play.');
R('summ', 'Summary Dismissal', 4, ['RESTRICTION', 'VALUE'], 'Both players must play a card of value 4 or below as their legal play.');
R('extreme', 'Extreme Prejudice', 2, ['RESTRICTION', 'VALUE'], 'Both players must play a card of value 6 or above as their legal play.');
R('even', 'Even Verdict', 4, ['RESTRICTION', 'VALUE'], 'Both players may only play cards with even values (2, 4, 6, 8) as their legal play.');
R('odd', 'Odd Dissent', 4, ['RESTRICTION', 'VALUE'], 'Both players may only play cards with odd values (1, 3, 5, 7) as their legal play.');
for (const s of SUITS) R('mts' + s, 'Motion to Strike: ' + SNAME[s], 0, ['RESTRICTION', 'SUIT'], `Both players cannot use ${SNAME[s]} as their legal play.`);
for (const s of SUITS) R('ej' + s, 'Exclusive Jurisdiction: ' + SNAME[s], 3, ['RESTRICTION', 'SUIT'], `Both players may only use ${SNAME[s]} as their legal play. You may only have 1 Exclusive Jurisdiction in play: playing one removes any other EJ in your own Rule Zone.`);
R('bop', 'Burden of Proof', 3, ['RESTRICTION', 'QUANTITY'], 'Both players must play exactly 2 Normal cards as their legal play.');
R('disrep', 'Disproportionate Representation', 0, ['RESTRICTION', 'QUANTITY'], 'Any player whose hand contains more cards than their opponent’s must play 2 Normal cards as their legal play.');
R('stay', 'Stay of Proceedings', 0, [], 'Each separate draw effect a player resolves draws 1 fewer card (minimum 1). Hand-floor draws and Closing draws are separate effects.');
R('opendisc', 'Open Discovery', 0, [], 'Both players’ hand floor is raised by 2 during their End Phase. This stacks with Closing draws.');
R('opensess', 'Open Session', 0, [], 'After completing their required legal play, each player may discard 1 card from their hand.');
R('rtc', 'Right to Counsel', 4, [], 'Once per turn, at the start of a player’s Main Phase, that player draws 1 card from their deck.');
R('expert', 'Expert Witness', 0, [], 'Once per turn, when a player plays a Rule card, that player may draw 1 card.');
R('amnesty', 'Amnesty', 3, [], 'Both players may discard 1 card to ignore all active Suit Rule cards for their legal play this turn.');
R('goodb', 'Good Behaviour', 0, ['CLOSING'], 'When a player’s legal play includes at least 1 Normal card of value 4 or below, that player draws 2 additional cards during their End Phase.');
R('compel', 'Compelling Evidence', 0, [], 'Once per turn, when a player’s legal play includes at least 1 Normal card of value 5 or above, that player may draw 1 card and return to Main Phase.');

SP('sobj', 'Sustained Objection', 3, 'C', [], 'Ignore one active Rule card of your choice for your legal play this turn.');
SP('rfc', 'Request for Continuance', 2, 'H', [], 'Draw 2 cards.');
SP('recusal', 'Voluntary Recusal', 5, 'S', [], 'Remove one of your own active Rule cards, then draw 3 cards.');
SP('expedite', 'Expedited Hearing', 4, 'D', ['CLOSING'], 'During your End Phase this turn, draw 2 additional cards.');
SP('charref', 'Character Reference', 6, 'H', [], 'Discard 1 card, then retrieve one Rule card from your own discard pile and return it to your hand.');
SP('procimm', 'Procedural Immunity', 1, 'C', [], 'Ignore all active Value Rule cards for your legal play this turn. Suit and Quantity Rules still apply.');
SP('conddis', 'Conditional Discharge', 7, 'D', [], 'If you have fewer active Rule cards than your opponent, draw 3 cards. Otherwise draw 1 card.');
SP('mitig', 'Mitigating Circumstances', 3, 'H', [], 'Your legal play this turn requires only 1 Normal card regardless of any active Quantity Rule cards.');
SP('discretion', 'Counsel’s Discretion', 6, 'C', [], 'If you have 2 or fewer active Rule cards in your zone, draw 3 cards.');
SP('plea', 'Plea Bargain', 2, 'D', [], 'Remove up to 3 of your own active Rule cards, then draw 2 cards for each Rule removed. During your End Phase, before you draw, put cards from your hand on the bottom of your deck until your hand equals the hand floor.');
SP('overruled', 'Overruled', 4, 'S', ['REBUTTAL'], 'Remove one of your opponent’s active Rule cards with a duration counter of 2 or less. Cannot target Permanent Rules.');
SP('cease', 'Cease and Desist', 5, 'C', ['REBUTTAL'], 'Remove one lingering Action card active in your opponent’s Action Zone. That card goes to their discard pile.');
SP('material', 'Material Evidence', 5, 'H', [], 'Remove one of your own active Rule cards, then look at the top 3 cards of the shared play pile and return 1 to your hand.');
SP('diligence', 'Due Diligence', 4, 'C', [], 'Look at the top 5 cards of your deck. You may add 1 to your hand, then place the rest at the bottom.');

AC('contempt', 'Contempt of Court', false, ['REBUTTAL'], 'Discard 1 card, then remove one of your opponent’s active Rule cards of your choice.');
AC('mistrial', 'Mistrial', false, ['REBUTTAL'], 'Both players choose and remove one of their own active Rule cards. Players with no active Rules are unaffected.');
AC('venue', 'Change of Venue', false, ['REBUTTAL'], 'Move one of your opponent’s active Rule cards into your own Rule Zone. If this exceeds your cap, choose one of your own Rules to discard.');
AC('gag', 'Gag Order', true, [], 'Discard 1 card, then until your next Start Phase your opponent cannot play Rule cards during their Main Phase.');
AC('appeal', 'Appeal', false, [], 'Discard 2 cards, then retrieve up to 2 Rule cards from your own discard pile and return them to your hand.');
AC('retrial', 'Retrial', false, [], 'Discard 1 card, then place up to 4 Rule or Action cards from your own discard pile on the bottom of your deck.');
AC('injunct', 'Temporary Injunction', false, ['REBUTTAL'], 'Discard 1 card. Your opponent discards 2 cards of their choice.');
AC('dj', 'Double Jeopardy', false, [], 'Discard 1 card. After you make your legal play, discard your Action Zone and return to your Main Phase, then make another legal play.');
AC('sealed', 'Sealed Verdict', true, [], 'Remove one of your own active Rule cards, then until your next Start Phase each time your opponent plays a Rule card they must discard 1 card.');
AC('sruling', 'Sustained Ruling', true, [], 'Declare one of your active Rule cards. It is unaffected by Rebuttal Actions until your next Start Phase. It still expires normally.');
AC('subpoena', 'Subpoena', false, ['REBUTTAL'], 'Discard 1 card, then look at your opponent’s hand and choose 1 card for them to discard.');
AC('fulldisc', 'Full Disclosure', false, [], 'Put your entire hand on the bottom of your deck, then draw the same number of cards.');

for (let v = 1; v <= 8; v++) for (const s of SUITS) D['n' + v + s] = { k: 'n' + v + s, n: v + SYM[s], t: 'normal', f: [v, s], tags: [] };

const NONNORMAL = Object.keys(D).filter(k => D[k].t !== 'normal');

const ATT = {
  marcus: { n: 'Marcus Vega', ep: 'The Counter-Puncher', tx: 'Once per opponent’s turn, after they play a Rule or Action card, if your Action Zone is empty you may discard 1 card to play a Rebuttal Action from your hand. It clears at the end of that turn.' },
  elaine: { n: 'Elaine Hargrove', ep: 'The Prosecutor', tx: 'All your Rule cards with a Duration counter gain +1 to their Duration when played.' },
  owen: { n: 'Owen Calloway', ep: 'The Defensive', tx: 'Once per game during your Main Phase, remove all active Rule cards from both Rule Zones.' },
  adrienne: { n: 'Adrienne Kwon', ep: 'The Tactician', tx: 'Your hand floor is 7 instead of 6.' },
  sebastian: { n: 'Sebastian Voss', ep: 'The Dealmaker', tx: 'Once per turn during your Main Phase, take 1 random card from your opponent’s hand, then give them 1 card of your choice from your hand.' },
  nadia: { n: 'Nadia Osei', ep: 'The Enforcer', tx: 'Once per turn when you make a legal play, you may discard 1 Normal card to force your opponent to discard 1 Normal card. If they have none, they reveal their hand.' },
  eleanor: { n: 'Eleanor Fairfax', ep: 'The Scholar', tx: 'Once per turn, when you discard a card from your hand for any reason, draw 1 card.' },
  calvin: { n: 'Calvin Tran', ep: 'The Veteran', tx: 'You cannot include Rule cards in your deck. You may play up to 2 Action cards per Main Phase; your Action Zone holds two cards.' },
  vera: { n: 'Vera Malone', ep: 'The Overachiever', tx: 'Once per turn during your Main Phase, you may remove 1 of your active Rule cards, then add 1 card from your opponent’s discard pile to your hand.' },
  solomon: { n: 'Solomon Achebe', ep: 'The Diviner', tx: 'Once per turn when you would draw a card, you may instead look at the top 3 cards of your deck, add 1 to your hand, and put the rest on the bottom.' },
};

const PRESETS = {
  balanced: { n: 'Balanced Brief', d: 'Restrictions plus a steady draw engine. 48 cards.', c: { minstd: 1, summ: 1, even: 1, ejH: 1, bop: 1, rtc: 1, goodb: 1, compel: 1, rfc: 2, sobj: 1, procimm: 1, mitig: 1, overruled: 1, contempt: 1, dj: 1 } },
  lockdown: { n: 'Lockdown', d: 'Stack Restrictions and starve the other side of legal plays. 52 cards.', c: { minstd: 1, summ: 1, extreme: 1, even: 1, odd: 1, ejS: 1, ejD: 1, mtsH: 1, mtsC: 1, bop: 2, disrep: 1, sobj: 2, procimm: 2, mitig: 1, injunct: 1, subpoena: 1, gag: 1 } },
  speed: { n: 'Fast Docket', d: 'Lean deck that draws hard to empty itself first. 45 cards.', c: { rtc: 1, expert: 1, goodb: 1, compel: 1, opendisc: 1, rfc: 2, discretion: 1, expedite: 1, procimm: 1, sobj: 1, dj: 1, fulldisc: 1 } },
  veteran: { n: 'Veteran’s Kit', d: 'No Rules at all, built for Calvin Tran. 52 cards.', c: { rfc: 3, discretion: 3, conddis: 2, expedite: 2, sobj: 1, procimm: 2, mitig: 1, overruled: 2, contempt: 2, dj: 2 } },
};

function deckCheck(atty, counts) {
  let nn = 0; const errs = [];
  for (const k in counts) {
    const n = counts[k] | 0; if (!n) continue;
    if (!D[k] || D[k].t === 'normal') { errs.push('Unknown card'); continue; }
    if (n > 3) errs.push(`${D[k].n}: at most 3 copies`);
    if (atty === 'calvin' && D[k].t === 'rule') errs.push(`Calvin Tran cannot use Rule cards (${D[k].n})`);
    nn += n;
  }
  if (nn < 8) errs.push(`Add ${8 - nn} more non-Normal card${8 - nn === 1 ? '' : 's'} (minimum 8)`);
  if (nn > 28) errs.push(`Remove ${nn - 28} non-Normal card${nn - 28 === 1 ? '' : 's'} (maximum 28)`);
  return { nn, size: 32 + nn, errs };
}

// ---------- state ----------
let G = null;
const ABORT = { abort: true };
const HOOK = { change() {}, delay: 650 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function makePlayer(i, nm, atty, counts, ctrl) {
  const deck = [];
  for (let v = 1; v <= 8; v++) for (const s of SUITS) deck.push({ id: G.nextId++, k: 'n' + v + s });
  for (const k in counts) for (let j = 0; j < (counts[k] | 0); j++) deck.push({ id: G.nextId++, k });
  return { i, nm, atty, ctrl, deck: shuffle(deck), hand: [], rules: [], acts: [], disc: [], used: {}, owenUsed: false };
}

function newGame(cfg) { // cfg: {players:[{nm,atty,counts,ctrl},..], first}
  G = { players: [], cur: 0, turnNo: 0, phase: 'setup', tf: freshTF(), pile: [], log: [], over: false, winner: -1, reason: '', pending: null, seq: 0, nextId: 1 };
  G.players = cfg.players.map((p, i) => makePlayer(i, p.nm, p.atty, p.counts, p.ctrl));
  G.cur = cfg.first != null ? cfg.first : (Math.random() < 0.5 ? 0 : 1);
  G.first = G.cur;
  return G;
}
function freshTF() { return { rulesMain: 0, actsMain: 0, ignIds: [], ignValue: false, ignSuit: false, single: false, dj: false, gb: false, closing: false, plea: false }; }

const opp = p => G.players[1 - p.i];
const isN = c => { const t = D[c.k].t; return t === 'normal' || t === 'split'; };
const fv = c => D[c.k].f[0];
const fs = c => D[c.k].f[1];
const cv = c => [c.id, c.k];
const rv = r => [r.c.id, r.c.k, r.d == null ? -1 : r.d, r.prot ? 1 : 0, r.o];
function cn(c) { const d = D[c.k]; return d.t === 'split' ? `${d.n} (${d.f[0]}${SYM[d.f[1]]})` : d.n; }
function L(t) { G.log.push(t); if (G.log.length > 300) G.log.shift(); }
const allRules = () => G.players[0].rules.concat(G.players[1].rules);
const ruleActive = k => allRules().some(r => r.c.k === k);
const notUsed = (p, k) => p.used[k] !== G.turnNo;
const markUsed = (p, k) => { p.used[k] = G.turnNo; };
const isT1 = () => G.turnNo === 1;
const actCap = p => p.atty === 'calvin' ? 2 : 1;

function ruleBlocks(k, v, s) {
  switch (k) {
    case 'minstd': return v < 5; case 'summ': return v > 4; case 'extreme': return v < 6;
    case 'even': return v % 2 === 1; case 'odd': return v % 2 === 0;
  }
  if (k.startsWith('mts')) return s === k[3];
  if (k.startsWith('ej')) return s !== k[2];
  return false;
}
function ruleIgnored(r, ig) {
  if (ig.ids.includes(r.c.id)) return true;
  const tg = D[r.c.k].tags;
  return (ig.value && tg.includes('VALUE')) || (ig.suit && tg.includes('SUIT'));
}
function fits(c, rules, ig) { if (!isN(c)) return false; const v = fv(c), s = fs(c); return rules.every(r => ruleIgnored(r, ig) || !ruleBlocks(r.c.k, v, s)); }
function curIg(p) { return G.cur === p.i ? { ids: G.tf.ignIds, value: G.tf.ignValue, suit: G.tf.ignSuit, single: G.tf.single } : { ids: [], value: false, suit: false, single: false }; }
function qtyNeed(p, rules, ig, handLen) {
  if (ig.single) return 1;
  let q = 1;
  for (const r of rules) {
    if (ruleIgnored(r, ig)) continue;
    if (r.c.k === 'bop') q = 2;
    if (r.c.k === 'disrep' && handLen > opp(p).hand.length) q = 2;
  }
  return q;
}
function legalInfo(p, o = {}) {
  const rules = o.rules || allRules(), ig = o.ig || curIg(p), hand = o.hand || p.hand;
  const cards = hand.filter(c => fits(c, rules, ig));
  const n = qtyNeed(p, rules, ig, hand.length);
  return { cards, n, ok: cards.length >= n };
}

// ---------- asking ----------
async function ask(pi, req) {
  const g0 = G;
  for (let tries = 0; ; tries++) {
    if (G !== g0 || G.over) throw ABORT;
    const p = G.players[pi];
    req.seq = ++G.seq;
    let resp;
    if (p.ctrl === 'ai') {
      if (HOOK.delay) await sleep(req.t === 'main' || req.t === 'play' ? HOOK.delay : Math.round(HOOK.delay * 0.5));
      if (G !== g0 || G.over) throw ABORT;
      resp = aiDecide(p, req);
    } else {
      const g = G;
      resp = await new Promise((res, rej) => { g.pending = { pi, req, res, rej }; HOOK.change(); });
      if (G !== g || G.over) throw ABORT;
      G.pending = null;
    }
    if (validResp(req, resp)) { HOOK.change(); return resp; }
    if (tries > 30) throw new Error('Too many invalid answers');
  }
}
function validResp(req, r) {
  if (!r || typeof r !== 'object') return false;
  switch (req.t) {
    case 'main':
      if (r.a === 'play' || (r.a === 'atty' && req.atty) || (r.a === 'amnesty' && req.amnesty)) return true;
      if (r.a === 'rule') return req.rules.includes(r.id);
      if (r.a === 'act') return req.acts.includes(r.id);
      return false;
    case 'play': case 'pick': {
      if (!Array.isArray(r.ids)) return false;
      const set = new Set(r.ids);
      if (set.size !== r.ids.length) return false;
      const allowed = req.t === 'play' ? req.ids : req.cards.map(x => x[0]);
      if (!r.ids.every(id => allowed.includes(id))) return false;
      return req.t === 'play' ? r.ids.length === req.n : (r.ids.length >= req.min && r.ids.length <= req.max);
    }
    case 'yn': return typeof r.v === 'boolean';
    case 'info': return true;
  }
  return false;
}
async function pickCards(p, list, min, max, why, title, mapper = cv) {
  min = Math.min(min, list.length); max = Math.min(max, list.length);
  if (max <= 0) return [];
  const r = await ask(p.i, { t: 'pick', why, title, cards: list.map(mapper), min, max });
  return r.ids.map(id => list.find(x => (x.c ? x.c.id : x.id) === id));
}
async function yesNo(p, why, title, yes = 'Yes', no = 'No') { return (await ask(p.i, { t: 'yn', why, title, yes, no })).v; }

// ---------- primitives ----------
function reduceN(n) { return (n > 1 && ruleActive('stay')) ? Math.max(1, n - 1) : n; }
async function drawN(p, n, noReduce) {
  if (!noReduce) n = reduceN(n);
  let got = 0;
  for (let i = 0; i < n; i++) {
    if (!p.deck.length) break;
    if (p.atty === 'solomon' && p.deck.length > 1 && notUsed(p, 'solomon')) {
      markUsed(p, 'solomon');
      if (await yesNo(p, 'solomon', 'Solomon Achebe: look at the top 3 cards of your deck and keep 1, instead of drawing blind?', 'Look at 3', 'Just draw')) {
        const top = p.deck.splice(0, 3);
        const [keep] = await pickCards(p, top, 1, 1, 'keep', 'Keep 1 card. The others go to the bottom of your deck.');
        p.hand.push(keep); top.filter(c => c !== keep).forEach(c => p.deck.push(c));
        got++; continue;
      }
    }
    p.hand.push(p.deck.shift()); got++;
  }
  if (got) L(`${p.nm} draws ${got} card${got > 1 ? 's' : ''}.`);
  return got;
}
async function discardCards(p, cards, forced) {
  if (!cards.length) return;
  for (const c of cards) { p.hand.splice(p.hand.indexOf(c), 1); p.disc.push(c); }
  L(`${p.nm} discards ${cards.map(cn).join(', ')}${forced ? '' : ''}.`);
  if (p.atty === 'eleanor' && notUsed(p, 'eleanor')) { markUsed(p, 'eleanor'); L('Eleanor Fairfax draws 1.'); await drawN(p, 1); }
}
async function payDiscard(p, n, title, exclude) {
  const pool = p.hand.filter(c => c !== exclude);
  if (!n || !pool.length) return;
  const cards = await pickCards(p, pool, n, n, 'discard', title);
  await discardCards(p, cards);
}
function removeRule(r, why) {
  const ow = G.players[r.o];
  const ix = ow.rules.indexOf(r); if (ix < 0) return;
  ow.rules.splice(ix, 1); ow.disc.push(r.c);
  L(`${D[r.c.k].n} leaves ${ow.nm}’s Rule Zone${why ? ' (' + why + ')' : ''}.`);
}
async function placeRule(p, c, keepDur, dur) {
  if (c.k.startsWith('ej')) for (const r of p.rules.filter(r => r.c.k.startsWith('ej'))) removeRule(r, 'one Exclusive Jurisdiction only');
  if (p.rules.length >= 4) {
    const [r] = await pickCards(p, p.rules, 1, 1, 'replace', `Your Rule Zone is full. Choose a Rule to replace with ${D[c.k].n}.`, rv);
    removeRule(r, 'replaced');
  }
  let d = keepDur ? dur : (D[c.k].d || null);
  if (!keepDur && d && p.atty === 'elaine') d += 1;
  p.rules.push({ c, d: d || null, prot: false, o: p.i });
  if (G.cur === p.i) G.tf.rulesMain++;
  if (ruleActive('expert') && notUsed(p, 'expert')) { markUsed(p, 'expert'); L('Expert Witness: 1 card.'); await drawN(p, 1); }
  if (opp(p).acts.some(a => a.c.k === 'sealed') && p.hand.length) { L('Sealed Verdict: a discard is owed.'); await payDiscard(p, 1, 'Sealed Verdict: discard 1 card.'); }
}
function lose(p, reason) { G.over = true; G.winner = 1 - p.i; G.reason = reason; L(reason); HOOK.change(); throw ABORT; }
function win(p, reason) { G.over = true; G.winner = p.i; G.reason = reason; L(reason); HOOK.change(); throw ABORT; }

function abortGame(winner, reason) {
  if (!G || G.over) return;
  G.over = true; G.winner = winner; G.reason = reason; L(reason);
  const pd = G.pending; G.pending = null;
  if (pd) pd.rej(ABORT);
  HOOK.change();
}
// ---------- legality of Main-phase moves ----------
function ruleBlock(p, c) {
  if (D[c.k].t !== 'rule') return 'Not a Rule card';
  if (opp(p).acts.some(a => a.c.k === 'gag')) return 'Gag Order: you cannot play Rules this turn';
  if (isT1() && G.tf.rulesMain >= 2) return 'First turn: at most 2 Rules';
  if (p.rules.some(r => r.c.k === c.k)) return 'You already have this Rule in play';
  return '';
}
function actionPre(p, c, extraCost = 0) {
  const o = opp(p), k = c.k;
  const left = p.hand.length - (p.hand.includes(c) ? 1 : 0) - extraCost;
  const ownRule = p.rules.length > 0;
  switch (k) {
    case 'sobj': return allRules().length ? '' : 'No active Rules to ignore';
    case 'recusal': case 'sealed': case 'sruling': return ownRule ? '' : 'You have no active Rules';
    case 'material': return !ownRule ? 'You have no active Rules' : (!G.pile.length ? 'The shared pile is empty' : '');
    case 'charref': return left < 1 ? 'Needs 1 other card to discard' : (!p.disc.some(x => D[x.k].t === 'rule') ? 'No Rule in your discard pile' : '');
    case 'overruled': return o.rules.some(r => r.d != null && r.d <= 2 && !r.prot) ? '' : 'No opposing Rule with duration 2 or less';
    case 'cease': return o.acts.some(a => a.ling) ? '' : 'No lingering Action to remove';
    case 'contempt': return left < 1 ? 'Needs 1 other card to discard' : (o.rules.some(r => !r.prot) ? '' : 'No opposing Rule to remove');
    case 'venue': return o.rules.some(r => !r.prot && !p.rules.some(x => x.c.k === r.c.k)) ? '' : 'No opposing Rule you can take';
    case 'mistrial': return allRules().length ? '' : 'No active Rules';
    case 'gag': case 'injunct': case 'dj': case 'subpoena': case 'retrial': return left < 1 ? 'Needs 1 other card to discard' : '';
    case 'appeal': return left < 2 ? 'Needs 2 other cards to discard' : (!p.disc.some(x => D[x.k].t === 'rule') ? 'No Rule in your discard pile' : '');
    case 'diligence': return p.deck.length ? '' : 'Your deck is empty';
  }
  return '';
}
function actionBlock(p, c) {
  const t = D[c.k].t;
  if (t !== 'action' && t !== 'split') return 'Not an Action card';
  if (isT1()) return 'First turn: no Actions';
  if (p.acts.length >= actCap(p)) return 'Your Action Zone is full';
  if (p.atty === 'calvin' && G.tf.actsMain >= 2) return 'Calvin: 2 Actions per Main Phase';
  return actionPre(p, c);
}
function attyOption(p) {
  if (p.atty === 'owen' && !p.owenUsed && allRules().length) return 'Owen: clear every Rule';
  if (p.atty === 'sebastian' && notUsed(p, 'seb') && opp(p).hand.length) return 'Sebastian: take a random card';
  if (p.atty === 'vera' && notUsed(p, 'vera') && p.rules.length && opp(p).disc.length) return 'Vera: raid their discard';
  return null;
}
function amnestyOption(p) { return ruleActive('amnesty') && !G.tf.ignSuit && p.hand.length > 0; }

// ---------- turn structure ----------
async function runGame() {
  try {
    for (const p of G.players) { p.hand.push(...p.deck.splice(0, 6)); }
    L(`${G.players[G.cur].nm} will open. Both players may mulligan.`);
    for (const p of [G.players[G.cur], G.players[1 - G.cur]]) await mulligan(p);
    L(`Court is in session. ${G.players[G.cur].nm} opens.`);
    while (!G.over) {
      await takeTurn(G.players[G.cur]);
      G.cur = 1 - G.cur;
    }
  } catch (e) {
    if (e !== ABORT) { console.error(e); L('Engine error: ' + (e && e.message)); G.over = true; G.reason = 'The game stopped because of an error.'; }
  }
  HOOK.change();
}
// Opening mulligan: shuffle up to 3 cards back into the deck, then draw that many (no draw effects apply).
async function mulligan(p) {
  const cards = await pickCards(p, p.hand, 0, 3, 'mulligan', 'Mulligan: choose up to 3 cards to shuffle back into your deck. You draw the same number. Confirm with nothing chosen to keep your hand.');
  if (!cards.length) { L(`${p.nm} keeps their hand.`); return; }
  for (const c of cards) { p.hand.splice(p.hand.indexOf(c), 1); p.deck.push(c); }
  shuffle(p.deck);
  p.hand.push(...p.deck.splice(0, cards.length));
  L(`${p.nm} mulligans ${cards.length} card${cards.length > 1 ? 's' : ''}.`);
}
async function takeTurn(p) {
  G.turnNo++; G.tf = freshTF(); G.phase = 'start';
  L(`— Turn ${G.turnNo}: ${p.nm} —`);
  for (const r of allRules().slice()) {
    if (r.d == null) continue;
    r.d -= 1;
    if (r.d <= 0) removeRule(r, 'expired');
  }
  for (const a of p.acts.filter(a => a.ling)) {
    p.acts.splice(p.acts.indexOf(a), 1); p.disc.push(a.c);
    if (a.c.k === 'sruling') p.rules.forEach(r => r.prot = false);
    L(`${D[a.c.k].n} lapses.`);
  }
  HOOK.change();
  let bonus = false;
  do {
    await mainPhase(p, bonus);
    bonus = await playPhase(p);
  } while (bonus);
  G.phase = 'end';
  if (!p.deck.length) win(p, `${p.nm}’s deck is empty at the End Phase. Case closed: ${p.nm} wins by Deck-Out.`);
  const floor = 6 + (p.atty === 'adrienne' ? 1 : 0) + (ruleActive('opendisc') ? 2 : 0);
  if (G.tf.plea && p.hand.length > floor) {
    const n = p.hand.length - floor;
    const cards = await pickCards(p, p.hand, n, n, 'bottom', `Plea Bargain: put ${n} card${n > 1 ? 's' : ''} on the bottom of your deck.`);
    for (const c of cards) { p.hand.splice(p.hand.indexOf(c), 1); p.deck.push(c); }
    L(`${p.nm} puts ${n} card${n > 1 ? 's' : ''} on the bottom of their deck.`);
  }
  if (p.hand.length < floor) await drawN(p, floor - p.hand.length);
  if (G.tf.closing || G.tf.gb) { L('Closing draw.'); await drawN(p, 2); }
  for (const a of p.acts.filter(a => !a.ling)) { p.acts.splice(p.acts.indexOf(a), 1); p.disc.push(a.c); }
  const o = opp(p);
  for (const a of o.acts.filter(a => a.mv)) { o.acts.splice(o.acts.indexOf(a), 1); o.disc.push(a.c); }
  HOOK.change();
}
async function mainPhase(p, bonus) {
  G.phase = 'main'; G.tf.rulesMain = 0; G.tf.actsMain = 0;
  if (bonus) L(`${p.nm} returns to the Main Phase.`);
  if (ruleActive('rtc') && notUsed(p, 'rtc')) { markUsed(p, 'rtc'); L('Right to Counsel.'); await drawN(p, 1); }
  for (let guard = 0; guard < 200; guard++) {
    const req = {
      t: 'main',
      rules: p.hand.filter(c => D[c.k].t === 'rule' && !ruleBlock(p, c)).map(c => c.id),
      acts: p.hand.filter(c => (D[c.k].t === 'action' || D[c.k].t === 'split') && !actionBlock(p, c)).map(c => c.id),
      atty: attyOption(p), amnesty: amnestyOption(p), no: {},
    };
    for (const c of p.hand) {
      const t = D[c.k].t;
      if (t === 'rule' && !req.rules.includes(c.id)) req.no[c.id] = ruleBlock(p, c);
      if ((t === 'action' || t === 'split') && !req.acts.includes(c.id)) req.no[c.id] = actionBlock(p, c);
    }
    const r = await ask(p.i, req);
    if (r.a === 'play') return;
    if (r.a === 'rule') {
      const c = p.hand.find(x => x.id === r.id);
      p.hand.splice(p.hand.indexOf(c), 1);
      L(`${p.nm} plays the Rule ${D[c.k].n}.`);
      await placeRule(p, c);
      await marcusCheck(opp(p));
    } else if (r.a === 'act') {
      const c = p.hand.find(x => x.id === r.id);
      p.hand.splice(p.hand.indexOf(c), 1);
      p.acts.push({ c, ling: !!D[c.k].ling, mv: false });
      G.tf.actsMain++;
      L(`${p.nm} plays the Action ${D[c.k].n}.`);
      await resolveAction(p, c);
      await marcusCheck(opp(p));
    } else if (r.a === 'amnesty') {
      await payDiscard(p, 1, 'Amnesty: discard 1 card to ignore all Suit Rules for your legal play this turn.');
      G.tf.ignSuit = true; L(`${p.nm} invokes Amnesty: Suit Rules are set aside for this turn’s play.`);
    } else if (r.a === 'atty') {
      await useAttorney(p);
    }
  }
}
async function playPhase(p) {
  G.phase = 'play';
  const li = legalInfo(p);
  if (!li.ok) lose(p, `${p.nm} has no legal play. Case closed: ${opp(p).nm} wins by Restriction.`);
  const r = await ask(p.i, { t: 'play', n: li.n, ids: li.cards.map(c => c.id) });
  const cards = r.ids.map(id => p.hand.find(c => c.id === id));
  for (const c of cards) { p.hand.splice(p.hand.indexOf(c), 1); G.pile.push(c); }
  L(`${p.nm} makes the legal play ${cards.map(c => fv(c) + SYM[fs(c)]).join(' + ')}.`);
  const low = cards.some(c => fv(c) <= 4), high = cards.some(c => fv(c) >= 5);
  if (ruleActive('goodb') && low && !G.tf.gb) { G.tf.gb = true; L('Good Behaviour: 2 extra cards at the End Phase.'); }
  const o = opp(p);
  if (p.atty === 'nadia' && notUsed(p, 'nadia') && p.hand.some(c => D[c.k].t === 'normal')) {
    markUsed(p, 'nadia');
    if (await yesNo(p, 'nadia', 'Nadia Osei: discard 1 Normal card to force your opponent to discard 1 Normal card?', 'Enforce', 'Skip')) {
      const mine = await pickCards(p, p.hand.filter(c => D[c.k].t === 'normal'), 1, 1, 'discard', 'Discard 1 Normal card.');
      await discardCards(p, mine);
      const theirs = o.hand.filter(c => D[c.k].t === 'normal');
      if (theirs.length) { const t = await pickCards(o, theirs, 1, 1, 'discard', 'Nadia Osei forces you to discard 1 Normal card.'); await discardCards(o, t, true); }
      else { L(`${o.nm} has no Normal cards and reveals their hand.`); await ask(p.i, { t: 'info', title: `${o.nm} has no Normal cards. Their hand:`, cards: o.hand.map(cv) }); }
    }
  }
  if (ruleActive('opensess') && p.hand.length) {
    const c = await pickCards(p, p.hand, 0, 1, 'opensess', 'Open Session: you may discard 1 card (leave empty to keep all).');
    if (c.length) await discardCards(p, c);
  }
  let bonus = false;
  if (G.tf.dj) {
    G.tf.dj = false;
    for (const a of p.acts.slice()) { p.acts.splice(p.acts.indexOf(a), 1); p.disc.push(a.c); if (a.c.k === 'sruling') p.rules.forEach(r => r.prot = false); }
    L('Double Jeopardy: Action Zone cleared, back to the Main Phase.');
    bonus = true;
  }
  if (ruleActive('compel') && high && notUsed(p, 'compel')) {
    markUsed(p, 'compel');
    if (await yesNo(p, 'compel', 'Compelling Evidence: draw 1 card and return to your Main Phase? You will have to make another legal play.', 'Draw & return', 'Decline')) {
      await drawN(p, 1); bonus = true;
    }
  }
  HOOK.change();
  return bonus;
}

async function useAttorney(p) {
  const o = opp(p);
  if (p.atty === 'owen' && !p.owenUsed) {
    p.owenUsed = true;
    for (const r of allRules().slice()) removeRule(r, 'Owen Calloway');
    L('Owen Calloway clears the bench of every Rule.');
  } else if (p.atty === 'sebastian' && notUsed(p, 'seb') && o.hand.length) {
    markUsed(p, 'seb');
    const c = o.hand[Math.floor(Math.random() * o.hand.length)];
    o.hand.splice(o.hand.indexOf(c), 1); p.hand.push(c);
    L(`Sebastian Voss takes a random card from ${o.nm}.`);
    const [g] = await pickCards(p, p.hand, 1, 1, 'give', `You took ${cn(c)}. Choose 1 card to give to ${o.nm}.`);
    p.hand.splice(p.hand.indexOf(g), 1); o.hand.push(g);
    L(`${p.nm} hands ${o.nm} a card.`);
  } else if (p.atty === 'vera' && notUsed(p, 'vera') && p.rules.length && o.disc.length) {
    markUsed(p, 'vera');
    const [r] = await pickCards(p, p.rules, 1, 1, 'ownremove', 'Vera Malone: remove 1 of your active Rules.', rv);
    removeRule(r, 'Vera Malone');
    const [c] = await pickCards(p, o.disc, 1, 1, 'take', `Take 1 card from ${o.nm}’s discard pile.`);
    o.disc.splice(o.disc.indexOf(c), 1); p.hand.push(c);
    L(`${p.nm} takes ${cn(c)} from ${o.nm}’s discard pile.`);
  }
}

async function marcusCheck(m) {
  if (G.over || m.atty !== 'marcus' || G.cur === m.i) return;
  if (m.used.marcus === G.turnNo || m.acts.length) return;
  const rebs = m.hand.filter(c => D[c.k].tags.includes('REBUTTAL') && !actionPre(m, c, 1));
  if (!rebs.length || m.hand.length < 2) return;
  if (!(await yesNo(m, 'marcus', `Marcus Vega: ${opp(m).nm} just played a card. Discard 1 card to play a Rebuttal now?`, 'Objection!', 'Let it go'))) return;
  m.used.marcus = G.turnNo;
  const [c] = await pickCards(m, rebs, 1, 1, 'marcuscard', 'Choose the Rebuttal to play.');
  await payDiscard(m, 1, 'Marcus Vega: discard 1 card to make your objection.', c);
  if (!m.hand.includes(c)) return;
  m.hand.splice(m.hand.indexOf(c), 1);
  m.acts.push({ c, ling: false, mv: true });
  L(`${m.nm} objects with ${D[c.k].n}!`);
  if (!actionPre(m, c)) await resolveAction(m, c);
}

async function resolveAction(p, c) {
  const o = opp(p), k = c.k;
  const ownRule = t => pickCards(p, p.rules, 1, 1, 'ownremove', t, rv);
  switch (k) {
    case 'sobj': {
      const [r] = await pickCards(p, allRules(), 1, 1, 'ignore', 'Sustained Objection: choose 1 Rule to ignore for your legal play this turn.', rv);
      G.tf.ignIds.push(r.c.id); L(`${D[r.c.k].n} is ignored for ${p.nm}’s play this turn.`); break;
    }
    case 'rfc': await drawN(p, 2); break;
    case 'recusal': { const [r] = await ownRule('Voluntary Recusal: remove 1 of your Rules.'); removeRule(r, 'recused'); await drawN(p, 3); break; }
    case 'expedite': G.tf.closing = true; L('Expedited Hearing: 2 extra cards at the End Phase.'); break;
    case 'charref': {
      await payDiscard(p, 1, 'Character Reference: discard 1 card.');
      const pool = p.disc.filter(x => D[x.k].t === 'rule');
      const [r] = await pickCards(p, pool, 1, 1, 'retrieve', 'Return 1 Rule from your discard pile to your hand.');
      if (r) { p.disc.splice(p.disc.indexOf(r), 1); p.hand.push(r); L(`${p.nm} retrieves ${D[r.k].n}.`); }
      break;
    }
    case 'procimm': G.tf.ignValue = true; L('Procedural Immunity: Value Rules are ignored for this play.'); break;
    case 'conddis': await drawN(p, p.rules.length < o.rules.length ? 3 : 1); break;
    case 'mitig': G.tf.single = true; L('Mitigating Circumstances: this play needs only 1 Normal card.'); break;
    case 'discretion': if (p.rules.length <= 2) await drawN(p, 3); else L('Counsel’s Discretion: too many Rules in play, no draw.'); break;
    case 'plea': {
      const rs = await pickCards(p, p.rules, 0, 3, 'ownremove', 'Plea Bargain: remove up to 3 of your Rules (draw 2 for each).', rv);
      rs.forEach(r => removeRule(r, 'plea'));
      if (rs.length) await drawN(p, rs.length * 2);
      G.tf.plea = true; break;
    }
    case 'overruled': {
      const pool = o.rules.filter(r => r.d != null && r.d <= 2 && !r.prot);
      const [r] = await pickCards(p, pool, 1, 1, 'oppremove', 'Overruled: remove an opposing Rule with duration 2 or less.', rv);
      if (r) removeRule(r, 'Overruled'); break;
    }
    case 'cease': {
      const pool = o.acts.filter(a => a.ling);
      const [a] = await pickCards(p, pool.map(a => a.c), 1, 1, 'oppact', 'Cease and Desist: remove a lingering Action.');
      if (a) { const x = o.acts.find(y => y.c === a); o.acts.splice(o.acts.indexOf(x), 1); o.disc.push(a); if (a.k === 'sruling') o.rules.forEach(r => r.prot = false); L(`${D[a.k].n} is struck down.`); }
      break;
    }
    case 'material': {
      const [r] = await ownRule('Material Evidence: remove 1 of your Rules.'); removeRule(r, 'Material Evidence');
      const top = G.pile.slice(-3).reverse();
      const [t] = await pickCards(p, top, 1, 1, 'take', 'Take 1 card from the top of the shared play pile.');
      if (t) { G.pile.splice(G.pile.indexOf(t), 1); p.hand.push(t); L(`${p.nm} takes ${cn(t)} from the shared pile.`); }
      break;
    }
    case 'diligence': {
      const top = p.deck.splice(0, 5);
      const got = await pickCards(p, top, 0, 1, 'keep', 'Due Diligence: you may add 1 card to your hand. The rest go to the bottom of your deck.');
      for (const x of top) (got.includes(x) ? p.hand : p.deck).push(x);
      L(got.length ? `${p.nm} adds a card from Due Diligence.` : `${p.nm} keeps nothing from Due Diligence.`);
      break;
    }
    case 'contempt': {
      await payDiscard(p, 1, 'Contempt of Court: discard 1 card.');
      const [r] = await pickCards(p, o.rules.filter(r => !r.prot), 1, 1, 'oppremove', 'Remove 1 opposing Rule.', rv);
      if (r) removeRule(r, 'Contempt of Court'); break;
    }
    case 'mistrial': {
      if (p.rules.length) { const [r] = await ownRule('Mistrial: remove 1 of your own Rules.'); removeRule(r, 'Mistrial'); }
      const pool = o.rules.filter(r => !r.prot);
      if (pool.length) { const [r] = await pickCards(o, pool, 1, 1, 'ownremove', 'Mistrial: remove 1 of your own Rules.', rv); removeRule(r, 'Mistrial'); }
      break;
    }
    case 'venue': {
      const pool = o.rules.filter(r => !r.prot && !p.rules.some(x => x.c.k === r.c.k));
      const [r] = await pickCards(p, pool, 1, 1, 'venue', 'Change of Venue: take 1 opposing Rule into your Rule Zone.', rv);
      if (r) {
        o.rules.splice(o.rules.indexOf(r), 1);
        L(`${D[r.c.k].n} moves to ${p.nm}’s Rule Zone.`);
        await placeRule(p, r.c, true, r.d);
      }
      break;
    }
    case 'gag': await payDiscard(p, 1, 'Gag Order: discard 1 card.'); L(`${o.nm} cannot play Rules until ${p.nm}’s next turn.`); break;
    case 'appeal': {
      await payDiscard(p, 2, 'Appeal: discard 2 cards.');
      const rs = await pickCards(p, p.disc.filter(x => D[x.k].t === 'rule'), 0, 2, 'retrieve', 'Return up to 2 Rules from your discard pile to your hand.');
      rs.forEach(x => { p.disc.splice(p.disc.indexOf(x), 1); p.hand.push(x); });
      if (rs.length) L(`${p.nm} retrieves ${rs.map(cn).join(', ')}.`); break;
    }
    case 'retrial': {
      await payDiscard(p, 1, 'Retrial: discard 1 card.');
      const rs = await pickCards(p, p.disc.filter(x => D[x.k].t !== 'normal' && x !== c), 0, 4, 'retrial', 'Put up to 4 Rule or Action cards from your discard pile on the bottom of your deck.');
      rs.forEach(x => { p.disc.splice(p.disc.indexOf(x), 1); p.deck.push(x); });
      L(`${p.nm} shuffles ${rs.length} card${rs.length === 1 ? '' : 's'} back under their deck.`); break;
    }
    case 'injunct': {
      await payDiscard(p, 1, 'Temporary Injunction: discard 1 card.');
      const n = Math.min(2, o.hand.length);
      if (n) { const cs = await pickCards(o, o.hand, n, n, 'discard', `Temporary Injunction: discard ${n} card${n > 1 ? 's' : ''} of your choice.`); await discardCards(o, cs, true); }
      break;
    }
    case 'dj': await payDiscard(p, 1, 'Double Jeopardy: discard 1 card.'); G.tf.dj = true; L('Double Jeopardy: a second legal play will follow.'); break;
    case 'sealed': { const [r] = await ownRule('Sealed Verdict: remove 1 of your Rules.'); removeRule(r, 'Sealed Verdict'); L(`Until ${p.nm}’s next turn, ${o.nm} must discard 1 card per Rule played.`); break; }
    case 'sruling': {
      const [r] = await pickCards(p, p.rules, 1, 1, 'protect', 'Sustained Ruling: choose 1 of your Rules to protect from Rebuttals.', rv);
      r.prot = true; L(`${D[r.c.k].n} is protected from Rebuttals.`); break;
    }
    case 'subpoena': {
      await payDiscard(p, 1, 'Subpoena: discard 1 card.');
      const [x] = await pickCards(p, o.hand, 1, 1, 'subpoena', `${o.nm}’s hand. Choose 1 card for them to discard.`);
      if (x) await discardCards(o, [x], true); break;
    }
    case 'fulldisc': {
      const n = p.hand.length;
      p.deck.push(...p.hand.splice(0)); L(`${p.nm} puts ${n} cards under their deck.`);
      if (n) await drawN(p, n); break;
    }
  }
  HOOK.change();
}

// ---------- AI ----------
function keepVal(c, p) {
  const t = D[c.k].t;
  if (t === 'normal') { const li = legalInfo(p); return 1 + (li.cards.some(x => x.id === c.id) ? 0.6 : 0) + Math.abs(fv(c) - 4.5) * 0.05; }
  if (t === 'split') return 2.6;
  if (t === 'rule') return p.atty === 'calvin' ? 0.5 : 2.2;
  return 2.4;
}
function harmTo(p, r) { // how badly rule r restricts player p's hand
  if (D[r.c.k].tags.includes('QUANTITY')) return 2;
  return p.hand.filter(c => isN(c) && ruleBlocks(r.c.k, fv(c), fs(c))).length * 0.6 + (D[r.c.k].tags.includes('RESTRICTION') ? 0.5 : 0);
}
function aiLegalWith(p, mod) {
  let rules = allRules().filter(r => !(mod.remove || []).includes(r));
  if (mod.add) rules = rules.concat([{ c: mod.add, d: 1, o: p.i, prot: false }]);
  const ig = curIg(p);
  const ig2 = { ids: ig.ids.concat(mod.ignIds || []), value: ig.value || !!mod.value, suit: ig.suit || !!mod.suit, single: ig.single || !!mod.single };
  const hand = p.hand.filter(c => !(mod.without || []).includes(c));
  const cards = hand.filter(c => fits(c, rules, ig2));
  const n = qtyNeed(p, rules, ig2, hand.length);
  return { ok: cards.length >= n, spare: cards.length - n };
}
function aiMain(p, req) {
  const o = opp(p);
  const cands = [];
  const now = aiLegalWith(p, {});
  for (const id of req.rules) {
    const c = p.hand.find(x => x.id === id), k = c.k, tg = D[k].tags;
    const after = aiLegalWith(p, { add: c, without: [c] });
    if (!after.ok) continue;
    let s = 0;
    if (tg.includes('RESTRICTION')) {
      s = 2 + (o.hand.length <= 5 ? 1.5 : 0) + (o.hand.length <= 3 ? 1.5 : 0);
      if (after.spare < 1) s -= 1.5;
      if (k === 'disrep' && p.hand.length - 1 > o.hand.length) s = 0;
    } else s = { rtc: 3, expert: 2.4, goodb: 2.6, compel: 2.4, opensess: 2.2, opendisc: 3, stay: 0.6, amnesty: 0.8 }[k] || 1;
    if (p.rules.length >= 4) s -= 1.6;
    cands.push({ s, r: { a: 'rule', id } });
  }
  for (const id of req.acts) {
    const c = p.hand.find(x => x.id === id), k = c.k;
    const without = aiLegalWith(p, { without: [c] });
    let s = 0;
    const fix = m => { const a = aiLegalWith(p, Object.assign({ without: [c] }, m)); return !now.ok && a.ok ? 6 : 0; };
    switch (k) {
      case 'procimm': s = fix({ value: true }); break;
      case 'mitig': s = fix({ single: true }); break;
      case 'sobj': { let best = 0; for (const r of allRules()) best = Math.max(best, fix({ ignIds: [r.c.id] })); s = best; break; }
      case 'contempt': case 'overruled': case 'venue': {
        const pool = o.rules.filter(r => !r.prot && (k !== 'overruled' || (r.d != null && r.d <= 2)));
        let best = 0; for (const r of pool) best = Math.max(best, fix({ remove: [r] }) || harmTo(p, r));
        s = best > 0 ? 1.2 + best : 0; break;
      }
      case 'recusal': case 'plea': { let best = 0; for (const r of p.rules) best = Math.max(best, fix({ remove: [r] })); s = best || (k === 'recusal' ? 2.6 : (p.rules.length >= 2 ? 2.2 : 0)); break; }
      case 'rfc': s = 2.8; break;
      case 'discretion': s = p.rules.length <= 2 ? 3 : 0; break;
      case 'conddis': s = p.rules.length < o.rules.length ? 3 : 1.4; break;
      case 'expedite': s = 2.5; break;
      case 'diligence': s = 1.6; break;
      case 'injunct': case 'subpoena': s = o.hand.length <= 6 ? 2.4 : 1.6; break;
      case 'gag': s = o.hand.length >= 3 ? 2 : 1; break;
      case 'dj': s = without.spare >= 2 ? 2.6 : 0; break;
      case 'mistrial': s = o.rules.length > p.rules.length ? 2.2 : 0; break;
      case 'charref': case 'appeal': s = 1.3; break;
      case 'retrial': s = 0.5; break;
      case 'fulldisc': s = now.ok ? 0.4 : 1.5; break;
      case 'material': s = 1.2; break;
      case 'sealed': s = 1; break;
      case 'sruling': s = p.rules.some(r => D[r.c.k].tags.includes('RESTRICTION')) ? 1.6 : 0; break;
      case 'cease': s = 2.2; break;
    }
    if (s < 6 && !without.ok && now.ok) s = 0; // don't spend the only legal card
    if (D[k].t === 'split' && s < 6) s -= 0.4;
    cands.push({ s, r: { a: 'act', id } });
  }
  if (req.atty) {
    let s = 0;
    if (p.atty === 'sebastian') s = 2.2;
    if (p.atty === 'vera') s = p.rules.some(r => r.d === 1) ? 2.4 : 1.2;
    if (p.atty === 'owen') { const a = aiLegalWith(p, { remove: allRules() }); s = (!now.ok && a.ok) ? 7 : (o.rules.length >= 3 && p.rules.length <= 1 ? 2.5 : 0); }
    cands.push({ s, r: { a: 'atty' } });
  }
  if (req.amnesty && !now.ok && aiLegalWith(p, { suit: true }).ok) cands.push({ s: 6, r: { a: 'amnesty' } });
  cands.sort((a, b) => b.s - a.s);
  if (cands.length && cands[0].s >= 1.9) return cands[0].r;
  return { a: 'play' };
}
function aiPlay(p, req) {
  const cards = req.ids.map(id => p.hand.find(c => c.id === id));
  const cg = ruleActive('compel'), gb = ruleActive('goodb');
  const sc = c => (D[c.k].t === 'split' ? -3 : 0) + (cg && fv(c) >= 5 ? 1 : 0) + (gb && fv(c) <= 4 ? 1 : 0) + Math.random() * 0.3;
  cards.sort((a, b) => sc(b) - sc(a));
  return { ids: cards.slice(0, req.n).map(c => c.id) };
}
function findCard(id) {
  for (const pl of G.players) for (const z of [pl.hand, pl.deck, pl.disc]) { const c = z.find(x => x.id === id); if (c) return c; }
  for (const pl of G.players) for (const r of pl.rules) if (r.c.id === id) return r.c;
  return G.pile.find(x => x.id === id);
}
function aiPick(p, req) {
  const items = req.cards.map(x => ({ x, c: findCard(x[0]) || { id: x[0], k: x[1] } }));
  const ruleOf = id => allRules().find(r => r.c.id === id);
  let score;
  switch (req.why) {
    case 'discard': case 'bottom': case 'give': case 'opensess':
      score = it => -keepVal(it.c, p); break;
    case 'replace': case 'ownremove':
      score = it => { const r = ruleOf(it.x[0]); return r ? harmTo(p, r) - (r.d == null ? 3 : r.d) * 0.4 : 0; }; break;
    case 'oppremove': case 'venue':
      score = it => { const r = ruleOf(it.x[0]); return r ? harmTo(p, r) + (r.d == null ? 1 : 0) : 0; }; break;
    case 'ignore':
      score = it => { const r = ruleOf(it.x[0]); return r ? harmTo(p, r) : 0; }; break;
    case 'protect':
      score = it => { const r = ruleOf(it.x[0]); return r ? (D[r.c.k].tags.includes('RESTRICTION') ? 2 : 0) + (r.d == null ? 1 : r.d * 0.2) : 0; }; break;
    case 'subpoena': score = it => keepVal(it.c, opp(p)); break;
    case 'retrial': score = () => -1; break;
    default: score = it => keepVal(it.c, p);
  }
  items.sort((a, b) => score(b) - score(a));
  let n = req.max;
  if (req.why === 'mulligan') { // keep a mix: throw back extra Normal cards when the hand has fewer than 2 Rule/Action cards
    const nn = p.hand.filter(c => D[c.k].t !== 'normal').length;
    const extraNormals = p.hand.length - nn - 4;
    const ix = p.hand.filter(c => D[c.k].t === 'normal').sort((a, b) => Math.abs(fv(a) - 4.5) - Math.abs(fv(b) - 4.5)).slice(0, nn < 2 ? Math.max(0, Math.min(3, extraNormals)) : 0).map(c => c.id);
    return { ids: ix };
  }
  if (req.why === 'opensess' || req.why === 'retrial') n = req.why === 'opensess' ? (keepVal(items[0].c, p) < 1.4 ? 1 : 0) : 0;
  if (req.why === 'ownremove' && req.min === 0) n = items.filter(it => { const r = ruleOf(it.x[0]); return r && r.d != null && r.d <= 2; }).length; // plea
  n = Math.max(req.min, Math.min(req.max, n));
  return { ids: items.slice(0, n).map(it => it.x[0]) };
}
function aiDecide(p, req) {
  switch (req.t) {
    case 'main': return aiMain(p, req);
    case 'play': return aiPlay(p, req);
    case 'pick': return aiPick(p, req);
    case 'yn':
      if (req.why === 'compel') { const li = legalInfo(p); return { v: li.cards.length >= li.n + 1 }; }
      if (req.why === 'nadia') return { v: p.hand.filter(c => D[c.k].t === 'normal').length >= 3 };
      return { v: true };
    case 'info': return { ok: 1 };
  }
}

// ---------- view projection ----------
const CHIP = { minstd: '≥ 5', summ: '≤ 4', extreme: '≥ 6', even: 'Even only', odd: 'Odd only', bop: '2 cards', disrep: '2 cards if your hand is larger' };
function chipFor(k) { if (CHIP[k]) return CHIP[k]; if (k.startsWith('mts')) return 'No ' + SYM[k[3]]; if (k.startsWith('ej')) return SYM[k[2]] + ' only'; return null; }
function viewFor(pi, logN = 60) {
  const me = G.players[pi], cur = G.players[G.cur];
  const ig = curIg(cur);
  const chips = [];
  for (const r of allRules()) { const t = chipFor(r.c.k); if (t) chips.push([t, ruleIgnored(r, ig) ? 1 : 0]); }
  if (G.tf.single && chips.some(c => c[0].includes('2 cards'))) chips.forEach(c => { if (c[0].includes('2 cards')) c[1] = 1; });
  const pv = p => ({
    nm: p.nm, at: p.atty, hc: p.hand.length, dc: p.deck.length,
    h: p.i === pi ? p.hand.map(cv) : null,
    r: p.rules.map(rv), a: p.acts.map(a => [a.c.id, a.c.k, a.ling ? 1 : 0, a.mv ? 1 : 0]),
    dz: p.disc.length, dt: p.disc.slice(-12).map(cv), ow: p.owenUsed ? 1 : 0,
  });
  let fit = null, need = 0, legalNow = null;
  if (G.cur === pi && !G.over) { const li = legalInfo(me); fit = li.cards.map(c => c.id); need = li.n; legalNow = li.ok; }
  const pend = G.pending;
  return {
    v: 2, me: pi, cur: G.cur, turn: G.turnNo, ph: G.phase, over: G.over ? 1 : 0, win: G.winner, why: G.reason,
    p: [pv(G.players[0]), pv(G.players[1])],
    pile: G.pile.slice(-3).map(cv), pc: G.pile.length,
    chips, fit, need, ok: legalNow,
    tf: { v: G.tf.ignValue ? 1 : 0, s: G.tf.ignSuit ? 1 : 0, q: G.tf.single ? 1 : 0, dj: G.tf.dj ? 1 : 0, cl: (G.tf.closing || G.tf.gb) ? 1 : 0, ig: G.tf.ignIds.slice() },
    log: G.log.slice(-logN),
    req: pend && pend.pi === pi ? pend.req : null,
    wait: pend && pend.pi !== pi ? pend.pi : -1,
  };
}
if (typeof module !== 'undefined') module.exports = { D, ATT, PRESETS, NONNORMAL, deckCheck, newGame, runGame, viewFor, HOOK, get G() { return G; } };
