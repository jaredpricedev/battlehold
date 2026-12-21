globalThis.self=globalThis;// Duel stats by rank pair. node simx.js [fights] [seed]
// Prints for each pair: seconds per fight, blade/shield contacts per fight, blows per minute, clip kinds, contact accuracy, bad numbers.
const fs=require('fs');const ex=f=>!(process.env.SKIP||'').split(',').includes(f)&&fs.existsSync(__dirname+'/../web/'+f+'.js')?fs.readFileSync(__dirname+'/../web/'+f+'.js','utf8'):'';
(0,eval)(['body','lore','lore2','fight','moves2','ranks','ranks_green','ranks_master','ranks_gift','band','orders','field','ranged','ranged2','gait','weight','defense','clash','arms','fx','react','brain','impact','scrape','press','crowd','cloth','poise','marks','wounds','blood','wreck','fury','arms_blades','arms_blunt','arms_axes','arms_spear','life'].map(ex).join('\n')+';globalThis.Fight=Fight;globalThis.Body=Body;');
const F=Fight,B=Body,N=+process.argv[2]||40;F.reset(+process.argv[3]||5);let nan=0;
let contacts=0,blows=0;const oc=F.PLUG.clash;F.PLUG.clash=(...a)=>{contacts++;oc&&oc(...a)};
for(const[ra,rb]of[[2,2],[2,1],[1,1],[0,0],[2,0]]){let T=0,K=0,Bl=0,ends=0;const names=new Set(),err=[];contacts=0;
  for(let n=0;n<N;n++){F.reset();F.mode='duel';const a=F.man({...F.roll(ra,{gift:null}),t:0,x:-1.6,y:0,h:0,stay:.1}),b=F.man({...F.roll(rb,{gift:null}),t:1,x:1.6,y:0,h:Math.PI,stay:.1});F.pair(a,b,{free:1});const seen=new Set();let i=0;
    for(;i<60*180&&!a.dead&&!b.dead;i++){F.step(1/60);for(const m of[a,b]){const c=m.clip;if(c&&!seen.has(c)){seen.add(c);names.add(c.name);if(c.con&&c.Ti<1e8&&!c.guarding&&c.name!=='parry'&&c.name!=='block'&&c.name!=='catch')blows++}
      if(c&&c.con&&c.con.k==='weapon'&&c.t>=c.Ti&&c.t<c.Ti+1/60){const p=B.world(m,14,0,c.con.r,0),C=c.con.C;{const e=Math.hypot(p[0]-C[0],p[1]-C[1],p[2]-C[2]);err.push(e);if(e>.09)(globalThis.BIG??={})[c.name]=(BIG[c.name]||0)+1;(globalThis.ALL??={})[c.name]=(ALL[c.name]||0)+1}}for(const v of m.M)if(!(Math.abs(v)<500)){nan++;break}}}
    T+=i/60;if(a.dead||b.dead)ends++}
  err.sort((x,y)=>x-y);console.log(`${['recruit','veteran','legend'][ra]} v ${['recruit','veteran','legend'][rb]}: ${(T/N).toFixed(1)}s, contacts ${(contacts/N).toFixed(1)}/fight, blows ${(blows/T*60).toFixed(0)}/min, ended ${ends}/${N}, clip kinds ${names.size}, blade err median ${(err[err.length>>1]*100||0).toFixed(1)}cm 90% ${(err[err.length*.9|0]*100||0).toFixed(1)}cm`);blows=0}
console.log('bad',nan);if(process.argv[4])console.log('over 9cm by clip',JSON.stringify(Object.fromEntries(Object.entries(globalThis.BIG||{}).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>[k,v+'/'+ALL[k]]))));
