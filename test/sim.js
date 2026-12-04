const E = require('../src/engine.js');
E.HOOK.delay = 0;
const atts = Object.keys(E.ATT), presets = Object.keys(E.PRESETS);
// random deck generator too
function randDeck(atty){ const c={}; const pool=E.NONNORMAL.filter(k=>atty!=='calvin'||E.D[k].t!=='rule'); const n=8+Math.floor(Math.random()*21); let t=0; while(t<n){const k=pool[Math.floor(Math.random()*pool.length)]; if((c[k]|0)<3){c[k]=(c[k]|0)+1;t++;}} return c; }
(async()=>{
  const stats={deck:0,restr:0,err:0,turns:0}; const N=+process.argv[2]||300; const errs=[];
  for(let g=0;g<N;g++){
    const ps=[0,1].map(i=>{const atty=atts[Math.floor(Math.random()*atts.length)]; let counts;
      if(Math.random()<0.5){ counts = atty==='calvin'? E.PRESETS.veteran.c : E.PRESETS[presets[Math.floor(Math.random()*3)]].c; } else counts=randDeck(atty);
      const chk=E.deckCheck(atty,counts); if(chk.errs.length) throw new Error('bad deck '+chk.errs);
      return {nm:'P'+i,atty,counts,ctrl:'ai'};});
    E.newGame({players:ps});
    let views=0; E.HOOK.change=()=>{ views++; if(views%7===0){ const v=E.viewFor(1,8); const s=JSON.stringify(v).length; if(s>stats.maxView|0) stats.maxView=s; } };
    await E.runGame();
    const G=E.G;
    if(G.reason[0]==='end.deckout') stats.deck++; else if(G.reason[0]==='end.restriction') stats.restr++; else {stats.err++; errs.push(JSON.stringify(G.log.slice(-6)));}
    stats.turns+=G.turnNo;
    if(G.turnNo>400) errs.push('long game');
  }
  stats.avgTurns=(stats.turns/N).toFixed(1);
  console.log(stats); console.log(errs.slice(0,5).join('\n'));
})();
