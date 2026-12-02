const E = require('../src/engine.js'); E.HOOK.delay=0;
const atts=Object.keys(E.ATT);
(async()=>{ let maxV=0, bad=0; const byAtt={};
 for(let g=0;g<300;g++){
  const ps=[0,1].map(i=>{const atty=atts[(g*2+i)%atts.length]; return {nm:'Player'+i,atty,counts: atty==='calvin'?E.PRESETS.veteran.c:E.PRESETS[['balanced','lockdown','speed'][(g+i)%3]].c, ctrl:'ai'};});
  E.newGame({players:ps}); const G=E.G; const total=G.players.reduce((a,p)=>a+p.deck.length,0);
  E.HOOK.change=()=>{ const G=E.G; if(G.phase!=="start") return; const n=G.players.reduce((a,p)=>a+p.deck.length+p.hand.length+p.disc.length+p.rules.length+p.acts.length,0)+G.pile.length; if(n!==total){bad++; if(bad<3) console.log('card count',n,total,G.log.slice(-4));}
    const ids=new Set(); for(const p of G.players) for(const z of [p.deck,p.hand,p.disc,p.rules.map(r=>r.c),p.acts.map(a=>a.c)]) z.forEach(c=>ids.add(c.id)); G.pile.forEach(c=>ids.add(c.id)); if(ids.size!==total){bad++;}
    for(const p of G.players){ if(p.rules.length>4) {bad++; console.log('rule cap');} if(p.acts.length>(p.atty==='calvin'?2:1)+(p.acts.some(a=>a.mv)?0:0)) {bad++; console.log('act cap',p.atty,p.acts.map(a=>a.c.k));} }
    const v=JSON.stringify(E.viewFor(1,8)).length; if(v>maxV) maxV=v; };
  await E.runGame();
  for(const p of G.players){ byAtt[p.atty]=byAtt[p.atty]||[0,0]; byAtt[p.atty][1]++; if(G.winner===p.i) byAtt[p.atty][0]++; }
 }
 console.log('bad',bad,'maxView',maxV); console.log(Object.entries(byAtt).map(([k,[w,n]])=>k+' '+Math.round(100*w/n)+'%').join(', '));
})();
