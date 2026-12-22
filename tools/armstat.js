globalThis.self=globalThis;// Weapon table. node armstat.js [fights per row] [seed] [weapons comma list] [foe weapon]
// For each weapon: a veteran with it fights a swordsman of each rank (recruit, veteran, legend armour).
// Prints win rate, seconds, the wounds HE makes by look (v), limbs and heads off, his top moves, his blade error, and Arms.stat counters.
const fs=require('fs');const ex=f=>!(process.env.SKIP||'').split(',').includes(f)&&fs.existsSync(__dirname+'/../web/'+f+'.js')?fs.readFileSync(__dirname+'/../web/'+f+'.js','utf8'):'';
(0,eval)(['body','lore','lore2','fight','moves2','ranks','ranks_green','ranks_master','ranks_gift','band','orders','field','ranged','ranged2','gait','weight','defense','clash','arms','fx','react','brain','impact','scrape','press','crowd','cloth','poise','marks','wounds','blood','wreck','fury','arms_blades','arms_blunt','arms_axes','arms_spear','life','strike','motion','binds','feel','tactics','solid','contact'].map(ex).join('\n')+';globalThis.Fight=Fight;globalThis.Body=Body;');
const F=Fight,B=Body,N=+process.argv[2]||16,WS=(process.argv[4]||'w_sword,w_long,w_falch,w_great,w_axe,w_pole,w_mace,w_club,w_maul,w_spear').split(','),FOE=process.argv[5]||'w_sword';
F.reset(+process.argv[3]||5);F.gore=2;let nan=0,sev=0,heads=0,cur=null;
const oS=F.hooks.sever;F.hooks.sever=(m,j,...r)=>{if(cur&&m!==cur){if(j===2)heads++;else sev++}return oS?oS(m,j,...r):undefined};
for(const w of WS){for(const rb of[0,1,2]){let T=0,win=0;const V={},mv={},err=[],st0=JSON.stringify(self.Arms&&Arms.stat||{});sev=heads=0;
  for(let n=0;n<N;n++){F.reset();F.mode='duel';const a=F.man({...F.roll(1,{gift:null,w}),t:0,x:-1.6,y:0,h:0,stay:.1}),b=F.man({...F.roll(rb,{gift:null,w:FOE}),t:1,x:1.6,y:0,h:Math.PI,stay:.1});cur=a;F.pair(a,b,{free:1});const seen=new Set();let i=0;
    for(;i<60*180&&!a.dead&&!b.dead;i++){F.step(1/60);const c=a.clip;if(c&&!seen.has(c)){seen.add(c);if(c.con&&!c.guarding)mv[c.name]=(mv[c.name]||0)+1}
      if(c&&c.con&&c.con.k==='weapon'&&c.t>=c.Ti&&c.t<c.Ti+1/60){const p=B.world(a,14,0,c.con.r,0),C=c.con.C;err.push(Math.hypot(p[0]-C[0],p[1]-C[1],p[2]-C[2]))}
      for(const m of[a,b])for(const v of m.M)if(!(Math.abs(v)<500)){nan++;break}}
    T+=i/60;if(b.dead&&!a.dead)win++;for(const x of b.wnd||[])if(x.a===a)V[x.v||x.k]=(V[x.v||x.k]||0)+1}
  err.sort((x,y)=>x-y);const top=Object.entries(mv).sort((x,y)=>y[1]-x[1]).slice(0,7).map(([k,v])=>k+' '+v).join(', ');
  const st1=self.Arms&&Arms.stat?JSON.stringify(Arms.stat):'{}';
  console.log(`${w.padEnd(8)} v ${['recruit','veteran','legend '][rb]}: won ${win}/${N}, ${(T/N).toFixed(1)}s, wounds ${JSON.stringify(V)}, limbs ${sev}, heads ${heads}, err med ${(err[err.length>>1]*100||0).toFixed(1)} 90% ${(err[err.length*.9|0]*100||0).toFixed(1)}cm | ${top}${st1!==st0?' | stat '+st1:''}`)}}
console.log('bad',nan);
