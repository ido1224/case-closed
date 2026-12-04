// Language check: English and Hebrew have the same keys; every card, attorney and deck has Hebrew;
// every key the code uses exists; and N computer-vs-computer games format every log line, question,
// button, block reason, chip and ending in both languages without a missing key.
//   node test/i18n.js 300
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const N = +process.argv[2] || 300;
const problems = [];
const ctx = { console, setTimeout, Promise, problems, N };
vm.createContext(ctx);
vm.runInContext(src('engine.js') + '\n' + src('i18n.js') + `
HOOK.delay = 0;
const bad = (where, text, lang) => {
  if (typeof text !== 'string' || !text || /undefined|NaN|\\[object|^[a-z]+\\.[A-Za-z0-9]+$/.test(text)) problems.push(lang + ' ' + where + ': ' + JSON.stringify(text));
};
function check(where, m) {
  if (m == null || m === '') return;
  for (const l of ['en', 'he']) { LANG = l; bad(where, fmt(m), l); }
  LANG = 'en';
}
// 1. the same keys in both languages
for (const k of Object.keys(EN)) if (!(k in HE)) problems.push('Hebrew is missing ' + k);
for (const k of Object.keys(HE)) if (!(k in EN)) problems.push('English is missing ' + k);
for (const k of NONNORMAL) if (!CARD_HE[k]) problems.push('no Hebrew for card ' + k);
for (const a of Object.keys(ATT)) if (!ATT_HE[a]) problems.push('no Hebrew for attorney ' + a);
for (const p of Object.keys(PRESETS)) if (!PRESET_HE[p]) problems.push('no Hebrew for deck ' + p);
// 2. games
const _ai = aiDecide;
aiDecide = (p, req) => {
  check('title', req.title); check('atty', req.atty);
  if (req.t === 'yn') { check('yes', req.yes); check('no', req.no); }  // the buttons
  if (req.t === 'main') for (const id in req.no) check('block', req.no[id]);  // why a card can't be played
  return _ai(p, req);
};
(async () => {
  const atts = Object.keys(ATT), presets = Object.keys(PRESETS);
  for (let g = 0; g < N; g++) {
    const ps = [0, 1].map(i => { const at = atts[(g * 3 + i * 5) % atts.length]; return { nm: i ? 'Ido' : 'עידו', atty: at, counts: at === 'calvin' ? PRESETS.veteran.c : PRESETS[presets[(g + i) % 3]].c, ctrl: 'ai' }; });
    newGame({ players: ps });
    let seen = 0;
    HOOK.change = () => {
      for (; seen < G.log.length; seen++) check('log', G.log[seen]);
      if (G.players[0].hand.length) for (const c of viewFor(0, 1).chips) check('chip', c[0]);
    };
    await runGame();
    check('reason', G.reason);
    if (!Array.isArray(G.reason)) problems.push('reason is not a message: ' + JSON.stringify(G.reason));
  }
  // deck errors and the page's other messages
  for (const e of deckCheck('calvin', { minstd: 4 }).errs.concat(deckCheck('elaine', {}).errs)) check('deck', e);
  check('concede', M('end.concede', 'עידו', 'Dana')); check('abandoned', M('end.abandoned'));
  console.log(problems.length ? problems.slice(0, 20).join('\\n') + '\\n' + problems.length + ' problem(s)' : 'i18n ok: ' + Object.keys(EN).length + ' keys in both languages, ' + N + ' games formatted in English and Hebrew');
  if (problems.length) process.exitCode = 1;
})();
`, ctx);
ctx.process = process;
// 3. every key the code names exists
const used = new Set();
for (const f of ['engine.js', 'ui.js']) for (const m of src(f).matchAll(/\b(?:M|t)\('([a-z]+\.[A-Za-z0-9]+)'/g)) used.add(m[1]);
for (const m of src('engine.js').matchAll(/M\(got\.length \? '([^']+)' : '([^']+)'/g)) { used.add(m[1]); used.add(m[2]); }
const EN = vm.runInContext('EN', ctx), HE = vm.runInContext('HE', ctx);
for (const k of used) { if (!(k in EN)) problems.push('used but not in English: ' + k); if (!(k in HE)) problems.push('used but not in Hebrew: ' + k); }
